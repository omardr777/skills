# Design

## Visual language

- **One idea per slide.** Each slide has one title, one visual and at most one line of text under it. If a slide needs a paragraph, split it into two slides or replace the paragraph with a picture.
- **Large type, centred.** Sizes:
  - hero: 128–150px;
  - chapter title: 120px;
  - slide title: 64px;
  - body: 30px;
  - source line: 16px, at the bottom.
  - Nothing smaller than 18px except the source line.
- **White background.** Use one flat accent colour (default burnt orange `#d4541c`) plus greys.
  - Accent = the hero of the talk (the small or open model, "ours").
  - Grey or ink = the comparison (the big LLM, closed models, "theirs").
  - Keep this mapping the same on every slide.
- **Visuals carry the point:**
  - bars that grow;
  - numbers that count up;
  - lines that draw;
  - shapes drawn to scale;
  - real logos;
  - real screenshots or recordings in a laptop frame;
  - the real output of the real system (a JSON row, a tree).
  - Drawn icons are simple strokes. No faces or mascots.
- **Glanceable results.** One headline number per row, in the accent at about 30px. The detail sits beside it in grey and smaller. A result should be readable in one look.
- **Tables** use CSS grid with `align-items:stretch` and flex cells, so rows line up. Labels go left and numbers go right. The header is small and grey. Every comparison table has the same columns, e.g. *Exactly right · Time · Cost per 1,000 · Data leaves?*
- **Chapter slides** (number, title, one line) separate sections. A thin progress line runs along the bottom.

## Animation

- Every element animates **once when its slide arrives**: up, fade or pop.
  - Stagger elements by 0.15–0.35 s.
  - The whole slide settles within about 4 s.
  - No looping motion and no transitions between slides.
- Animate in reading order. Animate the visual before its takeaway line.
- A click-step (`steps`/`step`) is for a reveal that needs the speaker's timing (a zoom, a before→after). Its `on` hook must reset the slide, so going back and forward replays it cleanly.
- To zoom, animate the SVG `viewBox` each frame. A CSS scale makes it blurry. Move the target to the centre while the scale grows exponentially, so the target stays in view. End with the target at a modest size, not filling the screen. Fade labels through inner `.zlab` wrappers, because the entrance animation's fill would override their opacity.
- Videos: play on arrival, and a click toggles pause and play. `show()` pauses videos when the slide is left.
- Respect `prefers-reduced-motion` (already in `style.css`).

## Slide patterns

The basic patterns are in `template/slides.js`.

- Title: an eyebrow with the topics, plus a short hero phrase with one accented word. No presenter name and no tagline sentence.
- Problem icons: 3–4 stroke icons, each with a one-word heading and a one-line fact.
- Timeline: logos above a drawn line, dots that pop, one short line per event. Recent events in the accent.
- Gap chart: one counting number plus two drawn curves (closed in ink, open in the accent).
- Scoreboard: horizontal bars by score, with logos. A side card for the one benchmark where the hero wins.
- To-scale comparison: areas proportional to the real ratio, a caption saying so at the bottom, and a zoom on click.
- Mechanism diagram (e.g. LoRA): a big grid plus small add-on matrices, with two numbers (share of weights, file size).
- Job slide: one real input, then the labelled decisions as chips, then how many labelled examples.
- Comparison table (small vs LLM), then the results slide placed directly after its job slide.
- Capability benchmark: one test from one measurer (e.g. GPQA Diamond from Artificial Analysis), so famous older closed models can sit on the same chart in grey. Mixing index versions or vendor tables is not allowed.
- "Last year's flagship, now on a laptop": three cards, each with today's small model vs a famous older flagship on the same test, plus a memory card.
- One prompt → output: the prompt in quotes, the model and its hardware, and the real output: a website screenshot, a game playable in an `<iframe sandbox="allow-scripts">` whose `srcdoc` is set in `on`, or two outputs from the same prompt side by side (small vs frontier) with the author's own caveat in the source line.
- Industry case: logo plus name, then three before→after cards (old value struck through in grey, new value large in the accent).
- Cases table: logo · company + job · model · headline result · grey detail.
- Router diagram: drawn paths, a thick accent path for the share handled by the small model.
- Own case: the job → video in a laptop frame or the real output → before vs after table.
- Data shape: input text with names highlighted in sequence → JSON rows → the drawn result.
- Full-scale estimate: two cards (ours vs API) with only the measures the speaker approved.
- Ending: the decision rule (small or big?), then "where to start" as 3 steps, then "Questions?".

## Evidence

- Every slide with a number has a **source line**: who, what, when, and "self-reported" or "third-party" when true.
- **Real runs** when the speaker asks for them:
  - Use the same test set for both sides.
  - Record accuracy, time per request and cost.
  - Cost = measured tokens × the provider's list price. Say this on the slide.
  - Save raw JSON and scripts in `demo-evidence/`.
  - Keys come from the secrets manager, are passed as env vars to child processes, and never go into files.
- **Estimates** scale up the existing measurements with simple arithmetic: no extra runs and no parallel jobs. Label them "≈" and show only the measures the speaker wants.
- Report honestly. If the LLM wins on a measure, the slide says so, in one plain sentence.
- Name models in full ("Fine-tuned 0.6B", "Gemini 3.5 Flash-Lite"), and use the same name on every slide.
- Logos: lobehub icons or simple-icons SVGs, or the site favicon PNG as a fallback.

## Build facts

- The stage is 1600×900 and scales to fit the window. Keys: arrows, space, Home/End, `f` for fullscreen, `r` to replay the slide. A click on the left quarter goes back.
- When inlining an HTML page as a JS string, escape `</` as `<\/`, or its `</script>` ends the deck's own script.
- `build.mjs` inlines fonts, logos, media and JSON, so the HTML file works offline from a USB stick.
- Store the final HTML somewhere permanent. Scratch folders get cleared.
