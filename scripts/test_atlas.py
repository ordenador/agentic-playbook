"""Tests for skills/atlas/scripts/atlas.py. Run: python3 -B -m unittest scripts/test_atlas.py"""

from __future__ import annotations

import contextlib
import copy
import importlib.util
import io
import json
import pathlib
import random
import re
import subprocess
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "skills/atlas/scripts/atlas.py"
spec = importlib.util.spec_from_file_location("atlas", SCRIPT)
atlas = importlib.util.module_from_spec(spec)
sys.modules["atlas"] = atlas  # dataclasses look their module up here
spec.loader.exec_module(atlas)

PROOF = [{"claim": "Suma bien", "code": "src/app.py#def add", "test": "tests/test_app.py#test_add"}]
BASE = {
    "title": "Huerta",
    "goal": "Avisa cuándo regar.",
    "lang": "es",
    "revision": "",
    "reviewed": "2026-01-15",
    "layers": [{"id": "people", "name": "Personas"}, {"id": "core", "name": "Núcleo"}, {"id": "data", "name": "Datos"}],
    "nodes": [
        {"id": "user", "layer": "people", "kind": "actor", "name": "Persona", "role": "Mira la huerta", "purpose": "Decide cuándo regar."},
        {"id": "api", "layer": "core", "name": "API", "tech": "Python", "role": "Calcula el riego", "state": "done",
         "purpose": "Reúne las reglas.", "does": ["Calcula"], "does_not": ["No riega"], "evidence": PROOF,
         "deploy": {"layer": "Aplicación", "kind": "Servicio", "network": "8080", "if_it_fails": "No hay avisos"}},
        {"id": "db", "layer": "data", "name": "Base", "tech": "SQLite", "role": "Guarda lecturas", "state": "progress",
         "purpose": "Conserva las lecturas.", "evidence": [{"claim": "Guarda", "code": "src/app.py"}], "remaining": ["Respaldos"],
         "deploy": {"layer": "Datos", "kind": "Archivo", "network": "Local", "if_it_fails": "Se pierde la historia"}},
    ],
    "edges": [
        {"from": "user", "to": "api", "label": "HTTPS", "purpose": "Consulta"},
        {"from": "api", "to": "db", "label": "SQL", "purpose": "Lee y escribe"},
    ],
    "flows": [{"name": "Consultar", "summary": "De la persona al dato.", "steps": [
        {"node": "user", "text": "Pregunta."}, {"node": "api", "text": "Calcula."}, {"node": "db", "text": "Lee."}]}],
    "capabilities": [
        {"name": "Aviso de riego", "area": "Riego", "state": "done", "detail": "Avisa.", "nodes": ["api"], "evidence": PROOF},
        {"name": "Riego automático", "area": "Riego", "state": "pending", "detail": "Abre la llave.", "nodes": ["api"], "remaining": ["Comprar válvula"]},
    ],
    "sections": [{"title": "Alertas", "intro": "Qué avisa.", "columns": ["Alerta", "Estado"], "rows": [["Sin datos", "@pending"]]}],
}


def git(repo, *args):
    return subprocess.run(
        ["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=fixture@example.invalid", *args],
        check=True, capture_output=True, text=True).stdout.strip()


class Repo(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = pathlib.Path(tmp.name)
        (self.repo / "src").mkdir()
        (self.repo / "tests").mkdir()
        (self.repo / "src/app.py").write_text("def add(a, b):\n    return a + b\n", encoding="utf-8")
        (self.repo / "tests/test_app.py").write_text("def test_add():\n    pass\n", encoding="utf-8")
        git(self.repo, "init", "-q")
        git(self.repo, "add", ".")
        git(self.repo, "commit", "-qm", "base")
        self.doc = copy.deepcopy(BASE)
        self.doc["revision"] = git(self.repo, "rev-parse", "HEAD")

    def run_cli(self, *extra):
        path = self.repo / "atlas.json"
        path.write_text(json.dumps(self.doc), encoding="utf-8")
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = atlas.main([str(path), "--repo", str(self.repo), *extra])
        return code, out.getvalue(), err.getvalue()

    def refused(self, *needles):
        code, _, err = self.run_cli()
        self.assertEqual(code, 1, err)
        for needle in needles:
            self.assertIn(needle, err)
        self.assertFalse((self.repo / "atlas.html").exists(), "a refused atlas must not be written")


class Evidence(Repo):
    def test_valid_atlas_builds_one_offline_page(self):
        code, _, err = self.run_cli()
        self.assertEqual(code, 0, err)
        html = (self.repo / "atlas.html").read_text(encoding="utf-8")
        for text in ("Huerta", "Aviso de riego", "Riego automático", "src/app.py#def add", "Sin datos", "Se pierde la historia"):
            self.assertIn(text, html)
        self.assertNotRegex(html, r"(src|href)=\"https?:|url\(|@import|fetch\(")
        self.assertNotIn("{{", html)

    def test_moved_file_is_refused(self):
        self.doc["nodes"][1]["evidence"][0]["code"] = "src/old.py"
        self.refused("api", "src/old.py", "does not exist")

    def test_renamed_symbol_is_refused(self):
        self.doc["capabilities"][0]["evidence"][0]["test"] = "tests/test_app.py#test_gone"
        self.refused("Aviso de riego", "test_gone")

    def test_line_numbers_are_refused(self):
        self.doc["nodes"][1]["evidence"][0]["code"] = "src/app.py#L1"
        self.refused("src/app.py#L1", "line numbers move")

    def test_paths_stay_inside_the_repository(self):
        for path in ("../secret", "/etc/hosts"):
            self.doc["nodes"][1]["evidence"][0]["code"] = path
            self.refused(path)

    def test_done_needs_a_test_or_a_dated_check(self):
        proof = {"claim": "Suma", "code": "src/app.py"}
        self.doc["nodes"][1]["evidence"] = [proof]
        self.refused("api", "test", "checked")
        proof["checked"] = "la probé"
        self.refused("api", "date")
        proof["checked"] = "2026-01-15: suma en pantalla"
        self.assertEqual(self.run_cli()[0], 0)

    def test_the_test_is_not_the_code(self):
        proof = self.doc["nodes"][1]["evidence"][0]
        for code, test in (("src/app.py", "src/app.py"), ("src/app.py#def add", "src/app.py"), ("src/app.py#def add", "src/app.py#def add")):
            proof["code"], proof["test"] = code, test
            self.refused("api", "same place")
        proof["test"] = "src/app.py#return a + b"  # languages that keep tests beside the code
        self.assertEqual(self.run_cli()[0], 0)

    def test_unfinished_work_says_what_is_missing(self):
        del self.doc["nodes"][2]["remaining"]
        del self.doc["capabilities"][1]["remaining"]
        self.refused("db", "Riego automático", "remaining")

    def test_stale_evidence_is_reported(self):
        self.assertNotIn("changed since", self.run_cli()[1])
        (self.repo / "src/app.py").write_text("def add(a, b):\n    return b + a\n", encoding="utf-8")
        code, out, _ = self.run_cli()
        self.assertEqual(code, 0)
        self.assertRegex(out, r"src/app\.py changed since [0-9a-f]{9}: .*API")

    def test_check_fails_when_the_page_is_old(self):
        self.assertEqual(self.run_cli()[0], 0)
        self.assertEqual(self.run_cli("--check")[0], 0)
        self.doc["goal"] = "Otra meta."
        code, _, err = self.run_cli("--check")
        self.assertEqual(code, 1)
        self.assertIn("atlas.html", err)


class Shape(Repo):
    def test_every_broken_reference_is_listed_at_once(self):
        self.doc["edges"][0]["to"] = "nope1"
        self.doc["capabilities"][0]["nodes"] = ["nope2"]
        self.doc["flows"][0]["steps"][0]["node"] = "nope3"
        self.doc["nodes"][1]["layer"] = "nope4"
        self.refused("nope1", "nope2", "nope3", "nope4")

    def test_duplicates_states_and_unknown_fields(self):
        self.doc["nodes"][2]["id"] = "api"
        self.doc["capabilities"][0]["state"] = "listo"
        self.doc["nodes"][1]["evidense"] = []
        self.refused("duplicate", "listo", "evidense")

    def test_flow_follows_existing_relations(self):
        self.doc["edges"].pop()
        self.refused("Consultar", "db")

    def test_flow_can_return_to_an_earlier_piece(self):
        self.doc["edges"][1] = {"from": "user", "to": "db", "label": "SQL"}
        self.assertEqual(self.run_cli()[0], 0)
        self.assertIn('data-path="user>api user>db"', (self.repo / "atlas.html").read_text(encoding="utf-8"))

    def test_text_that_does_not_fit_a_box_is_refused(self):
        self.doc["nodes"][1]["name"] = "x" * 60
        self.refused("api", "name", "characters")

    def test_content_is_escaped(self):
        self.doc["nodes"][1]["purpose"] = "<script>alert(1)</script>"
        self.doc["nodes"][1]["name"] = 'A"><img src=x>'
        self.assertEqual(self.run_cli()[0], 0)
        html = (self.repo / "atlas.html").read_text(encoding="utf-8")
        self.assertNotIn("<script>alert", html)
        self.assertNotIn("<img", html)

    def test_two_languages(self):
        self.doc["lang"] = "en"
        self.assertEqual(self.run_cli()[0], 0)
        self.assertIn('<html lang="en"', (self.repo / "atlas.html").read_text(encoding="utf-8"))


def segments(points):
    return list(zip(points, points[1:]))


def hits(seg, box):
    (x1, y1), (x2, y2) = seg
    x, y, w, h = box
    return max(x1, x2) > x + 0.5 and min(x1, x2) < x + w - 0.5 and max(y1, y2) > y + 0.5 and min(y1, y2) < y + h - 0.5


def overlap(a, b):
    """Two collinear segments that share more than a point."""
    (ax1, ay1), (ax2, ay2) = a
    (bx1, by1), (bx2, by2) = b
    if ax1 == ax2 == bx1 == bx2:
        return min(max(ay1, ay2), max(by1, by2)) - max(min(ay1, ay2), min(by1, by2)) > 0.5
    if ay1 == ay2 == by1 == by2:
        return min(max(ax1, ax2), max(bx1, bx2)) - max(min(ax1, ax2), min(bx1, bx2)) > 0.5
    return False


class Layout(unittest.TestCase):
    def assert_clean(self, rows, edges):
        plan = atlas.layout(rows, edges)
        boxes = plan.boxes
        for (a, box_a) in boxes.items():
            x, y, w, h = box_a
            self.assertTrue(0 <= x and 0 <= y and x + w <= plan.width and y + h <= plan.height)
            for (b, (x2, y2, w2, h2)) in boxes.items():
                if a != b:
                    self.assertFalse(x < x2 + w2 and x2 < x + w and y < y2 + h2 and y2 < y + h, (a, b))
        for route in plan.routes:
            for seg in segments(route.points):
                self.assertTrue(seg[0][0] == seg[1][0] or seg[0][1] == seg[1][1], "routes are orthogonal")
                for node, box in boxes.items():
                    self.assertFalse(hits(seg, box), (route, node))
            x, y, w, h = route.label
            self.assertTrue(0 <= x and x + w <= plan.width, "label inside the page")
            for node, (bx, by, bw, bh) in boxes.items():
                self.assertFalse(x < bx + bw and bx < x + w and y < by + bh and by < y + h, "label over a box")
        for i, first in enumerate(plan.routes):
            for second in plan.routes[i + 1:]:
                for a in segments(first.points):
                    for b in segments(second.points):
                        self.assertFalse(overlap(a, b), (first, second))
                (x, y, w, h), (x2, y2, w2, h2) = first.label, second.label
                self.assertFalse(x < x2 + w2 and x2 < x + w and y < y2 + h2 and y2 < y + h, "labels overlap")

    def test_random_maps_never_cross_a_box_or_hide_a_label(self):
        rng = random.Random(8)
        for _ in range(300):
            rows, names = [], []
            for r in range(rng.randint(1, 6)):
                row = [f"n{r}{c}" for c in range(rng.randint(1, 4))]
                rows.append(row)
                names += row
            pairs = [(a, b) for a in names for b in names if a != b]
            picked = rng.sample(pairs, min(len(pairs), rng.randint(0, 2 * len(names))))
            self.assert_clean(rows, [(a, b, "x" * rng.randint(1, 24)) for a, b in picked])

    def test_layout_is_deterministic(self):
        rows, edges = [["a"], ["b", "c"], ["d"]], [("a", "b", "x"), ("a", "d", "y"), ("c", "b", "z")]
        self.assertEqual(atlas.layout(rows, edges), atlas.layout(rows, edges))


class Shipped(unittest.TestCase):
    def test_the_example_in_the_skill_is_valid_json_with_every_field(self):
        example = json.loads((ROOT / "skills/atlas/example.json").read_text(encoding="utf-8"))
        self.assertEqual(atlas.check_shape(example), [])
        html = atlas.build(example)
        self.assertIn(f'property="og:url" content="{example["page_url"]}"', html)
        self.assertIn(f'property="og:image" content="{example["image_url"]}"', html)
        self.assertEqual(set(example), set(atlas.TOP), "the example shows every top-level field")

    def test_the_lengths_in_the_skill_match_the_script(self):
        skill = (ROOT / "skills/atlas/SKILL.md").read_text(encoding="utf-8")
        line = re.search(r"^Maximum characters: (.+)$", skill, re.M).group(1)
        node, edge = (dict(re.findall(r"`(\w+)` (\d+)", part)) for part in line.split(";"))
        self.assertEqual(node, {k: str(atlas.NODE[k]).rstrip("?") for k in ("name", "tech", "role")})
        self.assertEqual(edge, {"label": str(atlas.EDGE["label"])})

    def test_the_playbook_atlas_is_current(self):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = atlas.main([str(ROOT / "docs/atlas.json"), "--repo", str(ROOT), "--check"])
        self.assertEqual(code, 0, err.getvalue())


if __name__ == "__main__":
    unittest.main()
