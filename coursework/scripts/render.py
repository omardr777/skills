"""Render <project>/diagrams/<name>.html to <project>/figures/<name>.png with headless Chrome.

The first line of each HTML file must be: <!-- size: WIDTH HEIGHT -->
Usage: python3 render.py <project_dir> [name ...]   (no names = all)
"""
import os
import pathlib
import re
import subprocess
import sys

CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")

if len(sys.argv) < 2:
    sys.exit(__doc__)
project = pathlib.Path(sys.argv[1]).resolve()
(project / "figures").mkdir(exist_ok=True)
for name in sys.argv[2:] or [p.stem for p in sorted((project / "diagrams").glob("*.html"))]:
    src = project / "diagrams" / f"{name}.html"
    m = re.search(r"size:\s*(\d+)\s+(\d+)", src.read_text().split("\n", 1)[0])
    if not m:
        sys.exit(f"{src}: first line must be <!-- size: W H -->")
    out = project / "figures" / f"{name}.png"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--force-device-scale-factor=2", f"--window-size={m[1]},{m[2]}",
                    f"--screenshot={out}", src.as_uri()], check=True, capture_output=True)
    print(f"wrote {out}")
