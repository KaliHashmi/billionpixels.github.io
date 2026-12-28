"""Prints the texts and labels in a Maestro screen dump, one per line, with their position."""
import json
import sys

raw = open(sys.argv[1], encoding="utf-8").read()
start = raw.find("{")
if start < 0:
    sys.exit("no screen dump: " + raw[:300])


def walk(node):
    a = node.get("attributes", {})
    words = [f"{k}={a[k]!r}" for k in ("text", "accessibilityText", "hintText", "title", "resource-id") if a.get(k)]
    if words:
        print(" ", a.get("bounds", ""), " ".join(words))
    for child in node.get("children", []):
        walk(child)


walk(json.JSONDecoder().raw_decode(raw[start:])[0])
