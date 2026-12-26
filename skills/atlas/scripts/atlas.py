#!/usr/bin/env python3
"""Check an atlas (JSON) against its repository and build one offline HTML page.

    python3 atlas.py docs/atlas.json            check, then write docs/atlas.html
    python3 atlas.py docs/atlas.json --check    check only; fail if the page is old

Exit 1 lists every problem. Lines starting with "review:" name cited files that
changed after `revision`: read them again before you move `revision` forward.
"""

from __future__ import annotations

import argparse
import itertools
import json
import pathlib
import re
import subprocess
import sys
from collections import Counter
from dataclasses import dataclass
from html import escape

STATES = ("done", "progress", "pending")
KINDS = ("piece", "actor", "external")
DATE = r"\d{4}-\d{2}-\d{2}"

# Field -> rule. "?" marks an optional field; a number is the longest text that fits the drawing.
TOP = {"title": 80, "goal": 300, "lang": ("es", "en"), "revision": 40, "reviewed": "date", "note": "text?",
       "page_url": "text?", "image_url": "text?",
       "layers": "list", "nodes": "list", "edges": "list?", "flows": "list?", "capabilities": "list", "sections": "list?"}
LAYER = {"id": "id", "name": 40}
NODE = {"id": "id", "layer": "id", "kind": "kind?", "name": 26, "tech": "28?", "role": 60, "state": "state?", "purpose": "text",
        "does": "texts?", "does_not": "texts?", "evidence": "list?", "remaining": "texts?", "deploy": "object?"}
DEPLOY = {"layer": 40, "kind": 28, "network": 60, "if_it_fails": "text"}
EDGE = {"from": "id", "to": "id", "label": 24, "purpose": "text?"}
FLOW = {"name": 40, "summary": "text", "steps": "list"}
STEP = {"node": "id", "text": "text"}
CAPABILITY = {"name": 80, "area": 40, "state": "state", "detail": "text", "nodes": "texts", "evidence": "list?", "remaining": "texts?"}
EVIDENCE = {"claim": "text", "code": "text?", "test": "text?", "checked": "text?"}
SECTION = {"title": 60, "intro": "text?", "columns": "texts", "rows": "list"}


# ---------------------------------------------------------------- checks

def check_fields(item, fields, where, errors):
    if not isinstance(item, dict):
        errors.append(f"{where}: must be an object")
        return False
    for name in item.keys() - fields.keys():
        errors.append(f"{where}: unknown field '{name}' (known: {', '.join(fields)})")
    before = len(errors)
    for name, rule in fields.items():
        optional = isinstance(rule, str) and rule.endswith("?")
        rule = rule[:-1] if optional else rule
        value = item.get(name)
        if value is None or value == "" or value == []:
            if not optional:
                errors.append(f"{where}: '{name}' is required")
        elif rule == "list" or rule == "texts":
            if not isinstance(value, list):
                errors.append(f"{where}: '{name}' must be a list")
            elif rule == "texts" and not all(isinstance(v, str) and v.strip() for v in value):
                errors.append(f"{where}: '{name}' must contain only text")
        elif rule == "object":
            if not isinstance(value, dict):
                errors.append(f"{where}: '{name}' must be an object")
        elif not isinstance(value, str):
            errors.append(f"{where}: '{name}' must be text")
        elif rule == "id" and not re.fullmatch(r"[a-z0-9][a-z0-9-]*", value):
            errors.append(f"{where}: '{name}' must use lowercase letters, digits and hyphens: '{value}'")
        elif rule == "date" and not re.fullmatch(DATE, value):
            errors.append(f"{where}: '{name}' must be a date like 2026-01-31: '{value}'")
        elif rule in ("state", "kind") or isinstance(rule, tuple):
            allowed = {"state": STATES, "kind": KINDS}.get(rule, rule) if isinstance(rule, str) else rule
            if value not in allowed:
                errors.append(f"{where}: '{name}' must be {' | '.join(allowed)}, not '{value}'")
        elif str(rule).isdigit() and len(value) > int(rule):
            errors.append(f"{where}: '{name}' has {len(value)} characters; {rule} fit")
    return len(errors) == before


def check_state(item, where, errors):
    """A finished item shows its proof; an unfinished one says what is missing."""
    proofs = [p for i, p in enumerate(item.get("evidence") or [])
              if check_fields(p, EVIDENCE, f"{where} evidence {i + 1}", errors)]
    for proof in proofs:
        checked = proof.get("checked")
        if not (proof.get("code") or checked):
            errors.append(f"{where}: '{proof['claim']}' needs 'code' or 'checked'")
        if checked and not re.match(DATE + ": .", checked):
            errors.append(f"{where}: 'checked' starts with a date: '2026-01-31: what was seen'")
        code, _, code_text = (proof.get("code") or "").partition("#")
        test, _, test_text = (proof.get("test") or "").partition("#")
        if test and code == test and (not code_text or not test_text or code_text == test_text):
            errors.append(f"{where}: 'code' and 'test' are the same place; cite the test by its name")
    if item.get("state") == "done" and not any(p.get("test") or p.get("checked") for p in proofs):
        errors.append(f"{where}: 'done' needs evidence with 'code' and 'test', or a dated 'checked'")
    if item.get("state") in ("progress", "pending") and not item.get("remaining"):
        errors.append(f"{where}: '{item['state']}' needs 'remaining': what is missing")


def flow_path(steps, linked):
    """The relation that brings each step into the flow, from the latest earlier step that has one."""
    path = []
    for i, step in enumerate(steps):
        now, found = step["node"], None
        for earlier in reversed([s["node"] for s in steps[:i]]):
            found = next((pair for pair in ((earlier, now), (now, earlier)) if pair in linked), None)
            if found or earlier == now:
                found = found or (now, now)
                break
        path.append(found)
    return path


def check_shape(doc):
    """Everything that can be checked without the repository."""
    errors = []
    if not check_fields(doc, TOP, "atlas", errors) and not isinstance(doc, dict):
        return errors

    def items(name, fields, label):
        found = doc.get(name) if isinstance(doc.get(name), list) else []
        good = []
        for i, item in enumerate(found):
            title = item.get(label) if isinstance(item, dict) else None
            where = f"{name[:-1] if name != 'capabilities' else 'capability'} {title or i + 1}"
            if check_fields(item, fields, where, errors) or isinstance(item, dict):
                good.append((where, item))
        for value, times in Counter(str(item.get(label)) for _, item in good).items():
            if times > 1 and name != "edges":
                errors.append(f"{name}: duplicate {label} '{value}'")
        return good

    def known(value, ids, where, what):
        if value is not None and value not in ids:
            errors.append(f"{where}: {what} '{value}' does not exist")

    layers = {item.get("id") for _, item in items("layers", LAYER, "id")}
    nodes = items("nodes", NODE, "id")
    ids = {item.get("id") for _, item in nodes}
    for where, node in nodes:
        known(node.get("layer"), layers, where, "layer")
        if node.get("kind", "piece") == "piece" and not node.get("state"):
            errors.append(f"{where}: 'state' is required for a piece of the product")
        check_state(node, where, errors)
        if isinstance(node.get("deploy"), dict):
            check_fields(node["deploy"], DEPLOY, f"{where} deploy", errors)

    linked = set()
    for where, edge in items("edges", EDGE, "label"):
        pair = (edge.get("from"), edge.get("to"))
        for end in pair:
            known(end, ids, where, "piece")
        if pair[0] == pair[1]:
            errors.append(f"{where}: a relation joins two different pieces")
        if pair in linked:
            errors.append(f"{where}: {pair[0]} -> {pair[1]} is drawn twice; join the labels")
        linked.add(pair)

    for where, flow in items("flows", FLOW, "name"):
        steps = [s for i, s in enumerate(flow.get("steps") or []) if check_fields(s, STEP, f"{where} step {i + 1}", errors)]
        for step in steps:
            known(step["node"], ids, where, "piece")
        for step, relation in list(zip(steps, flow_path(steps, linked)))[1:]:
            if relation is None:
                errors.append(f"{where}: no relation joins {step['node']} to an earlier step")

    for where, capability in items("capabilities", CAPABILITY, "name"):
        for node in capability.get("nodes") or []:
            known(node, ids, where, "piece")
        check_state(capability, where, errors)

    for where, section in items("sections", SECTION, "title"):
        for row in section.get("rows") or []:
            if not isinstance(row, list) or len(row) != len(section.get("columns") or []) or not all(isinstance(c, str) for c in row):
                errors.append(f"{where}: every row needs one text per column: {row}")
            else:
                errors += [f"{where}: unknown state '{c}'" for c in row if c.startswith("@") and c[1:] not in STATES]
    return errors


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)


def check_evidence(doc, repo):
    """Every cited file exists in git and holds the cited text. Returns (errors, files to review again)."""
    errors, cited = [], {}
    tracked = set(git(repo, "ls-files", "-z").stdout.split("\0"))
    texts = {}
    for item in doc["nodes"] + doc["capabilities"]:
        for proof in item.get("evidence") or []:
            for reference in filter(None, (proof.get("code"), proof.get("test"))):
                path, _, symbol = reference.partition("#")
                where = f"{item.get('id') or item['name']}: '{proof['claim']}'"
                if path.startswith("/") or ".." in path.split("/"):
                    errors.append(f"{where} cites {path}, which is outside the repository")
                elif not (repo / path).is_file():
                    errors.append(f"{where} cites {path}, which does not exist")
                elif path not in tracked:
                    errors.append(f"{where} cites {path}, which is not tracked by git")
                else:
                    cited.setdefault(path, []).append(item["name"])
                    if re.fullmatch(r"L\d+(-L?\d+)?", symbol):
                        errors.append(f"{where} cites {reference}, but line numbers move; cite a function or test name")
                    elif symbol:
                        if path not in texts:
                            texts[path] = (repo / path).read_text(encoding="utf-8", errors="replace")
                        if symbol not in texts[path]:
                            errors.append(f"{where} cites {path}#{symbol}, but that text is not in the file")

    revision, review = doc["revision"], []
    if git(repo, "rev-parse", "--verify", "--quiet", "--end-of-options", revision + "^{commit}").returncode:
        if git(repo, "rev-parse", "--is-shallow-repository").stdout.strip() == "true":
            review.append(f"revision {revision[:9]} is not in this shallow clone, so old evidence cannot be found")
        else:
            errors.append(f"atlas: revision '{revision}' is not a commit here; use one from the main branch")
    elif cited:
        changed = git(repo, "diff", "--name-only", "-z", revision, "--", *cited).stdout.split("\0")
        for path in filter(None, changed):
            names = ", ".join(dict.fromkeys(cited.get(path, [])))
            review.append(f"{path} changed since {revision[:9]}: {names}")
    return errors, review


# ---------------------------------------------------------------- drawing

BOX_W, BOX_H, GAP_X = 224, 88, 56
TRACK, PAD, LABEL_H, INSET = 24, 16, 18, 16
COLUMNS = 4


@dataclass
class Route:
    source: str
    target: str
    text: str
    points: list
    label: tuple


@dataclass
class Plan:
    boxes: dict
    routes: list
    width: int
    height: int


def in_rows(names):
    """Split a layer that is wider than the page into even rows."""
    count = -(-len(names) // COLUMNS)
    size, extra = divmod(len(names), count)
    names = iter(names)
    return [list(itertools.islice(names, size + (r < extra))) for r in range(count)]


def order_rows(rows, edges):
    """Reorder each row so that related boxes sit close to each other."""
    widest = max(map(len, rows))

    def place(row):
        return {name: i + (widest - len(row)) / 2 for i, name in enumerate(row)}

    at = {name: x for row in rows for name, x in place(row).items()}
    for _ in range(3):
        for r, row in enumerate(rows):
            touching = [(a, b) for a, b, _ in edges if a in row or b in row]

            def cost(option):
                spot = {**at, **place(option)}
                return sum(abs(spot[a] - spot[b]) for a, b in touching)

            rows[r] = list(min(itertools.permutations(row), key=lambda o: (cost(o), o != tuple(row))))
            at.update(place(rows[r]))
    return rows


def layout(rows, edges):
    """Place boxes in rows and route every relation through the free space between them.

    Horizontal lines run only between rows, each on its own track, and every
    vertical line has its own x. So no line crosses a box or hides another line.
    """
    rows = order_rows([list(row) for row in rows], edges)
    step = BOX_W + GAP_X
    span = max(map(len, rows)) * step - GAP_X
    left, row_of = {}, {}
    for r, row in enumerate(rows):
        for i, name in enumerate(row):
            left[name] = (span - len(row) * step + GAP_X) // 2 + i * step
            row_of[name] = r
    middle = {name: x + BOX_W // 2 for name, x in left.items()}
    taken = [[] for _ in range(len(rows) + 1)]  # x of the vertical lines in the gap above each row
    outside = 60 + 14 * len(edges)

    def pick(wanted, low, high, gaps, blocked=(), spaces=(14, 10, 6, 3)):
        """The free x nearest to `wanted`; lines get closer only when there is no other place."""
        others = [x for g in gaps for x in taken[g]]
        for space in spaces:
            for x in sorted(range(low, high + 1, 2), key=lambda x: (abs(x - wanted), x)):
                if all(abs(x - o) >= space for o in others) and not any(a < x < b for a, b in blocked):
                    for g in gaps:
                        taken[g].append(x)
                    return x
        return None

    def port(name, toward, gap):
        """Where a line leaves or enters a box: on the side that faces `toward`."""
        shift = max(-BOX_W // 4, min(BOX_W // 4, toward - middle[name]))
        x = pick(middle[name] + shift, left[name] + INSET, left[name] + BOX_W - INSET, [gap])
        if x is None:
            raise ValueError(f"{name} has too many relations to draw; split it")
        return x

    # Each run is one horizontal piece: [edge, gap, x1, x2, ups, downs, label x1, label x2]
    runs, ends = [], {}
    order = sorted(range(len(edges)), key=lambda i: (abs(row_of[edges[i][0]] - row_of[edges[i][1]]),
                                                     abs(middle[edges[i][0]] - middle[edges[i][1]]), i))
    for i in order:
        a, b, _ = edges[i]
        ra, rb = row_of[a], row_of[b]
        if ra == rb:
            gap = ra + 1
            xa, xb = port(a, middle[b], gap), port(b, middle[a], gap)
            runs.append([i, gap, xa, xb, [xa, xb], []])
            ends[i] = (xa, xb)
            continue
        down = ra < rb
        gaps = range(min(ra, rb) + 1, max(ra, rb) + 1)
        blocked = [(left[n] - 12, left[n] + BOX_W + 12) for r in gaps[:-1] for n in rows[r]]
        low, high = max(left[a], left[b]) + INSET, min(left[a], left[b]) + BOX_W - INSET
        lane = pick((low + high) // 2, low, high, gaps, blocked, spaces=(14,)) if low <= high else None
        if lane is None and len(gaps) > 1:
            lane = pick((middle[a] + middle[b]) // 2, -outside, span + outside, gaps, blocked)
        near, far = (gaps[0], gaps[-1]) if down else (gaps[-1], gaps[0])
        if lane is None:
            xa, xb = port(a, middle[b], near), port(b, middle[a], far)
            runs.append([i, near, xa, xb, [xa] if down else [xb], [xb] if down else [xa]])
        else:
            def reach(name, gap):
                inside = left[name] + INSET <= lane <= left[name] + BOX_W - INSET
                return lane if inside else port(name, lane, gap)
            xa, xb = reach(a, near), reach(b, far)
            if xa != lane:
                runs.append([i, near, xa, lane, [xa] if down else [lane], [lane] if down else [xa]])
            if xb != lane:
                runs.append([i, far, lane, xb, [lane] if down else [xb], [xb] if down else [lane]])
            if xa == xb == lane:
                quiet = min(gaps, key=lambda g: (sum(run[1] == g for run in runs), g))
                runs.append([i, quiet, lane, lane, [lane], [lane]])
        ends[i] = (xa, xb)

    # One label per relation, on its longest run and away from other vertical lines.
    for i, (_, _, text) in enumerate(edges):
        run = max((r for r in runs if r[0] == i), key=lambda r: abs(r[2] - r[3]))
        wide = int(len(text) * 6.7) + 14
        x1, x2 = sorted(run[2:4])
        room = range(x1 + wide // 2 + 8, x2 - wide // 2 - 7, 6) or [(x1 + x2) // 2]
        own = {run[2], run[3]}
        spot = min(room, key=lambda c: (sum(abs(x - c) < wide / 2 + 3 for x in taken[run[1]] if x not in own), abs(c - (x1 + x2) / 2)))
        run += [spot - wide // 2, spot - wide // 2 + wide]
    for run in runs:
        if len(run) == 6:
            run += [None, None]

    def extent(run):
        return min(x for x in (run[2], run[3], run[6]) if x is not None), max(x for x in (run[2], run[3], run[7]) if x is not None)

    def crossings(upper, lower):
        """What it costs to draw the track `upper` above the track `lower`."""
        total = 0
        for one, xs, other in [(l, l[4], u) for l in lower for u in upper] + [(u, u[5], l) for u in upper for l in lower]:
            low, high = sorted(other[2:4])
            total += sum((low < x < high) + 3 * (other[6] is not None and other[6] < x < other[7]) for x in xs if one[0] != other[0])
        return total

    y, tops, track_y = 12, [], {}
    for g in range(len(rows) + 1):
        tracks = []
        for run in sorted((r for r in runs if r[1] == g), key=lambda r: (extent(r), r[0])):
            low, high = extent(run)
            for track in tracks:
                if all(high + 10 < extent(o)[0] or extent(o)[1] + 10 < low for o in track):
                    track.append(run)
                    break
            else:
                tracks.append([run])
        for _ in tracks:
            for t in range(len(tracks) - 1):
                if crossings(tracks[t + 1], tracks[t]) < crossings(tracks[t], tracks[t + 1]):
                    tracks[t], tracks[t + 1] = tracks[t + 1], tracks[t]
        inner = 0 < g < len(rows)
        if tracks or inner:
            y += PAD
            for track in tracks or [[]]:
                for run in track:
                    track_y[id(run)] = y + TRACK // 2
                y += TRACK
            y += PAD
        tops.append(y)
        if g < len(rows):
            y += BOX_H
    height = y + 12

    boxes = {name: (left[name], tops[row_of[name]], BOX_W, BOX_H) for row in rows for name in row}
    routes = []
    for i, (a, b, text) in enumerate(edges):
        ra, rb = row_of[a], row_of[b]
        below = ra <= rb
        points = [(ends[i][0], tops[ra] + (BOX_H if below else 0))]
        for run in (r for r in runs if r[0] == i):
            if run[2] != run[3]:
                points += [(run[2], track_y[id(run)]), (run[3], track_y[id(run)])]
            if run[6] is not None:
                label = (run[6], track_y[id(run)] - LABEL_H // 2, run[7] - run[6], LABEL_H)
        points.append((ends[i][1], tops[rb] + (0 if ra < rb else BOX_H)))
        routes.append(Route(a, b, text, points, label))

    xs = [0, span] + [x for r in routes for x, _ in r.points] + [x for r in routes for x in (r.label[0], r.label[0] + r.label[2])]
    move = 12 - min(xs)
    boxes = {name: (x + move, top, w, h) for name, (x, top, w, h) in boxes.items()}
    for route in routes:
        route.points = [(x + move, py) for x, py in route.points]
        route.label = (route.label[0] + move, *route.label[1:])
    return Plan(boxes, routes, max(xs) + move + 12, height)


# ---------------------------------------------------------------- page

SYMBOL = {"done": "✓", "progress": "◐", "pending": "○"}
WORDS = {
    "es": {"done": "Hecho", "progress": "En curso", "pending": "Pendiente", "actor": "Persona", "external": "Externo", "map": "Mapa",
           "capabilities": "Capacidades", "flows": "Recorridos", "deploy": "Despliegue", "pieces": "Piezas", "all": "Todo", "whole": "Mapa completo",
           "reviewed": "Revisado el", "commit": "commit", "live": "Muestra lo que había en el código ese día. No indica si el sistema está funcionando ahora.",
           "done_of": "de {n} capacidades hechas", "evidence": "Evidencia", "code": "Código", "test": "Prueba", "checked": "Revisado a mano",
           "remaining": "Qué falta", "does": "Qué hace", "does_not": "Qué no hace", "relations": "Relaciones", "used": "Participa en", "runs": "Dónde corre",
           "fails": "Si falla", "network": "Red", "piece": "Pieza", "kind": "Tipo", "theme": "Cambiar tema", "close": "Cerrar", "show": "Ver en el mapa",
           "map_hint": "Toca una pieza para ver qué hace, su evidencia y qué le falta.", "scroll": "Desliza el mapa hacia los lados.", "none": "No hay capacidades en este estado.", "skip": "Ir al contenido", "sections": "Secciones", "filter": "Filtrar por estado"},
    "en": {"done": "Done", "progress": "In progress", "pending": "Pending", "actor": "Person", "external": "External", "map": "Map",
           "capabilities": "Capabilities", "flows": "Flows", "deploy": "Deployment", "pieces": "Pieces", "all": "All", "whole": "Whole map",
           "reviewed": "Reviewed on", "commit": "commit", "live": "Shows what was in the code that day. It does not tell whether the system is up now.",
           "done_of": "of {n} capabilities done", "evidence": "Evidence", "code": "Code", "test": "Test", "checked": "Checked by hand",
           "remaining": "What is missing", "does": "What it does", "does_not": "What it does not do", "relations": "Relations", "used": "Takes part in", "runs": "Where it runs",
           "fails": "If it fails", "network": "Network", "piece": "Piece", "kind": "Kind", "theme": "Change theme", "close": "Close", "show": "Show on the map",
           "map_hint": "Select a piece to see what it does, its evidence and what is missing.", "scroll": "Scroll the map sideways.", "none": "No capabilities in this state.", "skip": "Skip to content", "sections": "Sections", "filter": "Filter by state"},
}


def wrap(text, width, lines):
    out = [""]
    for word in text.split():
        if out[-1] and len(out[-1]) + 1 + len(word) > width:
            out.append(word)
        else:
            out[-1] = f"{out[-1]} {word}".strip()
    if len(out) > lines:
        out = out[:lines - 1] + [" ".join(out[lines - 1:])]
    return [line if len(line) <= width + 2 else line[:width + 1] + "…" for line in out]


def path_of(points):
    """An orthogonal line with soft corners."""
    d = f"M{points[0][0]} {points[0][1]}"
    for (x0, y0), (x, y), (x2, y2) in zip(points, points[1:], points[2:]):
        r1 = min(7, (abs(x - x0) + abs(y - y0)) / 2)
        r2 = min(7, (abs(x2 - x) + abs(y2 - y)) / 2)
        sign = lambda v: (v > 0) - (v < 0)
        d += f"L{x - sign(x - x0) * r1:g} {y - sign(y - y0) * r1:g}Q{x} {y} {x + sign(x2 - x) * r2:g} {y + sign(y2 - y) * r2:g}"
    return d + f"L{points[-1][0]} {points[-1][1]}"


def draw(bands, faces, edges, title, name):
    """bands: [(layer name, [node ids])]; faces: id -> (name, second line, small text)."""
    groups = [(label, in_rows(ids)) for label, ids in bands if ids]
    plan = layout([row for _, rows in groups for row in rows], [(e["from"], e["to"], e["label"]) for e in edges])
    gutter = 116
    out = [f'<svg class="map" id="{name}" viewBox="0 0 {plan.width + gutter} {plan.height}" style="--w:{plan.width + gutter}px" role="group" aria-label="{escape(title)}">']
    for label, rows in groups:
        ys = [plan.boxes[n][1] for row in rows for n in row]
        top, bottom = min(ys) - 10, max(ys) + BOX_H + 10
        out.append(f'<g class="band"><rect x="0" y="{top}" width="{plan.width + gutter}" height="{bottom - top}" rx="6"/>')
        out += [f'<text x="14" y="{top + 26 + 15 * i}">{escape(t)}</text>' for i, t in enumerate(wrap(label, 13, 4))]
        out.append("</g>")
    out.append(f'<g transform="translate({gutter} 0)">')
    names = []  # drawn after every line, so no line runs over a label
    for route in plan.routes:
        (x, y), (_, before) = route.points[-1], route.points[-2]
        tip = -7 if y > before else 7
        lx, ly, lw, lh = route.label
        group = f'<g class="edge" data-from="{route.source}" data-to="{route.target}">'
        out.append(f'{group}<path d="{path_of(route.points)}"/><path class="tip" d="M{x} {y}l-4.5 {tip}h9z"/></g>')
        names.append(f'{group}<rect x="{lx}" y="{ly}" width="{lw}" height="{lh}" rx="4"/><text x="{lx + lw / 2:g}" y="{ly + 13}">{escape(route.text)}</text></g>')
    out += names
    for node, (x, y, w, h) in plan.boxes.items():
        head, second, small, css, mark, spoken = faces[node]
        out.append(f'<a class="node {css}" href="#p-{node}" data-node="{node}" aria-label="{escape(f"{head}. {spoken}. {small}")}">'
                   f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8"/><text class="name" x="{x + 14}" y="{y + 25}">{escape(head)}</text>'
                   f'<text class="mark" x="{x + w - 14}" y="{y + 25}">{mark}</text><text class="tech" x="{x + 14}" y="{y + 42}">{escape(second)}</text>')
        out += [f'<text class="role" x="{x + 14}" y="{y + 60 + 14 * i}">{escape(t)}</text>' for i, t in enumerate(wrap(small, 34, 2))]
        out.append("</a>")
    out.append("</g></svg>")
    return "".join(out)


def build(doc):
    w = WORDS[doc["lang"]]
    e = escape
    nodes = {n["id"]: n for n in doc["nodes"]}
    edges, flows = doc.get("edges") or [], doc.get("flows") or []
    capabilities = doc["capabilities"]

    def chip(state):
        return f'<span class="chip {state}"><span aria-hidden="true">{SYMBOL[state]}</span> {w[state]}</span>'

    def bullets(title, texts, css=""):
        return f'<h4>{title}</h4><ul class="{css}">' + "".join(f"<li>{e(t)}</li>" for t in texts) + "</ul>" if texts else ""

    def reference(kind, value):
        path, _, symbol = value.partition("#")
        return f'<span class="ref"><b>{w[kind]}</b> <code>{e(value) if symbol else e(path)}</code></span>'

    def proof(item):
        rows = ""
        for p in item.get("evidence") or []:
            rows += f'<li>{e(p["claim"])}' + "".join(reference(k, p[k]) for k in ("code", "test") if p.get(k))
            rows += f'<span class="ref"><b>{w["checked"]}</b> {e(p["checked"])}</span>' if p.get("checked") else ""
            rows += "</li>"
        return (f'<h4>{w["evidence"]}</h4><ul class="proof">{rows}</ul>' if rows else "") + bullets(w["remaining"], item.get("remaining"), "todo")

    def link(node):
        return f'<a href="#p-{node}" data-open="{node}">{e(nodes[node]["name"])}</a>'

    def badge(node):
        return chip(node["state"]) if node.get("state") else f'<span class="chip plain">{w[node.get("kind", "actor")]}</span>'

    # Map
    faces = {}
    for i, n in nodes.items():
        kind = n.get("kind", "piece")
        state = n.get("state")
        faces[i] = (n["name"], n.get("tech") or ("" if kind == "piece" or n["name"] == w[kind] else w[kind]), n["role"], f"{kind} {state or ''}".strip(),
                    SYMBOL.get(state, ""), w[state] if state else w[kind])
    bands = [(layer["name"], [i for i, n in nodes.items() if n["layer"] == layer["id"]]) for layer in doc["layers"]]
    main_map = draw(bands, faces, edges, w["map"], "map-main")

    counts = Counter(c["state"] for c in capabilities)
    total = len(capabilities)
    bar = "".join(f'<span class="{s}" style="flex:{counts[s]}"></span>' for s in STATES if counts[s])
    legend = "".join(f"<li>{chip(s)} <b>{counts[s]}</b></li>" for s in STATES)

    # Capabilities
    filters = f'<button type="button" data-state="" aria-pressed="true">{w["all"]} {total}</button>' + "".join(
        f'<button type="button" data-state="{s}" aria-pressed="false"><span aria-hidden="true">{SYMBOL[s]}</span> {w[s]} {counts[s]}</button>' for s in STATES)
    areas = ""
    for area in dict.fromkeys(c["area"] for c in capabilities):
        rows = ""
        for c in (c for c in capabilities if c["area"] == area):
            used = ", ".join(link(n) for n in c["nodes"])
            rows += (f'<details class="cap" data-state="{c["state"]}"><summary>{chip(c["state"])}<span><b>{e(c["name"])}</b> <span class="soft">{e(c["detail"])}</span></span></summary>'
                     f'<div class="body">{proof(c)}<h4>{w["pieces"]}</h4><p>{used}</p></div></details>')
        areas += f'<section class="area"><h3>{e(area)}</h3>{rows}</section>'

    # Flows
    linked = {(x["from"], x["to"]) for x in edges}
    flow_html = "".join(
        f'<article class="flow" id="f-{i}" data-steps="{" ".join(s["node"] for s in f["steps"])}" data-path="{" ".join(">".join(p) for p in flow_path(f["steps"], linked) if p)}"><h3>{e(f["name"])}</h3><p>{e(f["summary"])}</p>'
        f'<button type="button" class="js" data-flow="{i}">{w["show"]}</button><ol>'
        + "".join(f'<li>{link(s["node"])} <span>{e(s["text"])}</span></li>' for s in f["steps"]) + "</ol></article>"
        for i, f in enumerate(flows))
    flow_buttons = (f'<div class="tools js" role="group" aria-label="{w["flows"]}"><button type="button" data-flow="" aria-pressed="true">{w["whole"]}</button>'
                    + "".join(f'<button type="button" data-flow="{i}" aria-pressed="false">{e(f["name"])}</button>' for i, f in enumerate(flows)) + "</div>") if flows else ""

    # Deployment
    deployed = {i: n for i, n in nodes.items() if n.get("deploy")}
    deploy_html = ""
    if deployed:
        layers = dict.fromkeys(n["deploy"]["layer"] for n in deployed.values())
        d_faces = {i: (n["name"], n["deploy"]["kind"], n["deploy"]["network"], *faces[i][3:]) for i, n in deployed.items()}
        d_map = draw([(l, [i for i, n in deployed.items() if n["deploy"]["layer"] == l]) for l in layers], d_faces,
                     [x for x in edges if x["from"] in deployed and x["to"] in deployed], w["deploy"], "map-deploy")
        rows = "".join(f'<tr><th scope="row">{link(i)}</th><td>{e(n["deploy"]["kind"])}</td><td>{e(n["deploy"]["network"])}</td><td>{e(n["deploy"]["if_it_fails"])}</td></tr>'
                       for i, n in deployed.items())
        deploy_html = (f'<div class="scroll" tabindex="0" role="region" aria-label="{w["deploy"]}">{d_map}</div><div class="table"><table><thead><tr>'
                       + "".join(f'<th scope="col">{w[k]}</th>' for k in ("piece", "kind", "network", "fails")) + f"</tr></thead><tbody>{rows}</tbody></table></div>")

    # Pieces
    pieces = ""
    for layer in doc["layers"]:
        cards = ""
        for i, n in ((i, n) for i, n in nodes.items() if n["layer"] == layer["id"]):
            relations = [f'→ {link(x["to"])} <span class="soft">{e(x["label"])}{": " + e(x["purpose"]) if x.get("purpose") else ""}</span>' for x in edges if x["from"] == i]
            relations += [f'← {link(x["from"])} <span class="soft">{e(x["label"])}{": " + e(x["purpose"]) if x.get("purpose") else ""}</span>' for x in edges if x["to"] == i]
            takes = [c for c in capabilities if i in c["nodes"]]
            d = n.get("deploy")
            cards += (f'<article class="card" id="p-{i}"><header><h4 class="title">{e(n["name"])}</h4>{badge(n)}<p class="soft">{e(" · ".join(filter(None, (n.get("tech"), n["role"]))))}</p></header>'
                      f'<p>{e(n["purpose"])}</p>{bullets(w["does"], n.get("does"))}{bullets(w["does_not"], n.get("does_not"), "no")}{proof(n)}'
                      + (f'<h4>{w["used"]}</h4><ul>' + "".join(f'<li><span aria-hidden="true">{SYMBOL[c["state"]]}</span> {e(c["name"])} <span class="soft">{w[c["state"]]}</span></li>' for c in takes) + "</ul>" if takes else "")
                      + (f'<h4>{w["relations"]}</h4><ul>' + "".join(f"<li>{r}</li>" for r in relations) + "</ul>" if relations else "")
                      + (f'<h4>{w["runs"]}</h4><p>{e(d["layer"])} · {e(d["kind"])} · {e(d["network"])}</p><h4>{w["fails"]}</h4><p>{e(d["if_it_fails"])}</p>' if d else "") + "</article>")
        if cards:
            pieces += f'<h3>{e(layer["name"])}</h3><div class="cards">{cards}</div>'

    def cell(text):
        return chip(text[1:]) if text.startswith("@") else e(text)

    parts = [("map", w["map"], f'<p class="soft">{w["map_hint"]} <span class="narrow">{w["scroll"]}</span></p>{flow_buttons}'
              f'<div id="steps" class="js" aria-live="polite" hidden></div><div class="scroll" tabindex="0" role="region" aria-label="{w["map"]}">{main_map}</div>'),
             ("capabilities", w["capabilities"], f'<div class="tools js" role="group" aria-label="{w["filter"]}">{filters}</div><p id="none" hidden>{w["none"]}</p>{areas}')]
    parts += [("flows", w["flows"], f'<div class="flows">{flow_html}</div>')] if flows else []
    parts += [("deploy", w["deploy"], deploy_html)] if deployed else []
    for i, s in enumerate(doc.get("sections") or []):
        table = ("".join(f'<th scope="col">{e(c)}</th>' for c in s["columns"]),
                 "".join("<tr>" + "".join(f"<td>{cell(c)}</td>" for c in row) + "</tr>" for row in s["rows"]))
        intro = f'<p class="soft">{e(s["intro"])}</p>' if s.get("intro") else ""
        parts.append((f"s-{i}", s["title"], f'{intro}<div class="table"><table><thead><tr>{table[0]}</tr></thead><tbody>{table[1]}</tbody></table></div>'))
    parts.append(("pieces", w["pieces"], pieces))

    share = "".join(f'<meta property="og:{key}" content="{escape(doc[field])}">\n'
                    for key, field in (("url", "page_url"), ("image", "image_url")) if doc.get(field))
    values = {
        "share": share,
        "lang": doc["lang"], "title": e(doc["title"]), "goal": e(doc["goal"]), "skip": w["skip"], "theme": w["theme"], "close": w["close"], "nav_label": w["sections"],
        "nav": "".join(f'<a href="#{i}">{e(t)}</a>' for i, t, _ in parts),
        "meta": f'{w["reviewed"]} <time>{doc["reviewed"]}</time> · {w["commit"]} <code>{e(doc["revision"][:9])}</code>',
        "live": w["live"], "note": f'<p class="note">{e(doc["note"])}</p>' if doc.get("note") else "",
        "score": f'<b>{counts["done"]}</b> {w["done_of"].format(n=total)}', "bar": bar, "legend": legend,
        "main": "".join(f'<section class="part" id="{i}"><h2>{e(t)}</h2>{body}</section>' for i, t, body in parts),
    }
    template = (pathlib.Path(__file__).parent / "template.html").read_text(encoding="utf-8")
    return re.sub(r"\{\{(\w+)\}\}", lambda m: values[m[1]], template)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("atlas", type=pathlib.Path)
    parser.add_argument("--repo", type=pathlib.Path, help="repository the evidence lives in (default: the one that holds the JSON)")
    parser.add_argument("--out", type=pathlib.Path, help="page to write (default: next to the JSON)")
    parser.add_argument("--check", action="store_true", help="write nothing; fail if the page does not match the JSON")
    args = parser.parse_args(argv)

    def fail(errors):
        for error in errors:
            print(f"FAIL {error}", file=sys.stderr)
        print(f"{len(errors)} problem(s). Nothing was written.", file=sys.stderr)
        return 1

    try:
        doc = json.loads(args.atlas.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        return fail([f"{args.atlas}: {error}"])
    root = git(args.repo or args.atlas.resolve().parent, "rev-parse", "--show-toplevel")
    if root.returncode:
        return fail(["the evidence must live in a git repository (use --repo)"])
    errors = check_shape(doc)
    if errors:
        return fail(errors)
    errors, review = check_evidence(doc, pathlib.Path(root.stdout.strip()))
    if errors:
        return fail(errors)
    try:
        page = build(doc)
    except ValueError as error:
        return fail([str(error)])

    out = args.out or args.atlas.with_suffix(".html")
    if args.check:
        if not out.is_file() or out.read_text(encoding="utf-8") != page:
            return fail([f"{out.name} does not match {args.atlas.name}; build it again without --check"])
    else:
        out.write_text(page, encoding="utf-8")
    for line in review:
        print(f"review: {line}")
    counts = Counter(c["state"] for c in doc["capabilities"])
    print(f"OK {out}: {len(doc['nodes'])} pieces, " + ", ".join(f"{counts[s]} {s}" for s in STATES))
    return 0


if __name__ == "__main__":
    sys.exit(main())
