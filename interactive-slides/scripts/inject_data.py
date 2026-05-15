#!/usr/bin/env python3
"""Safely embed a JSON file into an HTML template by replacing placeholder tokens.

Usage:
  python3 inject_data.py TEMPLATE.html DATA.json OUT.html [KEY=VAL ...]

Replaces __DATA_PLACEHOLDER__ with the JSON content (minified).
Additional KEY=VAL pairs replace __KEY__ tokens with their literal value (no JSON).

Refuses to embed JSON whose serialized form contains '</script>' (would break the page).
Warns if the embedded JSON exceeds 500 KB.
"""
import sys, json, os

def main():
    if len(sys.argv) < 4:
        sys.exit("usage: inject_data.py TEMPLATE.html DATA.json OUT.html [KEY=VAL ...]")
    template_path, data_path, out_path, *extras = sys.argv[1:]

    with open(template_path, "r", encoding="utf-8") as f:
        html = f.read()
    with open(data_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    serialized = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    if "</script>" in serialized:
        sys.exit("error: JSON contains '</script>' substring — would break the page. Sanitize first.")
    if len(serialized) > 500_000:
        print(f"warning: embedded data is {len(serialized)/1024:.0f} KB — consider downsampling",
              file=sys.stderr)

    if "__DATA_PLACEHOLDER__" not in html:
        sys.exit("error: template is missing __DATA_PLACEHOLDER__ token")
    html = html.replace("__DATA_PLACEHOLDER__", serialized)

    for kv in extras:
        if "=" not in kv:
            sys.exit(f"error: extra arg '{kv}' is not KEY=VAL")
        k, v = kv.split("=", 1)
        token = f"__{k}__"
        if token not in html:
            print(f"warning: token {token} not found in template", file=sys.stderr)
        html = html.replace(token, v)

    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"wrote {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")

if __name__ == "__main__":
    main()
