"""Build the page's phrase index from what the agent sees, so the page never promises a phrase that is not there."""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "pstack"))
import gen

target = root / "data/commands.js"


def phrases():
    """Spanish and English phrases of the 36 commands and the four original skills."""
    described = {row["slug"]: gen.build_description(row) for row in gen.load_aliases(gen.default_aliases_path())}
    for skill in sorted(root.glob("skills/*/SKILL.md")):
        described[skill.parent.name] = re.search(r'^description: "(.*)"$', skill.read_text(encoding="utf8"), re.M)[1]
    return {slug: gen.read_phrases(text) for slug, text in described.items()}


def spoken(field="say"):
    """How each example asks for its command in plain words. A few also have a "chat", the way it sounds in a conversation."""
    found = re.findall(r'"([\w-]+)": \{(?:\n    .+)*?\n    ' + field + r': \{es: (".+"),\s+en: (".+")\},',
                       (root / "data/examples.js").read_text(encoding="utf8"))
    return {slug: {"es": json.loads(es), "en": json.loads(en)} for slug, es, en in found}


if __name__ == "__main__":
    known, said = phrases(), spoken()
    if set(known) != set(said):
        sys.exit(f"Every command needs an example in plain words. Check {sorted(set(known) ^ set(said))}")
    for slug, words in known.items():
        for lang, options in words.items():
            heard = said[slug][lang].lower()
            options.sort(key=lambda phrase: phrase.lower() not in heard)  # The page starts with the one its example says
            if options[0].lower() not in heard:
                sys.exit(f"The example of {slug} ({lang}) does not say any of {options}")
    for slug, words in spoken("chat").items():
        for lang, text in words.items():
            if not any(phrase.lower() in text.lower() for phrase in known[slug][lang]):
                sys.exit(f"The chat of {slug} ({lang}) does not say any of {known[slug][lang]}")
    rows = ",\n".join(f"  {json.dumps(slug)}: {json.dumps(words, ensure_ascii=False)}" for slug, words in known.items())
    content = f"// python3 scripts/catalog.py\nconst commands = {{\n{rows}\n}};\n"
    if "--check" not in sys.argv:
        target.write_text(content, encoding="utf8")
    elif target.read_text(encoding="utf8") != content:
        sys.exit("Refresh the public index with python3 scripts/catalog.py")
