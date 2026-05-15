# Interview Topic Catalog

The interview is **free-form** — you decide cadence and exact wording, but you must keep going until **every** topic below either has an answer or is explicitly N/A. Use `AskUserQuestion` in batches of 1–4 related questions.

When you think you're done, do one final sanity sweep against this list before drafting.

## 1. Source Mode — ASK FIRST, BEFORE ANY OTHER QUESTION

Single mandatory first `AskUserQuestion`:

> "Is this deck based on **provided code/files/data**, on **general knowledge** (agent supplies the content from training), or a **hybrid**?"

Options to surface:
- **Code/files** — you have a notebook, repo, paper, dataset, docx, PDF, etc. Agent reads them, never fabricates numbers.
- **General topic** — pure explainer. Agent uses its own knowledge. No false claims about specific datasets/papers unless requested + cited.
- **Hybrid** — some source files exist, but the agent fills in background/intro/context from general knowledge.

Branch the rest of the interview on the answer:

### If "Code/files" or "Hybrid"
- Which files? Absolute paths.
- Which numbers/figures/results MUST appear (high-fidelity)?
- May the agent **execute** the notebook/script to refresh results, or only read?
- Is there a written brief (PRD, abstract, report) to ground the deck in?
- Anything explicitly off-limits (secrets, private data, draft sections)?

### If "General topic" or "Hybrid"
- What's the topic in one sentence?
- Depth: 3-minute explainer / lecture / deep technical dive?
- Are made-up illustrative numbers OK, or must everything be cited?
- If citations needed: list sources you trust, or let agent pick?
- Should the agent flag "I'm not 100% sure about this fact" inline?

## 2. Audience & Goal

- Who's watching? (Instructor + classmates? Investors? Public? Internal team?)
- What single thing must they take away?
- What's the level — assume zero background, undergrad, expert?
- Will the presenter speak to the slides, or is this self-running?

## 3. Length, Pacing, Time-Box

- How many slides roughly? (Hard cap?)
- How long is the presentation? (5 min vs 30 min changes everything.)
- Should slides be dense (lots per slide) or sparse (one idea per slide)?

## 4. Visual Style / Theme

Ask explicitly — never default. Common options:

- **3Blue1Brown dark** — navy bg, gold accents, serif type, KaTeX math
- **Light academic** — white bg, conservative
- **Corporate** — clean, brand-tinted
- **Playful** — colourful, illustrated
- **Custom** — user dictates palette + typography

## 5. Visualization Stack

- Plotly (general 2D/3D, fastest path)
- D3 (custom 3B1B-style animation)
- Chart.js (lightweight standard charts)
- Plain canvas/SVG (for unique animations only)
- Mix per slide if needed

## 6. Interactivity Depth

Per the project, decide:

- Sliders / dropdowns binding to live re-render?
- In-browser computation (running an algorithm in JS based on slider values)?
- Animated step-through (play/pause/scrub over iterations or frames)?
- Click-to-place starting points / interactive parameter exploration?
- Static charts only?

Don't assume features — only add what the project warrants and the user wants.

## 7. Math / Symbolic Content

- Will the deck contain equations, derivations, or symbolic reasoning?
- If yes, wire KaTeX. If no, skip.
- Should equations be derived live (animation) or static (`$$...$$`)?

## 8. Language / Direction / Accessibility

- Primary language?
- RTL needed? (Arabic, Hebrew, Persian)
- Bilingual / language toggle?
- Keyboard + screen-reader basics required?
- High-contrast option needed?

## 9. Data Handling

- Where does data come from? Pasted JSON? CSV files? Computed from notebook output?
- How large is it? (If >1MB, propose external file or downsampling.)
- Is the user OK with embedding the data inside the HTML, or sensitive?

## 10. Code Execution Permission

- May you run notebooks / scripts to gather numbers?
- Reminder: every run requires its own explicit OK. Propose what, wait for go.

## 11. Branding / Identity

- Logo? Team name? Instructor name? Course?
- Where on the slides? (Title only? Every slide?)
- Footer text?

## 12. Output Artefacts

- Single `slides.html` — default and what the skill enforces
- Optional `brief.md` capturing interview decisions?
- Optional headless-chrome verification before "done"?
- Optional printable PDF export?

## 13. Hand-off / Deployment

- Will it be opened locally, attached to email, served from a static host?
- Any environment constraints (offline only, corporate browser, ancient Safari)?

## 14. Hard Constraints / Red Lines

- Anything the user explicitly doesn't want? (No emojis? No 3D plots? No autoplay?)
- Time pressure? (Need a draft in 10 minutes vs polished?)

---

## After every batch, ask yourself

> "If I started drafting right now, what would I have to guess?"

If the answer isn't "nothing important," ask another batch.

## When you think you're done

Brief back in 3–5 lines:

> Audience: …  · Goal: …  · Length: …  · Theme: …  · Stack: …  · Interactivity: …  · Output: …

Wait for confirmation, then draft.
