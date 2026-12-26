/* Example deck: one slide per core pattern. Replace the content, keep the helpers.
   Engine (deck.js): slide(html, {on, steps, step, cls}); a(html, delay, cls, style); at(x, y, w, html, delay, cls, style).
   The stage is 1600×900. Every .a element animates once when its slide arrives (classes: up by default, fade, pop). */
const chapter = (n, t, p) => slide(`<div class="c chap">${a(`<div class="num">${n}</div>`, 0)}${a(`<div class="t">${t}</div>`, .1)}${p ? a(`<div class="p">${p}</div>`, .35) : ''}</div>`);
const title = (t, d = 0, y = 92) => at(0, y, 1600, `<div class="t1">${t}</div>`, d, '', 'text-align:center');
const sub = (t, d = .15, y = 170) => at(0, y, 1600, `<div class="p" style="text-align:center">${t}</div>`, d);
const src = t => `<div class="src">${t}</div>`;
// Comparison table: first row is the header; hi = {'row,col': 1} paints a cell in the accent (the small/open model's wins).
const table = (rows, cols, hi = {}) => `<div style="display:grid;grid-template-columns:${cols};align-items:stretch">${rows.map((r, i) => r.map((c, j) => `<div class="a" style="--d:${(.3 + i * .25).toFixed(2)}s;display:flex;flex-direction:column;justify-content:center;align-items:${j ? 'flex-end' : 'flex-start'};padding:${i ? 20 : 0}px 12px ${i ? 20 : 14}px;${i ? 'border-top:2px solid var(--line);' : ''}${j ? 'text-align:right;' : ''}font-size:${i ? (j ? 34 : 27) : 21}px;font-weight:${i && j ? 700 : 500};color:${!i ? 'var(--mute)' : hi[`${i},${j}`] ? 'var(--acc)' : 'var(--ink)'}">${c}</div>`).join('')).join('')}</div>`;

/* Title: the topic, nothing else (no presenter name, no tagline sentence). */
slide(`<div class="c">
  ${a('<div class="s" style="font-size:30px;letter-spacing:.02em;margin-bottom:26px">Topic A · Topic B · Topic C</div>', 0)}
  ${a('<div class="hero" style="font-size:128px">Short, plain, <span class="acc">memorable.</span></div>', .15)}
</div>`);

chapter('1', 'Chapter name', 'One short line under it');

/* One big number that counts up, with its source. */
slide(title('How far behind?', 0, 80)
  + at(0, 260, 1600, `<div class="c" style="position:static"><div class="hero acc">≈ <span data-to="4" data-d=".4" data-dur="1.2">0</span> months</div></div>`, .1)
  + src('Source, date read.'));

/* Bars: one row per thing; the hero row in the accent. */
slide(title('Same test: three ways', 0, 80)
  + at(200, 240, 1200, `<div style="display:grid;grid-template-columns:420px 1fr 90px;gap:22px 24px;align-items:center">
      <span style="font-size:26px;color:var(--mute)">Baseline</span>${bar(19, .4, '', 36)}<b style="font-size:30px;color:var(--mute)">19%</b>
      <span style="font-size:26px">Big LLM API</span>${bar(64, .7, '', 36)}<b style="font-size:30px">64%</b>
      <span style="font-size:26px;font-weight:700">Fine-tuned small model</span>${bar(97, 1.0, 'acc', 36)}<b class="acc" style="font-size:30px">97%</b>
    </div>`, .2)
  + src('Real run on N test items, date. Cost = tokens × list price.'));

/* Comparison table: same columns every time (accuracy, time, cost, privacy). */
slide(title('Small model vs LLM', 0, 70)
  + at(160, 220, 1280, table([
    ['', 'Exactly right', 'Time per request', 'Cost per 1,000', 'Data leaves?'],
    ['Fine-tuned 0.5B<span class="s" style="font-size:20px">on a laptop</span>', '35 / 40', '0.28 s', '$0', 'No'],
    ['LLM API<span class="s" style="font-size:20px">rules in the prompt</span>', '40 / 40', '0.77 s', '$0.08', 'Yes'],
  ], '1.7fr 1fr 1fr 1fr 0.8fr', { '1,2': 1, '1,3': 1, '1,4': 1 }), 0, '', 'opacity:1')
  + at(0, 600, 1600, '<div class="p" style="text-align:center">One honest sentence on who won what.</div>', 1.4)
  + src('What was run, where, when.'));

/* Click step: a to-scale zoom. The SVG viewBox is animated each frame so shapes stay sharp; the target slides
   to the centre while the scale grows exponentially, so it never leaves the view. Labels fade via inner .zlab. */
const ZR = 300, zr = ZR * Math.sqrt(0.6 / 2800), ZX = 1210, ZY = 470, ZEND = [800, 400], ZRAD = 170;
slide(title('How small is small?', 0, 70)
  + `<svg class="abs zoomsvg" style="left:0;top:0" width="1600" height="900" viewBox="0 0 1600 900"><circle cx="560" cy="500" r="${ZR}" fill="#d9d9de"/><circle cx="${ZX}" cy="${ZY}" r="${zr}" fill="var(--acc)"/></svg>`
  + `<div class="abs a" style="left:0;top:850px;width:1600px;text-align:center;--d:.9s"><div class="zlab" style="transition:opacity .5s"><span class="s" style="font-size:18px">Areas drawn to scale.</span></div></div>`
  + `<div class="abs zend" style="left:0;top:${ZEND[1] + ZRAD + 40}px;width:1600px;text-align:center;opacity:0;transition:opacity .6s"><div class="t2">The small one fits on a laptop.</div></div>`,
{
  steps: 1,
  on: el => { const s = el.querySelector('.zoomsvg'); cancelAnimationFrame(s._r); s.setAttribute('viewBox', '0 0 1600 900'); el.querySelector('.zend').style.opacity = 0; el.querySelectorAll('.zlab').forEach(l => l.style.opacity = ''); },
  step: el => {
    const s = el.querySelector('.zoomsvg'), u1 = zr / ZRAD, t0 = performance.now(), D = 2800;
    el.querySelectorAll('.zlab').forEach(l => l.style.opacity = 0);
    const f = t => {
      const p = Math.min(1, (t - t0) / D), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      const u = Math.exp(Math.log(u1) * e), sx = ZX + (ZEND[0] - ZX) * e, sy = ZY + (ZEND[1] - ZY) * e;
      s.setAttribute('viewBox', `${ZX - sx * u} ${ZY - sy * u} ${1600 * u} ${900 * u}`);
      if (p < 1) s._r = requestAnimationFrame(f); else el.querySelector('.zend').style.opacity = 1;
    };
    s._r = requestAnimationFrame(f);
  },
});

/* Video in a laptop frame (media/demo.mp4 → MEDIA.demo). Plays on arrival; click toggles. */
if (MEDIA.demo) slide(title('The app, live', 0, 50)
  + at(290, 180, 1020, `<div class="laptop"><div class="scr"><video src="${MEDIA.demo}" muted playsinline preload="auto"></video></div><div class="base"></div></div>`, .2, 'fade'),
{ on: el => { const v = el.querySelector('video'); v.currentTime = 0; v.play().catch(() => {}); v.onclick = () => (v.paused ? v.play() : v.pause()); } });

slide(`<div class="c">${a('<div class="hero">Questions?</div>', .1)}</div>`);

start();
