"""Show what changed between two .docx files: paragraph text, comments, highlights.

Usage: python3 docx_diff.py <mine.docx> <theirs.docx>
Images and formatting are not compared.
"""
import difflib
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def text(el):
    return "".join(t.text or "" for t in el.iter(W + "t")).strip()


def read(path):
    z = zipfile.ZipFile(path)
    body = ET.fromstring(z.read("word/document.xml"))
    # lines ending in tab + page number are table of contents entries
    paras = [t for p in body.iter(W + "p") if (t := text(p)) and not re.search(r"\t\d+$", t)]
    notes = []
    if "word/comments.xml" in z.namelist():
        comments = ET.fromstring(z.read("word/comments.xml"))
        notes += [f"COMMENT: {text(c)}" for c in comments.iter(W + "comment")]
    for p in body.iter(W + "p"):
        marked = "".join(text(r) for r in p.iter(W + "r") if r.find(f"{W}rPr/{W}highlight") is not None)
        if marked:
            notes.append(f"HIGHLIGHT: {marked}")
    return paras, notes


if len(sys.argv) != 3:
    sys.exit(__doc__)
(a, _), (b, notes) = read(sys.argv[1]), read(sys.argv[2])
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
    if tag != "equal":
        print(f"== {tag}")
        for line in a[i1:i2]:
            print(f"  - {line}")
        for line in b[j1:j2]:
            print(f"  + {line}")
print("\n".join(notes))
