"""Build a report .docx from <project>/content/*.md, report.json and refs.md (see ../MARKUP.md).

Usage: python3 build.py <project_dir> <output.docx>
The output must not exist: each build is a new version.
"""
from __future__ import annotations

import json
import os
import pathlib
import re
import sys

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor

# House style. Override any key in report.json "style" when the course template demands it.
STYLE = {
    "font": "Times New Roman", "body_size": 12, "h1_size": 14, "h2_size": 14, "h3_size": 12,
    "caption_size": 11, "table_size": 10.5, "header_fill": "D9E2F3", "page_cm": [21.0, 29.7],
    "margin_in": 1.0, "line_spacing": 1.0, "justify": True,
}
PROJECT = pathlib.Path(".")
CONFIG: dict = {}
WARNINGS: list = []


def warn(msg):
    if msg not in WARNINGS:
        WARNINGS.append(msg)
        print(f"WARNING {msg}")


def text_width():
    return STYLE["page_cm"][0] / 2.54 - 2 * STYLE["margin_in"]


# ---------------------------------------------------------------- helpers
def set_cell_shading(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    tcPr.append(shd)


def add_field(paragraph, instr, placeholder=""):
    """Insert a complex field (TOC, PAGE, SEQ ...) with a visible cached result."""
    def run(tag, text=None, **attrs):
        r = OxmlElement("w:r")
        el = OxmlElement(tag)
        for k, v in attrs.items():
            el.set(qn(k), v)
        if text is not None:
            el.set(qn("xml:space"), "preserve")
            el.text = text
        r.append(el)
        paragraph._p.append(r)

    run("w:fldChar", **{"w:fldCharType": "begin", "w:dirty": "true"})
    run("w:instrText", f" {instr} ")
    run("w:fldChar", **{"w:fldCharType": "separate"})
    run("w:t", placeholder)
    run("w:fldChar", **{"w:fldCharType": "end"})


def set_page_number_format(section, fmt, start=None):
    sectPr = section._sectPr
    pg = sectPr.find(qn("w:pgNumType"))
    if pg is None:
        pg = OxmlElement("w:pgNumType")
        sectPr.append(pg)
    pg.set(qn("w:fmt"), fmt)
    if start is not None:
        pg.set(qn("w:start"), str(start))


def footer_page_number(section):
    footer = section.footer
    footer.is_linked_to_previous = False
    p = footer.paragraphs[0] if footer.paragraphs else footer.add_paragraph()
    p.text = ""
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_field(p, "PAGE", "1")


INLINE = re.compile(r"(\*\*.+?\*\*|\*[^*\s][^*]*\*|`[^`]+`)")


def add_inline(paragraph, text, size=None, bold=None, italic=None):
    for part in INLINE.split(text):
        if not part:
            continue
        b, i, code = bold, italic, False
        if len(part) > 4 and part.startswith("**") and part.endswith("**"):
            add_inline(paragraph, part[2:-2], size, True, italic)  # italic or code inside bold
            continue
        elif part.startswith("`") and part.endswith("`"):
            part, code = part[1:-1], True
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            part, i = part[1:-1], True
        run = paragraph.add_run(part)
        run.bold = b
        run.italic = i
        if code:
            run.font.name = "Courier New"
            run.font.size = Pt(10.5)
        elif size:
            run.font.size = Pt(size)


def centered(doc, text, size, bold, before):
    q = doc.add_paragraph()
    q.alignment = WD_ALIGN_PARAGRAPH.CENTER
    q.paragraph_format.space_before = Pt(before)
    q.paragraph_format.space_after = Pt(2)
    r = q.add_run(text)
    r.font.size = Pt(size)
    r.bold = bold


# ---------------------------------------------------------------- document setup
def setup(doc, update_fields):
    sec = doc.sections[0]
    sec.page_width, sec.page_height = (Cm(v) for v in STYLE["page_cm"])
    for side in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(sec, side, Inches(STYLE["margin_in"]))
    font = STYLE["font"]
    st = doc.styles
    normal = st["Normal"]
    normal.font.name = font
    normal.font.size = Pt(STYLE["body_size"])
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), font)
    pf = normal.paragraph_format
    pf.space_after = Pt(6)
    pf.space_before = Pt(0)
    pf.line_spacing = STYLE["line_spacing"]
    for name, size, before, after in (("Heading 1", STYLE["h1_size"], 0, 12),
                                      ("Heading 2", STYLE["h2_size"], 12, 6),
                                      ("Heading 3", STYLE["h3_size"], 10, 4)):
        h = st[name]
        h.font.name = font
        h.font.size = Pt(size)
        h.font.bold = True
        h.font.italic = False
        h.font.color.rgb = RGBColor(0, 0, 0)
        rpr = h.element.get_or_add_rPr()
        fonts = rpr.find(qn("w:rFonts"))
        if fonts is None:
            fonts = OxmlElement("w:rFonts")
            rpr.append(fonts)
        for a in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
            fonts.set(qn(a), font)
        # theme fonts would silently override the font set above
        for a in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
            if fonts.get(qn(a)) is not None:
                del fonts.attrib[qn(a)]
        h.paragraph_format.space_before = Pt(before)
        h.paragraph_format.space_after = Pt(after)
        h.paragraph_format.keep_with_next = True
        h.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    cap = st["Caption"]
    cap.font.name = font
    cap.font.size = Pt(STYLE["caption_size"])
    cap.font.bold = True
    cap.font.italic = False
    cap.font.color.rgb = RGBColor(0, 0, 0)
    cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)
    lb = st["List Bullet"]
    lb.font.name = font
    lb.font.size = Pt(STYLE["body_size"])
    lb.paragraph_format.space_after = Pt(3)
    for toc in ("TOC 1", "TOC 2", "TOC 3", "Table of Figures"):
        try:
            s = st[toc]
            s.font.name = font
            s.font.size = Pt(STYLE["body_size"])
        except KeyError:
            pass
    if update_fields:  # ask Word to refresh TOC and lists when the file is opened
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        doc.settings.element.append(uf)


def title_page(doc):
    tp = CONFIG.get("title_page")
    if not tp:
        return False
    if tp.get("logo"):
        logo = PROJECT / os.path.expanduser(tp["logo"])
        if logo.exists():
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.add_run().add_picture(str(logo), width=Inches(min(tp.get("logo_width", 6.0), text_width())))
        else:
            warn(f"missing logo {logo}")
    for line in tp.get("before_team", []):
        centered(doc, *line)
    team = tp.get("team", [])
    if team:
        cols = [(None, "#", 0.4), ("name", "Name", 3.0), ("id", "ID", 1.4), ("role", "Role", 1.0)]
        cols = [c for c in cols if c[0] is None or any(m.get(c[0]) for m in team)]
        t = doc.add_table(rows=1, cols=len(cols))
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        for cell, (_, head, _w) in zip(t.rows[0].cells, cols):
            add_inline(cell.paragraphs[0], head, size=11, bold=True)
            set_cell_shading(cell, STYLE["header_fill"])
        for i, member in enumerate(team, 1):
            for cell, (key, _, _w) in zip(t.add_row().cells, cols):
                add_inline(cell.paragraphs[0], str(i) if key is None else member.get(key, ""), size=11)
        for row in t.rows:
            for cell, (_, _head, width) in zip(row.cells, cols):
                cell.width = Inches(width)
                cell.paragraphs[0].paragraph_format.space_after = Pt(0)
    for line in tp.get("after_team", []):
        centered(doc, *line)
    return True


# ---------------------------------------------------------------- numbering
# one citation, or a run such as "{ref:a}, {ref:b}" that is merged into "[1], [2]"
CITE_GROUP = re.compile(r"\{ref:[^}]+\}(?:(?:\s*,\s*|\s*[\u2013-]\s*)\{ref:[^}]+\})*")


def collect(files, refs):
    """Number tables, figures and references in document order."""
    labels, refnum = {}, {}
    nt = nf = 0
    for f in files:
        in_code = False
        for line in f.read_text().splitlines():
            st = line.strip()
            if st.startswith("```"):
                in_code = not in_code
                continue
            if in_code or st.startswith("<!--"):
                continue
            m = re.match(r"^(TABLE|FIGURE)\{([^}]+)\}", st)
            if m:
                if m.group(2) in labels:
                    warn(f"duplicate label {m.group(2)}")
                if m.group(1) == "TABLE":
                    nt += 1
                    labels[m.group(2)] = f"Table {nt}"
                else:
                    nf += 1
                    labels[m.group(2)] = f"Figure {nf}"
            for key in re.findall(r"\{ref:([^}]+)\}", st):
                if key not in refs:
                    warn(f"unknown reference {key}")
                elif key not in refnum:
                    refnum[key] = len(refnum) + 1
    for key in refs:
        if key not in refnum:
            warn(f"reference never cited (left out of the list): {key}")
    return labels, refnum


def fmt_numbers(nums):
    nums = sorted(set(nums))
    out, i = [], 0
    while i < len(nums):
        j = i
        while j + 1 < len(nums) and nums[j + 1] == nums[j] + 1:
            j += 1
        if j - i >= 2:
            out.append(f"[{nums[i]}]\u2013[{nums[j]}]")
        else:
            out.extend(f"[{n}]" for n in nums[i:j + 1])
        i = j + 1
    return ", ".join(out)


def resolve(text, labels, refnum):
    def lab(m):
        k = m.group(1)
        if k not in labels:
            warn(f"unknown label {k}")
            return "??"
        return labels[k]
    text = re.sub(r"\{((?:tab|fig):[^}]+)\}", lab, text)

    def cite(m):
        keys = re.findall(r"\{ref:([^}]+)\}", m.group(0))
        if any(k not in refnum for k in keys):
            return "[?]"
        return fmt_numbers([refnum[k] for k in keys])
    return CITE_GROUP.sub(cite, text)


# ---------------------------------------------------------------- body rendering
def add_table(doc, caption_label, caption, rows):
    cap = doc.add_paragraph(style="Caption")
    cap.paragraph_format.keep_with_next = True
    cap.add_run("Table ")
    add_field(cap, "SEQ Table \\* ARABIC", caption_label.split()[-1])
    cap.add_run(" " + caption)
    ncol = max(len(r) for r in rows)
    t = doc.add_table(rows=0, cols=ncol)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    lens = [max(len(r[c]) if c < len(r) else 0 for r in rows) for c in range(ncol)]
    lens = [min(max(n, 6), 60) for n in lens]
    widths = [text_width() * n / sum(lens) for n in lens]
    for ri, r in enumerate(rows):
        cells = t.add_row().cells
        for c in range(ncol):
            cell = cells[c]
            cell.width = Inches(widths[c])
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            add_inline(p, r[c] if c < len(r) else "", size=STYLE["table_size"], bold=True if ri == 0 else None)
            if ri == 0:
                set_cell_shading(cell, STYLE["header_fill"])
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    t.rows[0]._tr.get_or_add_trPr().append(header)
    for row in t.rows:  # a row never splits across pages
        cs = OxmlElement("w:cantSplit")
        cs.set(qn("w:val"), "true")
        row._tr.get_or_add_trPr().append(cs)
    if len(rows) <= 22:  # short tables stay on one page
        for row in t.rows[:-1]:
            for cell in row.cells:
                for par in cell.paragraphs:
                    par.paragraph_format.keep_with_next = True
    doc.add_paragraph().paragraph_format.space_after = Pt(4)


def add_figure(doc, label, fname, caption, width):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    path = PROJECT / "figures" / fname
    if path.exists():
        p.add_run().add_picture(str(path), width=Inches(min(width, text_width())))
    else:
        warn(f"missing figure {fname}")
        p.add_run(f"[missing figure: {fname}]").bold = True
    cap = doc.add_paragraph(style="Caption")
    cap.add_run("Figure ")
    add_field(cap, "SEQ Figure \\* ARABIC", label.split()[-1])
    cap.add_run(" " + caption)


def render_file(doc, path, labels, refnum, refs, state):
    body_align = WD_ALIGN_PARAGRAPH.JUSTIFY if STYLE["justify"] else WD_ALIGN_PARAGRAPH.LEFT
    lines = path.read_text().splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line or line.startswith("<!--"):
            i += 1
            continue
        if line == "PAGEBREAK":
            doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
        elif line in ("SECTION:front", "SECTION:main"):
            sec = doc.add_section(WD_SECTION.NEW_PAGE)
            set_page_number_format(sec, "lowerRoman" if line.endswith("front") else "decimal", 1)
            footer_page_number(sec)
            state["fresh_page"] = True
        elif line in ("TOC", "LOF", "LOT"):
            h = doc.add_paragraph()
            h.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = h.add_run({"TOC": "Table of Contents", "LOF": "List of Figures", "LOT": "List of Tables"}[line])
            r.bold = True
            r.font.size = Pt(STYLE["h1_size"])
            if not state["fresh_page"]:
                h.paragraph_format.page_break_before = True
            state["fresh_page"] = False
            instr = {"TOC": 'TOC \\o "1-3" \\h \\z \\u', "LOF": 'TOC \\h \\z \\c "Figure"',
                     "LOT": 'TOC \\h \\z \\c "Table"'}[line]
            add_field(doc.add_paragraph(), instr, "Right-click and choose Update Field to build this list.")
        elif line == "REFERENCES":
            for key, n in sorted(refnum.items(), key=lambda kv: kv[1]):
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.left_indent = Inches(0.45)
                p.paragraph_format.first_line_indent = Inches(-0.45)
                p.paragraph_format.space_after = Pt(4)
                add_inline(p, f"[{n}] {refs[key]}", size=11)
        elif line.startswith("# "):
            title = line[2:].strip()
            unnumbered = title.startswith("=")
            h = doc.add_heading(level=1)
            h.alignment = WD_ALIGN_PARAGRAPH.CENTER if unnumbered else WD_ALIGN_PARAGRAPH.LEFT
            h.paragraph_format.page_break_before = not state["fresh_page"]
            state["fresh_page"] = False
            add_inline(h, title.lstrip("=").strip())
        elif line.startswith("## "):
            add_inline(doc.add_heading(level=2), line[3:].strip())
            state["fresh_page"] = False
        elif line.startswith("### "):
            add_inline(doc.add_heading(level=3), line[4:].strip())
        elif line.startswith("TABLE{"):
            label, caption = re.match(r"TABLE\{([^}]+)\}\s*(.*)", line).groups()
            rows = []
            i += 1
            while i < len(lines) and lines[i].strip() != "ENDTABLE":
                rl = lines[i].strip()
                if rl.startswith("|"):
                    cells = [resolve(c.strip(), labels, refnum) for c in rl.strip("|").split("|")]
                    if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells if c):
                        rows.append(cells)
                i += 1
            if i == len(lines):
                warn(f"{path.name}: table {label} has no ENDTABLE")
            if rows:
                add_table(doc, labels[label], resolve(caption, labels, refnum), rows)
            else:
                warn(f"empty table {label}")
        elif line.startswith("FIGURE{"):
            m = re.match(r"FIGURE\{([^}]+)\}\s*([^|]+)\|([^|]+)(?:\|\s*([\d.]+))?", line)
            if not m:
                sys.exit(f"{path.name}: bad FIGURE line: {line}")
            label, fname, caption, width = m.groups()
            add_figure(doc, labels[label], fname.strip(), resolve(caption.strip(), labels, refnum),
                       float(width or 6.0))
        elif line.startswith("EQ:"):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            add_inline(p, resolve(line[3:].strip(), labels, refnum), italic=True)
        elif line.startswith("```"):
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                p = doc.add_paragraph()
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.left_indent = Inches(0.1)
                p.paragraph_format.keep_with_next = True
                r = p.add_run(lines[i].rstrip())
                r.font.name = "Courier New"
                r.font.size = Pt(8)
                i += 1
            doc.add_paragraph().paragraph_format.space_after = Pt(2)
        elif line.startswith("- "):
            p = doc.add_paragraph(style="List Bullet")
            add_inline(p, resolve(line[2:], labels, refnum))
            p.alignment = body_align
        else:
            p = doc.add_paragraph()
            p.alignment = body_align
            add_inline(p, resolve(line, labels, refnum))
            state["fresh_page"] = False
        i += 1


def load_refs():
    """refs.md: one `[key] full reference` per line."""
    refs, path = {}, PROJECT / "refs.md"
    if path.exists():
        for line in path.read_text().splitlines():
            m = re.match(r"^\[([^\]]+)\]\s+(.+)$", line.strip())
            if m:
                if m.group(1) in refs:
                    warn(f"duplicate reference key {m.group(1)}")
                refs[m.group(1)] = m.group(2)
    return refs


def main():
    global PROJECT
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    PROJECT, out = (pathlib.Path(a).resolve() for a in sys.argv[1:])
    if out.exists():
        sys.exit(f"{out} exists. Save a new version (_v2, _v3 ...) so hand edits are never lost.")
    cfg = PROJECT / "report.json"
    if cfg.exists():
        CONFIG.update(json.loads(cfg.read_text()))
    STYLE.update(CONFIG.get("style", {}))
    files = sorted(f for f in (PROJECT / "content").glob("*.md") if not f.name.startswith("."))
    if not files:
        sys.exit(f"no content/*.md in {PROJECT}")
    refs = load_refs()
    labels, refnum = collect(files, refs)
    doc = Document()
    body = "\n".join(f.read_text() for f in files)
    has_lists = re.search(r"^(TOC|LOF|LOT)\s*$", body, re.M)
    setup(doc, update_fields=bool(has_lists) and not os.environ.get("NO_UPDATE_FIELDS"))
    if not re.search(r"^SECTION:", body, re.M):
        footer_page_number(doc.sections[0])
    state = {"fresh_page": not title_page(doc)}
    for f in files:
        render_file(doc, f, labels, refnum, refs, state)
    out.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out)
    print(f"saved {out} | tables {sum(v.startswith('Table') for v in labels.values())}"
          f" | figures {sum(v.startswith('Figure') for v in labels.values())}"
          f" | references {len(refnum)} | warnings {len(WARNINGS)}")


if __name__ == "__main__":
    main()
