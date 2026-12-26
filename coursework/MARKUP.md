# Project files and markup

`template/` in this skill is a working starter project with placeholder text: copy its files into the new project folder, then replace every placeholder.

```
<project>/
  FACTS.md       facts and decisions
  report.json    title page and style overrides
  refs.md        references
  content/       one Markdown file per part
  diagrams/      HTML/SVG sources
  figures/       images used by the report
```

The house style (fonts, headings, tables, captions, page numbers, IEEE references) is built into `scripts/build.py`. When the course template demands otherwise, override keys of its `STYLE` dictionary under `"style"` in `report.json`.

## report.json

```json
{
  "title_page": {
    "logo": "/absolute/path/to/logo.png",
    "before_team": [
      ["University name", 13, false, 18],
      ["College and department", 13, false, 0],
      ["Course code – Report type", 16, true, 24],
      ["Project title", 18, true, 14],
      ["By", 12, false, 14]
    ],
    "team": [{"name": "Full Name", "id": "0000000000", "role": "Leader"}],
    "after_team": [
      ["Supervised by", 12, false, 16],
      ["Supervisor name", 13, true, 0],
      ["Submission date", 12, false, 14]
    ]
  },
  "style": {}
}
```

Each line is `[text, size, bold, space_before]`; `logo_width` is in inches. All of `title_page` is optional, as are `logo`, `team`, `id` and `role`. A relative `logo` path starts at the project folder.

## content/*.md

Built in name order: `00_front.md`, `01_ch1.md`, ... `08_references.md`, `09_appendices.md`. One paragraph per line, blank line between.

| Markup | Result |
|---|---|
| `# Chapter 1 — Introduction` | Chapter, new page |
| `# =Abstract` | Centred front or back heading |
| `## 1.1 Title` / `### 1.1.1 Title` | Headings (type the numbers) |
| `- text` | Bullet |
| `**bold**` `*italic*` `` `code` `` | Inline |
| `SECTION:front` / `SECTION:main` | Start roman / arabic page numbers |
| `TOC` `LOF` `LOT` | Contents, figures, tables |
| `REFERENCES` | The reference list |
| `PAGEBREAK` | Page break |
| `EQ: a = b / c` | Centred equation as plain text |
| Triple backtick fences | Code or pseudocode |
| `FIGURE{fig:name} file.png \| Caption \| 6.0` | Figure from `figures/`, width in inches |
| `{tab:name}` `{fig:name}` | "Table 3", "Figure 2" |
| `{ref:key}` | IEEE number, in order of first citation |

```
TABLE{tab:goals} Caption text
| Column | Column |
| cell | cell |
ENDTABLE
```

A usual `00_front.md`: `SECTION:front`, declaration, acknowledgement, abstract, `TOC`, `LOF`, `LOT`, abbreviations, then `SECTION:main`.

## refs.md

One per line: `[key] A. Author, "Title," Venue, year.` Cite with `{ref:key}`. Uncited entries are left out, with a warning.

## diagrams/*.html

Inline SVG, first line `<!-- size: 1100 700 -->`. White background, Arial, text `#1a1a1a`. A figure shrinks to page width, so size text as canvas width / 50 at least (22px on an 1100px canvas). Boxes `#dbe9f7` with `#2b5797` border; accents `#fde9d9` / `#c0504d` and `#e2efda` / `#548235`. Thin lines, arrow markers, correct UML where used.

## Short page-limited reports

A title block, not a title page: omit `SECTION:` and `TOC`. Start from `"style": {"body_size": 11, "h1_size": 13, "h2_size": 12, "margin_in": 0.7}` and a `logo_width` near 2.5. Use `##` headings, since `#` starts a new page. Ask whether references and appendices count toward the limit; assume they do.

## Limits

The builder covers left-to-right text. Arabic layout, footnotes, real Word equations and merged cells are added by hand in Word, or by extending `scripts/build.py`. It creates its own document; for a supplied `.docx` template see [TEMPLATE.md](TEMPLATE.md).
