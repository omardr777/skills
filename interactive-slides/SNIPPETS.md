# Slide Snippet Library

Drop-in patterns. Each snippet assumes the skeleton runtime (`addSlide(html, onShow)`, `layout()`, `plotConf()`).

---

## Title slide

```js
addSlide(`
<div class="slide title-page">
  <div class="tag">Course · Team</div>
  <h1 class="glow">Deck Title</h1>
  <div class="sub">Subtitle / theme</div>
  <div class="meta" style="margin-top:36px">Names · Instructor · Date</div>
</div>`);
```

---

## Two-column with bullets + plot

```js
addSlide(`
<div class="slide">
  <h2>Section title</h2>
  <div class="row">
    <div class="col">
      <div class="card">
        <h3>Idea</h3>
        <ul><li>Point one</li><li>Point two</li></ul>
      </div>
    </div>
    <div class="col">
      <div class="card"><div id="plot_demo" class="plot"></div></div>
    </div>
  </div>
</div>`, ()=>{
  Plotly.newPlot('plot_demo', [{x:[1,2,3], y:[1,4,9], mode:'lines+markers'}],
    layout({xaxis:{title:'x'}, yaxis:{title:'y'}}), plotConf());
});
```

---

## Slider-driven re-render

```js
addSlide(`
<div class="slide">
  <h2>Tune α</h2>
  <div class="controls">
    <label>α = <b id="lblA">0.05</b></label>
    <input id="sliderA" type="range" min="0.001" max="0.5" step="0.001" value="0.05"/>
  </div>
  <div id="plot_slider" class="plot" style="height:60vh"></div>
</div>`, ()=>{
  const s=document.getElementById('sliderA');
  const lbl=document.getElementById('lblA');
  function draw(a){
    lbl.textContent = a.toFixed(3);
    const xs=[...Array(50).keys()];
    const ys=xs.map(i=>Math.exp(-a*i));
    Plotly.react('plot_slider', [{x:xs,y:ys,mode:'lines',line:{color:'#5dade2',width:3}}],
      layout({xaxis:{title:'step'},yaxis:{title:'value'}}), plotConf());
  }
  s.oninput = ()=>draw(+s.value);
  draw(+s.value);
});
```

---

## Dropdown swap between datasets

```js
addSlide(`
<div class="slide">
  <h2>Compare configurations</h2>
  <div class="controls">
    <select id="cfgSel">
      <option value="a">α = 0.05 (stable)</option>
      <option value="b">α = 1.5 (diverges)</option>
    </select>
  </div>
  <div id="plot_cfg" class="plot"></div>
</div>`, ()=>{
  const CFG = {a:{color:'#58d68d',y:[1,0.6,0.4,0.3]}, b:{color:'#e74c3c',y:[1,4,16,64]}};
  function show(k){
    const c=CFG[k];
    Plotly.react('plot_cfg',[{x:[0,1,2,3],y:c.y,line:{color:c.color,width:3}}],
      layout({yaxis:{type:k==='b'?'log':'linear'}}), plotConf());
  }
  document.getElementById('cfgSel').onchange = e=>show(e.target.value);
  show('a');
});
```

---

## Live in-browser computation (slider runs an algorithm)

For long-running computation, downsample data first and embed via `inject_data.py`. Then:

```js
function runBGD(lr, epochs){
  const theta=new Array(D).fill(0); const losses=[];
  for(let e=0;e<epochs;e++){
    const g = grad(theta);
    for(let j=0;j<D;j++) theta[j] -= lr*g[j];
    losses.push(loss(theta));
  }
  return {theta, losses};
}
```

Bind a "▶ Run" button to call `runBGD` and `Plotly.react` the result.

---

## 2D contour with trajectory overlay

```js
Plotly.newPlot('plot_contour', [
  { type:'contour', x:S.p1, y:S.p2, z:S.Z,
    colorscale:[[0,'#0e1116'],[0.3,'#1a3a5c'],[0.7,'#5dade2'],[1,'#f4d35e']],
    contours:{coloring:'heatmap'}, opacity:0.9, showscale:false },
  { type:'scatter', mode:'lines+markers',
    x:path.map(p=>p[0]), y:path.map(p=>p[1]),
    line:{color:'#5dade2',width:3}, name:'trajectory' },
  { type:'scatter', mode:'markers',
    x:[opt[0]], y:[opt[1]],
    marker:{size:18,color:'#f4d35e',symbol:'star'}, name:'optimum' }
], layout({xaxis:{title:'v₁'}, yaxis:{title:'v₂',scaleanchor:'x'}}), plotConf());
```

---

## 3D surface

```js
Plotly.newPlot('plot_3d', [{
  type:'surface', x:S.p1, y:S.p2, z:S.Z,
  colorscale:[[0,'#0e1116'],[0.5,'#5dade2'],[1,'#f4d35e']],
  opacity:0.9, showscale:false,
  contours:{z:{show:true,color:'#2a3140',project:{z:true}}}
}], layout({
  scene:{
    xaxis:{title:'x',backgroundcolor:'#0e1116',gridcolor:'#232a36'},
    yaxis:{title:'y',backgroundcolor:'#0e1116',gridcolor:'#232a36'},
    zaxis:{title:'z',backgroundcolor:'#0e1116',gridcolor:'#232a36'},
    camera:{eye:{x:1.4,y:-1.5,z:1.0}}
  }
}), plotConf());
```

---

## Grouped bar comparison

```js
Plotly.newPlot('plot_bars', [
  {type:'bar', x:features, y:weights_a, name:'method A', marker:{color:'#5dade2'}},
  {type:'bar', x:features, y:weights_b, name:'method B', marker:{color:'#58d68d'}}
], layout({barmode:'group', xaxis:{tickangle:-30}}), plotConf());
```

---

## Hyperparameter sweep table

```js
addSlide(`
<div class="slide">
  <h2>Sweep</h2>
  <table id="sweepT">
    <thead><tr><th>Run</th><th>α</th><th>Epochs</th><th>Loss</th><th>R²</th></tr></thead>
    <tbody id="sweepB"></tbody>
  </table>
  <button id="sweepGo" class="pill">▶ Run all</button>
  <div id="sweepPlot" class="plot" style="height:300px;margin-top:12px"></div>
</div>`, ()=>{
  const configs=[{a:0.05,e:100},{a:0.5,e:100},{a:1.5,e:100}];
  const results=new Array(configs.length).fill(null);
  function render(){
    document.getElementById('sweepB').innerHTML =
      configs.map((c,i)=>{
        const r=results[i];
        return `<tr><td><button onclick="window._run(${i})">▶</button></td>
          <td>${c.a}</td><td>${c.e}</td>
          <td>${r?r.loss.toFixed(4):'—'}</td>
          <td>${r?r.r2.toFixed(4):'—'}</td></tr>`;
      }).join('');
  }
  window._run = i => {
    const c=configs[i]; const r=runBGD(c.a, c.e);
    results[i] = {loss:r.losses.at(-1), r2: r2Test(r.theta)};
    render(); redraw();
  };
  function redraw(){
    const traces = results.map((r,i)=>r?{x:r.losses.map((_,k)=>k),y:r.losses,mode:'lines',
      name:`α=${configs[i].a}`}:null).filter(Boolean);
    if(traces.length) Plotly.react('sweepPlot', traces, layout({yaxis:{type:'log'}}), plotConf());
  }
  document.getElementById('sweepGo').onclick = ()=> configs.forEach((_,i)=>window._run(i));
  render();
});
```

---

## Animated step-through (play button)

```js
addSlide(`
<div class="slide">
  <h2>Trajectory</h2>
  <div class="controls">
    <button id="playBtn" class="pill">▶ Play</button>
    <input id="step" type="range" min="0" max="100" value="0"/>
    <span id="stepLbl">step 0</span>
  </div>
  <div id="plot_anim" class="plot"></div>
</div>`, ()=>{
  let playing=false, timer=null;
  function show(k){
    const sub = path.slice(0, k+1);
    Plotly.react('plot_anim',[{
      x:sub.map(p=>p[0]), y:sub.map(p=>p[1]),
      mode:'lines+markers', line:{color:'#5dade2',width:3}
    }], layout(), plotConf());
    document.getElementById('stepLbl').textContent = 'step '+k;
    document.getElementById('step').value = k;
  }
  document.getElementById('step').oninput = e => show(+e.target.value);
  document.getElementById('playBtn').onclick = function(){
    if(playing){ clearInterval(timer); playing=false; this.textContent='▶ Play'; return; }
    let k = +document.getElementById('step').value;
    playing=true; this.textContent='⏸ Pause';
    timer = setInterval(()=>{
      k++; if(k>100){clearInterval(timer);playing=false;this.textContent='▶ Play';return;}
      show(k);
    }, 100);
  };
  show(0);
});
```

---

## Math derivation slide

```js
addSlide(`
<div class="slide">
  <h2>Derivation</h2>
  <div class="center">
    <div class="bigeq">$J(\\theta) = \\frac{1}{n}\\|X\\theta - y\\|^2$</div>
    <p>Chain rule on each $\\theta_j$:</p>
    <div class="bigeq">$\\nabla J = \\frac{2}{n}X^\\top(X\\theta - y)$</div>
  </div>
</div>`);
```

(Remember to call `renderMathInElement(deck, …)` after the render — the skeleton does this if KaTeX is wired.)
