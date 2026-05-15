---
name: interactive-slides
description: Build a single-file interactive HTML slide deck (Plotly / D3 / Chart.js) for a project, dataset, paper, or topic. Use when the user asks for "slides", "presentation", "deck", "interactive visualization", "explain this with slides", or runs /interactive-slides. Runs a relentless free-form interview first via AskUserQuestion, then writes one self-contained slides.html. Supports Arabic/RTL, optional KaTeX math, optional headless-chrome verification, and optional brief.md capture of interview decisions.
---

# interactive-slides

Produce ONE self-contained `slides.html` that opens by double-click — no server, no build step. Heavy on interactive plots: sliders, dropdowns, live in-browser computation, animated trajectories where the project warrants them.

## Process

1. **First question always — source mode.** Before anything else, ask via `AskUserQuestion`: is the deck **(a) based on provided code/files/data** (notebook, repo, paper, dataset, docx, PDF), or **(b) a general topic** drawn from the agent's own knowledge, or **(c) a hybrid** (some source files + agent-supplied context)? Branch the rest of the interview on the answer — source-based decks need file paths, fidelity rules, and re-run permission; general-topic decks need depth/level/scope-of-claims.
2. **Interview first — relentlessly.** Use `AskUserQuestion` freely. Keep asking (batches of 1–4) until every branch in [INTERVIEW.md](INTERVIEW.md) is resolved. Do NOT write any HTML until you can write the brief in your head. The user explicitly asked for thorough interviewing — short-cutting this defeats the skill's purpose.
3. **Inventory source material** (skip if mode = general topic). Read existing files (docs, notebooks, datasets, code) with the built-in Read tool. For `.docx`, unzip and tag-strip `word/document.xml` inline. For `.ipynb`, parse the JSON inline. PDFs go through Read directly. If mode = general topic, the interview answers ARE the source — don't fabricate citations or numeric results.
4. **Per-run approval for code execution.** If you want to run a notebook, training script, query, or anything that touches state — propose it first, wait for the user's explicit OK each time. Never auto-execute.
5. **Pick the viz stack** from the interview: Plotly (general 2D/3D, fastest path), D3 (custom 3Blue1Brown-style animation), Chart.js (lightweight). Mixing is fine — load only what each slide needs.
6. **Draft the deck** starting from [`templates/skeleton.html`](templates/skeleton.html). Build slides by composing snippets from [SNIPPETS.md](SNIPPETS.md). Keep each slide a self-contained `<div class="slide">` pushed via `addSlide(html, onShow)`.
7. **Embed data** via [`scripts/inject_data.py`](scripts/inject_data.py). Never paste JSON into HTML by hand — escaping bugs are silent and devastating. For general-topic decks with no real data, generate illustrative arrays in JS directly — and label them as illustrative, never as measurements.
8. **(Only if user asks) Verify.** Run [`scripts/verify_html.sh`](scripts/verify_html.sh) — uses headless Chrome to capture uncaught JS errors. Fix before declaring done.
9. **(Only if user asks) brief.md.** Write a sibling `brief.md` capturing every interview decision so the deck is re-creatable.

## Hard requirements for every deck

- Single file: one `slides.html`, all JSON/CSS/JS inlined or via CDN
- Keyboard navigation: `← / → / Space` + digit jumps (1–9) + `F` fullscreen
- On-screen JS error banner (red, top of screen) — catches uncaught errors so failed runs are immediately visible
- Slide counter + top progress bar
- Exactly one slide has `.active` at a time; renderer adds the class on each navigation
- Works offline once loaded (no runtime-only network calls beyond initial CDN fetch)
- `window.__pendingLibs` lists every external lib the deck depends on, and onShow waits for `LIBS_READY`
- Every `.plot`, `.viz`, or chart `canvas` has a `min-height` (default 240px) — never let flex collapse them to 0
- onShow runs inside `requestAnimationFrame(requestAnimationFrame(...))` so the slide has real dimensions before chart code runs
- Self-test harness present: opening `slides.html?selftest=1` walks every slide and sets `<title>` to `SELFTEST OK` or `SELFTEST FAIL`

## Preflight before declaring done — RUN EVERY TIME

The user already burnt time on "viz silently doesn't paint." Do these checks proactively, not after they complain:

1. **Library list.** Every CDN dep added is also in `window.__pendingLibs`. If you `addScript('https://unpkg.com/three')`, you also add `window.__pendingLibs.push('THREE')`. Forgetting this is why charts paint on slide 5 but not slide 1.
2. **Container heights.** Every container that holds a chart, canvas, or animation has `min-height` set (class `.plot` or `.viz` give this for free). Flex parents have `min-height:0` to allow children to fill. Confirm by opening DevTools and inspecting the container's rect — width AND height > 0.
3. **Scope queries by slide.** Inside onShow, use the passed `root` element: `root.querySelector('#foo')`, NOT `document.getElementById('foo')`. Avoids cross-slide ID collisions when re-rendering.
4. **No top-level chart code outside `addSlide`.** Anything that touches `Plotly`/`d3`/`Chart` must run inside an onShow callback (which is gated by `LIBS_READY`). Top-level chart code races the CDN load.
5. **Open `slides.html?selftest=1` in a browser** (or run `scripts/verify_html.sh slides.html` if headless Chrome is available). Read the on-page `#selftest-report` block. Investigate every line that reports `empty>0` or `ERR:` — those are silent failures.
6. **Visual smoke test on slide 1.** First slide must paint within 1 second of load. If it's blank, the deck is broken — fix before moving on.

If any of 1–6 fail, fix and re-run preflight. Do not hand the deck to the user with these unresolved.

## Interview rules

- Use `AskUserQuestion` in coherent batches (1–4 questions). Don't fire single questions one at a time when several are related.
- After each batch, decide explicitly: any open branches left? If yes, ask again. If no, brief back the plan in 3–5 lines and start drafting.
- Never assume: audience, goal, length, theme, viz stack, language, level of math, animation depth, project vs generic.
- Topics to cover live in [INTERVIEW.md](INTERVIEW.md).
- The user said "relentless" — err on asking one more batch rather than guessing.

## Math content

If the interview reveals equations, derivations, or symbolic reasoning, wire KaTeX via CDN with `auto-render` and use `$...$` / `$$...$$`. Otherwise omit. See [REFERENCE.md](REFERENCE.md#math-katex).

## Arabic / RTL

If the audience is Arabic-speaking or the source is Arabic, set `dir="rtl"`, use IBM Plex Sans Arabic for UI and Amiri for display, mirror layout, and keep numerals Western unless asked otherwise. See [REFERENCE.md](REFERENCE.md#arabic-rtl).

## Source extraction

Use the built-in Read tool directly — no script needed:

- `.docx` → `unzip -p file.docx word/document.xml | sed 's/<[^>]*>//g'` (Bash one-liner)
- `.pdf`  → Read tool (native PDF support)
- `.ipynb` → Read the file as JSON (`python3 -c "import json; …"`) and walk `cells`

Do not paste raw extracted text into slides. Distill into the brief first, then craft each slide intentionally.

## Anti-patterns — do not do these

- Writing slides before the interview is done
- Running notebooks or scripts without explicit per-run approval
- Hand-crafting JSON inside the HTML string (always use `inject_data.py`)
- Adding features the user didn't ask for (extra sliders, decorative animations)
- Producing multi-file output when single-file works
- Skipping the error banner (silent failures are the #1 cause of "nothing showed")
- Forgetting `.active` class on slide render (every slide is `display:none` by default in the skeleton)

## See also

- [INTERVIEW.md](INTERVIEW.md) — relentless-interview topic catalog
- [REFERENCE.md](REFERENCE.md) — viz stacks, KaTeX, RTL, verification, common bugs
- [SNIPPETS.md](SNIPPETS.md) — reusable slide patterns (slider+plot, contour, 3D, race, sweep table)
- [`templates/skeleton.html`](templates/skeleton.html) — baseline file with nav, error catcher, CDNs pre-wired
