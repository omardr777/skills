# Reference

## Viz stack selection

| Stack    | Pick when                                                                  | CDN                                                                 |
|----------|----------------------------------------------------------------------------|---------------------------------------------------------------------|
| Plotly   | General 2D/3D, fastest path, interactive zoom/hover/rotate                 | `https://cdn.plot.ly/plotly-2.35.2.min.js`                          |
| D3       | Custom 3Blue1Brown-style animation, hand-crafted transitions               | `https://d3js.org/d3.v7.min.js`                                     |
| Chart.js | Lightweight standard charts (bar, line, scatter) with no 3D needs          | `https://cdn.jsdelivr.net/npm/chart.js`                             |

You can mix per slide. Don't load all three by default — adds ~700 KB unused weight.

## Math (KaTeX)

Only wire this up when the interview reveals equations or symbolic content.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css"/>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"
  onload="renderMathInElement(document.body,{delimiters:[
    {left:'$$',right:'$$',display:true},
    {left:'$',right:'$',display:false}]})"></script>
```

After each `addSlide(...)` render, call `renderMathInElement(deck, {...})` again so newly-injected math is typeset.

## Arabic / RTL

- `<html lang="ar" dir="rtl">`
- UI font: **IBM Plex Sans Arabic** — `https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap`
- Display font: **Amiri** — `https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap`
- Mirror layout: pre/next buttons swap sides; progress bar grows right-to-left
- Numerals: keep Western (`٢٠٢٤` is unusual on technical decks) unless asked otherwise
- Punctuation: use Arabic comma `،` and question mark `؟` when writing prose

## Verification (optional, when user asks)

Run:

```bash
scripts/verify_html.sh slides.html
```

It loads the deck in headless Chrome, captures console errors for ~8 seconds, and exits non-zero if any `Uncaught` errors fired. Fix and re-verify before reporting done.

## Common bugs that cause "nothing shows" — and how the new skeleton handles them

The current skeleton already defends against all of these. If you hand-roll your own deck, you must reimplement these.

1. **Forgot `.active` class.** Every slide is `display:none`. Renderer adds `.active` after `innerHTML`. Source of #1 failure.
2. **CDN library not loaded yet when onShow runs.** Fixed by `window.__pendingLibs` + `LIBS_READY` promise. Every external lib must be listed in `__pendingLibs`. Forgetting this is why "slide 5 paints but slide 1 doesn't."
3. **Flex container collapses to 0 height.** Plotly draws into a zero-pixel box; nothing visible. Fixed by `.plot,.viz{min-height:240px}` and `min-height:0` on flex parents. Always inspect computed rect in DevTools — `width × height` must both be > 0.
4. **onShow runs before layout settles.** First paint may not have given the slide real dimensions. Fixed by double `requestAnimationFrame` inside render(). Without it, Plotly auto-size picks 1×1.
5. **Top-level chart code outside addSlide.** Code at the bottom of the `<script>` that calls `Plotly.newPlot` races the CDN. Put it inside an `addSlide` `onShow` callback so `LIBS_READY` gates it.
6. **Cross-slide ID collisions.** `getElementById('plot1')` finds the wrong instance after navigation. Fixed by scoping with the `root` argument: `root.querySelector('#plot1')`.
7. **Silent runtime errors.** Promise rejections + `console.error` calls used to vanish. Fixed by errbox capturing `error`, `unhandledrejection`, and a wrapped `console.error`.
8. **JSON injection broke escaping.** `inject_data.py` refuses any payload containing `</script>`.
9. **Template literal `${}` evaluated at addSlide time.** Define data (`DATA`, `TRAIN`) before any `addSlide(...)` call that interpolates from it.
10. **Plotly/KaTeX CDN blocked** (corporate proxy). Title slide still paints, charts won't. The library-ready gate will eventually time out and `console.error` a message — surfaces in errbox.

## Self-test mode

Open `slides.html?selftest=1` (or run `scripts/verify_html.sh slides.html`). The harness:

- Walks every slide with a 500 ms dwell
- Captures any error appearing in errbox during that slide
- Counts plot containers with `width < 10` or `height < 10` or no children as **empty**
- Sets `<title>` to `SELFTEST OK` if every slide is clean, `SELFTEST FAIL` otherwise
- Renders the per-slide report into `#selftest-report` (fixed, full-screen) for human review

## Data embedding

For data ≤ ~500 KB: inline as `<script id="DATA" type="application/json">…</script>`.
For data > ~500 KB: consider downsampling (e.g., random sample of N rows) before embedding. The user's audience cares about the *story*, not the *full dataset*.

`inject_data.py` reads a JSON file and a template HTML with `__PLACEHOLDER__` strings, replaces them, and writes the output. It refuses to embed JSON containing `</script>` (which would break the page) and warns above 500 KB.

## Slide skeleton invariants

The `templates/skeleton.html` template gives you:

- Dark / light theme classes (toggle via `body.classList`)
- Error banner wired to `window.addEventListener('error', …)`
- Progress bar + slide counter
- Keyboard nav (`← / → / Space` + digit jumps + `F` fullscreen)
- `addSlide(html, onShow)` + `render()` runtime
- Empty `<script id="DATA">` placeholder for `inject_data.py`

Do NOT remove these. Override styles, add slides, but keep the runtime contract.

## Performance

- Each `<div class="slide">` is rendered into `#deck` only when active — keeps DOM small.
- Plotly is slow on first paint (~200 ms). Don't add 12 slides each with 5 Plotly traces unless you have to.
- For multi-thousand-point scatter plots, sample down to 2k visible points; the audience cannot perceive more.

## When to use `Plotly.react` vs `Plotly.newPlot`

- `Plotly.react` if the same plot's data changes (slider-driven update) — fast diff
- `Plotly.newPlot` for first render or full layout change

## Animation patterns (when interactivity is wanted)

- **Slider-driven** — bind `input` event to a `Plotly.react` call with new `data`.
- **Auto-play** — `setInterval` advancing an index; `requestAnimationFrame` for smoother motion. Always include a pause button.
- **Click-to-set** — `plot.on('plotly_click', e => …)`; great for "click to choose a starting point" demos.
