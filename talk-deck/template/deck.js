// A tiny deck engine: 1600×900 stage, one animation pass when a slide arrives, arrows to move.
const SLIDES = [];
const slide = (html, opts = {}) => SLIDES.push({ html, ...opts });
// a(html, delay, extra classes, style): an element that animates in when its slide arrives
const a = (html, d = 0, cls = '', st = '') => `<div class="a ${cls}" style="--d:${d}s;${st}">${html}</div>`;
const at = (x, y, w, html, d = 0, cls = '', st = '') => `<div class="abs a ${cls}" style="left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}--d:${d}s;${st}">${html}</div>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const img = (k, h, st = '') => `<img class="logo" src="${LOGO[k]}" style="height:${h}px;${st}" alt="">`;
const bar = (w, d, cls = '', h = 30) => `<span class="bar" style="height:${h}px"><i class="${cls}" style="width:${w}%;--d:${d}s"></i></span>`;
const dots = (hit, total, d0, step, cols = 10, color = 'var(--acc)') => `<div class="dots" style="grid-template-columns:repeat(${cols},26px)">${Array.from({ length: total }, (_, k) => `<span class="${k < hit ? 'hit' : ''}" style="--d:${(d0 + k * step).toFixed(2)}s;--c:${color}"></span>`).join('')}</div>`;
// counters: <span data-to="96" data-from="19" data-suf="%" data-d="0.4" data-dur="1.6" data-dec="0">19%</span>
function runCounters(root) {
  root.querySelectorAll('[data-to]').forEach(el => {
    const to = +el.dataset.to, from = +(el.dataset.from || 0), dec = +(el.dataset.dec || 0), suf = el.dataset.suf || '', pre = el.dataset.pre || '';
    const d = +(el.dataset.d || 0) * 1000, dur = +(el.dataset.dur || 1.4) * 1000, fmt = v => pre + v.toFixed(dec) + suf;
    el.textContent = fmt(from); clearTimeout(el._t);
    el._t = setTimeout(() => { const t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) el._r = requestAnimationFrame(f); }; el._r = requestAnimationFrame(f); }, d);
  });
}

let cur = 0, els = [], step = 0;
function fit() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  document.getElementById('stage').style.transform = `translate(-50%, -50%) scale(${s})`;
}
function show(i) {
  i = Math.max(0, Math.min(SLIDES.length - 1, i));
  const prev = els[cur];
  prev.classList.remove('cur', 'on'); prev.querySelectorAll('video').forEach(v => v.pause());
  cur = i; step = 0; const el = els[cur];
  el.classList.add('cur'); void el.offsetWidth; el.classList.add('on');
  runCounters(el); SLIDES[cur].on?.(el);
  document.getElementById('bar').style.width = (cur / (SLIDES.length - 1) * 100) + '%';
  if (location.hash !== '#' + (cur + 1)) history.replaceState(null, '', '#' + (cur + 1));
}
// A slide with steps: {steps: n, step: (el, k) => …} plays step 1..n on the next clicks before moving on.
function next() { const s = SLIDES[cur]; if (s.steps && step < s.steps) { step++; s.step(els[cur], step); } else show(cur + 1); }
function start() {
  const st = document.getElementById('stage');
  st.innerHTML = SLIDES.map((s, i) => `<section class="slide ${s.cls || ''}" data-i="${i}">${s.html}</section>`).join('') + '<div id="bar"></div>';
  els = [...st.querySelectorAll('.slide')];
  fit(); addEventListener('resize', fit);
  addEventListener('keydown', e => {
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); show(cur - 1); }
    else if (e.key === 'Home') show(0); else if (e.key === 'End') show(SLIDES.length - 1);
    else if (e.key === 'f') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
    else if (e.key === 'r') show(cur);
  });
  st.addEventListener('click', e => { if (e.target.closest('video,button,a')) return; e.clientX < innerWidth / 4 ? show(cur - 1) : next(); });
  const n = parseInt(location.hash.slice(1)); els[0].classList.add('cur'); show(n > 0 ? n - 1 : 0);
  window.DECK = { count: SLIDES.length, show, next, cur: () => cur };
}
