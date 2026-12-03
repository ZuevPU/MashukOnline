/* Общие инструменты живой схемы, измерения и записи наблюдений. */
(() => {
  'use strict';
  const C = { ink: '#173750', blue: '#2f6cb0', aqua: '#8bcadd', pale: '#dbeaf0', line: '#b9cbd3', red: '#d3433b', amber: '#edb452', green: '#39816b', white: '#fff', paper: '#f3f6f7', night: '#142d47' };
  const fmt = (x, d = 2) => (Number(x) || 0).toLocaleString('ru', { maximumFractionDigits: d });
  const rad = deg => deg * Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clone = x => JSON.parse(JSON.stringify(x));
  const byId = id => document.getElementById(id);
  function el(tag, parent, value, css) {
    const item = document.createElement(tag);
    if (css) item.className = css;
    if (value !== undefined) item.textContent = value;
    parent.append(item);
    return item;
  }
  function btn(parent, label, fn, secondary = true) {
    const b = el('button', parent, label, secondary ? 'secondary' : '');
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  class Drawing {
    constructor(canvas) {
      this.ctx = canvas.getContext('2d');
      this.ctx.setTransform(2, 0, 0, 2, 0, 0);
    }
    clear(fill = C.paper) { this.ctx.fillStyle = fill; this.ctx.fillRect(0, 0, 660, 320); }
    rect(x, y, w, h, fill, r = 0) {
      const c = this.ctx;
      c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
    }
    path(points, stroke = C.ink, width = 2, fill = '', closed = false) {
      if (!points.length) return;
      const c = this.ctx;
      c.beginPath(); c.moveTo(...points[0]);
      for (const p of points.slice(1)) c.lineTo(...p);
      if (closed || fill) c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke && width) { c.lineWidth = width; c.strokeStyle = stroke; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
    }
    line(x, y, u, v, color = C.ink, width = 2) { this.path([[x,y],[u,v]],color,width); }
    ellipse(x, y, a, b, fill, edge = '', width = 2, angle = 0) {
      const c = this.ctx;
      c.beginPath(); c.ellipse(x, y, a, b, angle, 0, Math.PI * 2);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
    }
    dot(x, y, r, fill, edge, width) { this.ellipse(x, y, r, r, fill, edge, width); }
    text(str, x, y, size = 19, color = C.ink, align = 'left', weight = 550) {
      const c = this.ctx;
      c.font = weight + ' ' + size + 'px system-ui, sans-serif'; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(str, x, y);
    }
    arrow(a, b, color = C.blue, width = 3) {
      const theta = Math.atan2(b[1] - a[1], b[0] - a[0]);
      this.path([a, b], color, width);
      this.path([[b[0]-11*Math.cos(theta-.45), b[1]-11*Math.sin(theta-.45)],b,[b[0]-11*Math.cos(theta+.45), b[1]-11*Math.sin(theta+.45)]], color,width);
    }
    dashed(fn) { this.ctx.save(); this.ctx.setLineDash([5,6]); fn(); this.ctx.restore(); }
  }
  function axes(g, box, xs, ys, xLabel, yLabel) {
    const [left,top,width,height] = box;
    const pos = (x,y) => [left + (x-xs[0])/(xs.at(-1)-xs[0])*width, top + height - (y-ys[0])/(ys.at(-1)-ys[0])*height];
    for (const x of xs) {
      const [px,py] = pos(x,ys[0]);
      g.line(px,top,px,py,C.pale,1); g.text(fmt(x),px,py+15,15,C.ink,'center');
    }
    for (const y of ys) {
      const [px,py] = pos(xs[0],y);
      g.line(px,py,left+width,py,C.line,1); g.text(fmt(y),px-8,py,15,C.ink,'right');
    }
    g.text(yLabel,left,top-17,16); g.text(xLabel,left+width,top+height+36,16,C.ink,'right');
    return pos;
  }
  function seedRandom(seed) {
    let n = seed >>> 0;
    return () => { n = (Math.imul(n,1664525)+1013904223) >>> 0; return n/4294967296; };
  }

  function bench(title, caption, initial, draw) {
    const s = clone(initial);
    const model = byId('model'), controls = byId('controls'), analysis = byId('analysis');
    el('h2', model, title);
    const canvas = el('canvas', model);
    canvas.width = 1320; canvas.height = 640; canvas.setAttribute('role','img'); canvas.setAttribute('aria-label',title);
    const g = new Drawing(canvas);
    const strip = el('dl', model, '', 'metric-strip');
    el('p', model, caption, 'sheet-caption');
    el('h2', controls, 'Управление');
    const inputs = el('div', controls);
    const actions = el('div', controls, '', 'row');
    const conditions = [];
    const book = el('details', analysis, '', 'notebook');
    const summary = el('summary', book, 'Журнал наблюдений');
    const record = el('ol', book, '', 'record-list');
    const kind = JSON.parse(byId('lab-data').textContent).lab.id;
    let prediction;
    if (kind === 'experiment' || kind === 'sandbox') {
      const field = el('label', book, 'Мой прогноз', 'field');
      prediction = el('textarea', field); prediction.rows = 2;
      prediction.placeholder = 'Что изменится при следующем действии?';
    }
    const note = el('label', book, 'Мой вывод', 'field');
    const noteInput = el('textarea', note); noteInput.rows = 2;
    noteInput.placeholder = 'Что изменилось и какое наблюдение это подтверждает?';
    let timer, autoBtn, metrics = [], checks = [];
    const sync = [];
    function stop() {
      clearInterval(timer); timer = undefined;
      if (autoBtn) autoBtn.textContent = autoBtn.dataset.play;
    }
    function render() {
      for (const f of sync) f();
      g.clear();
      const out = draw(s,g);
      metrics = out.metrics;
      metrics.forEach(([name,value],i) => {
        let row = strip.children[i];
        if (!row) { row = el('div',strip); el('dt',row); el('dd',row); }
        row.firstChild.textContent = name; row.lastChild.textContent = value;
      });
      const status = byId('result');
      if (status.textContent !== out.note) status.textContent = out.note;
    }
    function changed(key,value,fn) {
      stop(); s[key] = value;
      checks.forEach(check => check.clear(false));
      if (fn) fn(s);
      render();
    }
    function range(key, name, min, max, step, unit = '', fn) {
      const wrap = el('label',inputs,'','field'), head = el('span',wrap,'','range-head');
      el('span',head,name);
      const out = el('output',head), input = el('input',wrap);
      Object.assign(input, {type:'range',min,max,step});
      input.setAttribute('aria-label',name);
      input.addEventListener('input', () => changed(key,+input.value,fn));
      sync.push(() => { input.value = s[key]; out.textContent = typeof unit === 'function' ? unit(s[key]) : fmt(s[key]) + unit; input.setAttribute('aria-valuetext',out.textContent); });
      conditions.push(() => [name, out.textContent]);
      return input;
    }
    function choice(key,name,labels,fn) {
      const fs = el('fieldset',inputs,'','tab-options');
      el('legend',fs,name);
      const row = el('div',fs,'','row');
      const buttons = labels.map((label,i) => btn(row,label,()=>changed(key,i,fn)));
      sync.push(()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s[key]))));
      conditions.push(() => [name, labels[s[key]]]);
      return buttons;
    }
    function action(name, fn, primary = false) {
      return btn(actions,name,()=>{ stop(); checks.forEach(check=>check.clear(false)); fn(s); render(); },!primary);
    }
    function playback(fn, ms = 550, name = 'Авто') {
      autoBtn = btn(actions,name,()=>{
        if (timer !== undefined) { stop(); return; }
        checks.forEach(check=>check.clear(false));
        const tick = () => { const more = fn(s); render(); if (more === false) stop(); return more; };
        if (tick() === false) return;
        autoBtn.textContent = 'Пауза'; timer = setInterval(tick,ms);
      });
      autoBtn.dataset.play = name;
    }
    function rotate(key) {
      let prev;
      canvas.style.touchAction = 'pan-y';
      canvas.addEventListener('pointerdown', e => { if (e.button !== 0) return; prev=e.clientX; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => {
        if (prev === undefined) return;
        changed(key,(Math.round(s[key]+(e.clientX-prev)*.8)+540)%360-180);
        prev=e.clientX;
      });
      canvas.addEventListener('lostpointercapture',()=>{prev=undefined;});
    }
    function question(label, options, correct, hint) {
      const wrap = el('div',controls,'','check-question'), field = el('label',wrap,label,'field');
      const input = el(options ? 'select' : 'input',field);
      if (options) for (const value of ['Выберите ответ',...options]) el('option',input,value);
      else { input.type='number'; input.step='any'; }
      const msg = el('p',wrap,'','quiz-feedback'); msg.setAttribute('role','status');
      btn(wrap,'Проверить ответ',()=>{
        const val = options ? input.selectedIndex-1 : +input.value;
        if (options ? val < 0 : input.value.trim() === '') { msg.textContent='Сначала введите или выберите свой ответ.'; return; }
        msg.textContent = correct(s,val) ? 'Верно. '+(typeof hint==='function'?hint(s,true):'Ответ совпадает с текущей моделью.') : (typeof hint==='function'?hint(s,false):hint);
      });
      checks.push({clear(reset) { msg.textContent=''; if (reset) { if (options) input.selectedIndex=0; else input.value=''; } }});
    }
    function finish(resetExtra) {
      const save = btn(actions,'Записать наблюдение',()=>{
        const entry = el('li',record);
        el('strong',entry,metrics.map(([name,value])=>name+' — '+value).join(' · '));
        const settings = conditions.map(read=>read()).filter(([name])=>!metrics.some(([metric])=>metric===name));
        if (settings.length) el('p',entry,settings.map(([name,value])=>name+' — '+value).join(' · '));
        el('p',entry,byId('result').textContent);
        if (prediction?.value.trim()) el('p',entry,'Мой прогноз — '+prediction.value.trim());
        summary.textContent='Журнал наблюдений ('+record.children.length+')'; book.open=true;
      });
      save.title='Сохранить текущие показатели в журнале';
      btn(actions,'Сброс',()=>{
        stop(); Object.assign(s,clone(initial)); checks.forEach(check=>check.clear(true));
        record.replaceChildren(); noteInput.value=''; summary.textContent='Журнал наблюдений'; book.open=false;
        if (prediction) prediction.value='';
        if (resetExtra) resetExtra(s);
        render();
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
      render();
    }
    return { s, g, canvas, inputs, render, stop, range, choice, action, playback, rotate, question, finish };
  }
  window.LabScenes = {};
  window.LabStudio = { C, fmt, rad, clamp, el, btn, bench, axes, seedRandom };
})();
