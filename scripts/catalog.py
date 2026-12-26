"""Build the offline search index exclusively from public commands."""
import ast
import csv
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
target = root / "data/commands.js"
with (root / "pstack/aliases.tsv").open(encoding="utf8") as source:
    commands = [
        dict(command="/" + row["slug"], auto=row["implicit"] == "y",
             phrases=ast.literal_eval("[" + row["triggers"] + "]")[1:])
        for row in csv.DictReader(source, delimiter="\t")
    ]

content = "// python3 scripts/catalog.py\nconst commands = " + json.dumps(
    commands, ensure_ascii=False, indent=2
) + ";\n"
if "--check" in sys.argv:
    if target.read_text(encoding="utf8") != content:
        sys.exit("Refresh the public index with python3 scripts/catalog.py")
else:
    target.write_text(content, encoding="utf8")
