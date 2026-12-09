/* 2차시 「안개 낀 산」 — 1280×820 무대 하나에서 단계(①~⑤)별로 진행한다.
 * 단계마다 여러 박자(beat)가 있고, 박자마다 그림 위 말풍선이 할 일을 두 줄 안에서 알려 준다.
 * 손잡이를 끌거나 버튼을 누르면 조건이 맞을 때 '다음 →'이 나타난다.
 * 계산은 gd-math.js, 데이터는 data/air-log.json, 무대 아래 미션·수식·시트는 assets/common.js. */
import { store, fmt, FrameStrip, FormulaPanel, SheetPanel, Tabs, sessionNav, onThemeChange } from '../../assets/common.js';
import { Review } from '../../assets/steps.js';
import { loadData } from '../../assets/data.js';
import * as G from './gd-math.js';

let data;
try { data = await loadData('../../data/air-log.json'); }
catch (e) {
  document.getElementById('bootWhy').textContent = `데이터(data/air-log.json)를 읽지 못했습니다: ${e.message}. 저장소 전체를 같은 구조로 올렸는지 확인하세요.`;
  throw e;
}
const $ = id => document.getElementById(id);
const W = 1280, H0 = 820;     // 무대 크기. 말풍선이 아래로 넘치지 않도록 720보다 높게 둔다
let H = H0;                   // 단계마다 무대 높이가 다를 수 있다(③은 아래에 손실 곡면을 더해 길다)
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

/* ================= 숫자 표시 ================= */
const f = (v, d = 2) => fmt(v, d).replace('-', '−');
const f2 = v => f(v, 2), f1 = v => f(v, 1);
const sg = (v, d = 2) => (v > 0.5 * 10 ** -d ? '+' : '') + f(v, d);
const pct = r => (Number.isFinite(r) ? f(Math.round(r * 1000) / 10, 1) + '%' : '–');
/** 감소율 표시: 출발보다 10배 넘게 높아지면 '발산' */
const pctR = r => (!Number.isFinite(r) || r < -9.99 ? '발산' : pct(r));
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = s => parseFloat(String(s).trim().replace(',', '.').replace('−', '-'));
const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/* ================= 요소 만들기 ================= */
function h(name, attrs = {}, ...kids) {
  const e = document.createElement(name);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;   // 이 파일이 직접 쓴 문장만 넣는다
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach(c => c != null && e.append(c instanceof Node ? c : String(c)));
  return e;
}
const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', ...attrs, onclick }, label);
const NS = 'http://www.w3.org/2000/svg';
function setA(e, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if ((k === 'fill' || k === 'stroke') && String(v).startsWith('var(')) e.style.setProperty(k, v);
    else e.setAttribute(k, typeof v === 'number' ? +v.toFixed(2) : v);
  }
  return e;
}
const svg = (name, attrs = {}, parent) => { const e = setA(document.createElementNS(NS, name), attrs); parent?.append(e); return e; };
function text(parent, x, y, s, attrs = {}) { const t = svg('text', { x, y, 'font-size': 16, ...attrs }, parent); t.textContent = s; return t; }
/** 테두리 있는 이름표. set(글)로 바꾸고 at(x, y)로 옮긴다(가운데 기준) */
function tag(parent, { cls = '', size = 16 } = {}) {
  const g = svg('g', { class: `tag ${cls}` }, parent);
  const r = svg('rect', { rx: 8, 'stroke-width': 1.5 }, g);
  const t = text(g, 0, 0, '', { 'font-size': size, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: cls ? `t-${cls}` : '' });
  return {
    g,
    set(s) { t.textContent = s; const w = s.length ? t.getComputedTextLength() + 18 : 0; setA(r, { x: -w / 2, y: -size * 0.8, width: w, height: size * 1.6 }); return this; },
    at(x, y) { g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); return this; },
    show(on) { g.style.display = on ? '' : 'none'; return this; },
  };
}
let clipN = 0;
function clipGroup(parent, x, y, w, hh) {
  const id = `clip${++clipN}`;
  svg('rect', { x, y, width: w, height: hh }, svg('clipPath', { id }, parent));
  return svg('g', { 'clip-path': `url(#${id})` }, parent);
}
function arrowHead(parent, cls) { return svg('path', { d: 'M0 -8 L14 0 L0 8 Z', fill: cls }, parent); }
/** 화살표 (x1,y1)→(x2,y2). 머리는 끝에 */
function setArrow(line, head, x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1), vis = d > 6 ? 1 : 0, ux = (x2 - x1) / (d || 1), uy = (y2 - y1) / (d || 1);
  setA(line, { x1, y1, x2: x2 - ux * 10, y2: y2 - uy * 10, opacity: vis });
  head.setAttribute('transform', `translate(${(x2 - ux * 13).toFixed(1)} ${(y2 - uy * 13).toFixed(1)}) rotate(${(Math.atan2(uy, ux) * 180 / Math.PI).toFixed(1)})`);
  head.setAttribute('opacity', vis);
}
function makeArrow(parent, color, width = 4) {
  const g = svg('g', {}, parent);
  const l = svg('line', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' }, g);
  const hd = arrowHead(g, color);
  return { g, set: (x1, y1, x2, y2) => setArrow(l, hd, x1, y1, x2, y2), show(on) { g.style.display = on ? '' : 'none'; } };
}

/* ================= 애니메이션 ================= */
let gen = 0;            // 단계를 옮기면 진행 중인 애니메이션을 멈춘다
let busy = false;       // 걷는 동안 버튼을 막는다
function tween(ms, frame) {
  const my = gen;
  return new Promise(res => {
    if (REDUCED || ms <= 0) { frame(1); res(true); return; }
    const t0 = performance.now();
    const f0 = now => {
      if (my !== gen) { res(false); return; }
      const k = Math.min(1, (now - t0) / ms);
      frame(k);
      if (k < 1) requestAnimationFrame(f0); else res(true);
    };
    requestAnimationFrame(f0);
  });
}
const wait = ms => tween(ms, () => {});
const countUp = (el, r, ms = 900) => tween(ms, k => { el.textContent = pct(r * ease(k)); });

const toastEl = $('toast'), toastQ = [];
let toastBusy = false;
function toast(msg) {
  toastQ.push(msg);
  if (toastBusy) return;
  const next = () => {
    const m = toastQ.shift();
    if (!m) { toastBusy = false; return; }
    toastBusy = true; toastEl.textContent = m; toastEl.classList.add('show');
    setTimeout(() => { toastEl.classList.remove('show'); setTimeout(next, 300); }, 2200);
  };
  next();
}

/* ================= 무대: 창 크기에 맞춰 1280×820을 통째로 확대·축소 ================= */
const vp = $('viewport'), frameEl = $('frame'), stg = $('stage'), scene = $('scene'), guide = $('guide'), ov = $('ov');
let k = 1;
function fit() {
  document.documentElement.style.setProperty('--hh', `${$('top').offsetHeight}px`);
  const cs = getComputedStyle(vp);
  const w = vp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const vh = H > H0 ? Math.max(260, innerHeight - $('top').offsetHeight) : vp.clientHeight;   // 긴 무대는 높이가 auto라 창 높이로 잰다
  const hh = vh - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const portrait = matchMedia('(max-width: 600px) and (orientation: portrait)').matches;   // 세로 휴대폰: 폭에만 맞춘다
  // 긴 무대도 위 820px 부분이 다른 단계와 같은 크기로 보이게 맞추고, 나머지는 아래로 스크롤해서 본다
  k = Math.max(0.2, portrait ? w / W : Math.min(w / W, hh / H0));
  vp.classList.toggle('tall', H > H0);
  stg.style.transform = `scale(${k})`;
  frameEl.style.width = `${W * k}px`;
  frameEl.style.height = `${H * k}px`;
}
const toStage = e => { const r = stg.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
const elPos = el => { const r = el.getBoundingClientRect(), s = stg.getBoundingClientRect(); return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k]; };
const place = (el, x, y, w) => { el.style.left = `${x}px`; el.style.top = `${y}px`; if (w) el.style.width = `${w}px`; return el; };

/* ================= 무대 위 HTML 부품 ================= */
function chips(st) {
  ov.append(h('div', { class: 'chips' }, h('span', { class: 'chip' }, h('b', {}, st.mark), st.title)));
}
function meters(names, x, y, w, { row = false } = {}) {
  const box = place(h('div', { class: `meters${row ? ' row' : ''}` }), x, y, w);
  const vals = names.map(n => { const v = h('strong', {}, '–'); box.append(h('div', { class: 'meter' }, h('span', {}, n), v)); return v; });
  ov.append(box);
  return vals;
}
function fbtn(label, onclick, x, y, w, attrs = {}) {
  const b = btn(label, onclick, { ...attrs, class: `fbtn ${attrs.class || ''}` });
  place(b, x, y, w); ov.append(b);
  return b;
}
/** 고르기 띠: 레벨·산·보폭 */
function seg(x, y, groups, isOn, onPick) {
  const box = place(h('div', { class: 'seg', role: 'group' }), x, y);
  const all = [];
  groups.forEach(gp => {
    if (gp.label) box.append(h('span', {}, gp.label));
    gp.items.forEach(it => {
      const b = btn(it.t, () => { if (!busy) onPick(it.v); }, { 'aria-pressed': String(isOn(it.v)), 'aria-label': it.aria || null });
      b._v = it.v; all.push(b); box.append(b);
    });
  });
  ov.append(box);
  return { box, refresh() { all.forEach(b => b.setAttribute('aria-pressed', String(isOn(b._v)))); } };
}
/** 손잡이 잡기: 글자 선택·브라우저 기본 끌어다 놓기를 막는다(막지 않으면 대각선으로 끌 때 pointercancel로 끊김) */
function grab(el) {
  el.addEventListener('pointerdown', e => {
    if (busy) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId); el.classList.add('drag');
  });
  el.addEventListener('dragstart', e => e.preventDefault());
  const end = () => el.classList.remove('drag');
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
/** 끌 수 있는 1차원 손잡이(키보드 화살표도 됨). drag([무대x, 무대y]) → 값 또는 null */
function handle({ label, aria, min, max, value, step = 0.1, big = 1, fmtv = String, onChange, drag, cls = '' }) {
  const el = h('div', { class: `handle ${cls}`, role: 'slider', tabindex: '0', 'aria-label': aria, 'aria-valuemin': min, 'aria-valuemax': max }, label);
  ov.append(el);
  let v = value;
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d || busy) return;
    e.preventDefault();
    onChange(clamp(round(v + d * (e.shiftKey ? big : step), 3), min, max));
  });
  grab(el);
  el.addEventListener('pointermove', e => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    const r = drag(toStage(e));
    if (r !== null && Number.isFinite(r)) onChange(clamp(r, min, max));
  });
  const api = {
    el,
    at(x, y) { place(el, x, y); return api; },
    set(nv) { v = nv; el.setAttribute('aria-valuenow', String(nv)); el.setAttribute('aria-valuetext', fmtv(nv)); return api; },
    show(on) { el.hidden = !on; return api; },
    pos: () => [parseFloat(el.style.left), parseFloat(el.style.top)],
  };
  return api.set(value);
}
/** 2차원 손잡이: drag([x, y]) → [a, b]. 좌우 화살표는 a, 위아래 화살표는 b */
function handle2({ label, aria, value, step = 0.1, big = 1, fmtv, onChange, drag, cls = '' }) {
  const el = h('div', { class: `handle ${cls}`, role: 'slider', tabindex: '0', 'aria-label': aria }, label);
  ov.append(el);
  let v = value.slice();
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d || busy) return;
    e.preventDefault();
    const s = e.shiftKey ? big : step;
    onChange([round(v[0] + d[0] * s, 3), round(v[1] + d[1] * s, 3)]);
  });
  grab(el);
  el.addEventListener('pointermove', e => { if (!el.hasPointerCapture(e.pointerId)) return; const r = drag(toStage(e)); if (r) onChange(r); });
  const api = {
    el,
    at(x, y) { place(el, x, y); return api; },
    set(nv) { v = nv.slice(); el.setAttribute('aria-valuetext', fmtv(v)); return api; },
    show(on) { el.hidden = !on; return api; },
    pos: () => [parseFloat(el.style.left), parseFloat(el.style.top)],
  };
  return api.set(value);
}
/** 결과 상자: 감소율이 숫자로 올라간다 */
function resultBox(x, y, w) {
  const big = h('span', { class: 'big' }, '');
  const lab = h('span', {}, '');
  const row = h('div', { class: 'row' });
  const box = place(h('div', { class: 'result', 'aria-live': 'polite' }, h('span', { class: 'k' }, '안개가 걷혔습니다 · 손실 감소율'), big, lab, row), x, y, w);
  box.hidden = true; ov.append(box);
  return {
    box, row,
    async show(r, extra = '') {
      const g = G.reductionLabel(r);
      box.hidden = false; big.className = `big tier${g.tier}`; lab.textContent = g.label + extra;
      await countUp(big, r);
    },
  };
}

/* ================= 식으로 미분해 보기 (①·② 무대 위 카드) =================
 * 지금 산의 손실 E(a) 또는 L(a, b)를 숫자로 펼쳐 보이고, 교사가 도함수의 계수를 직접 적어 본다.
 * 맞으면 지금 위치를 넣은 값이 계기의 '발밑 기울기'와 같음을 보여 준다. 계수는 소수 둘째 자리로 보인다. */
const DER = {};                                   // 산마다 적은 답을 기억한다(단계를 오가도 남게)
function tex(el, latex) {
  if (window.katex) { try { window.katex.render(latex, el, { throwOnError: false, displayMode: false }); return; } catch { /* 아래로 */ } }
  el.textContent = latex;
}
const r2 = v => Math.round(v * 100) / 100;
/** 다항식 항 목록 [[계수, '문자'], …] → LaTeX. 계수 1·−1은 숫자를 생략한다 */
function polyTex(terms) {
  return terms.map(([c, v], i) => {
    const neg = c < 0, m = Math.abs(c), num2 = v && Math.abs(m - 1) < 1e-9 ? '' : fmt(m, Number.isInteger(m) ? 0 : 2);
    return `${i ? (neg ? ' - ' : ' + ') : neg ? '-' : ''}${num2}${v}`;
  }).join('');
}
/**
 * spec: { key, title, lines: [LaTeX], ask, rows: [{ lead: LaTeX, terms: [[답, 'LaTeX 꼬리'], …] }], live: () => LaTeX, done }
 * 반환: { btn(무대 위 열기 버튼), update() }
 */
function deriveCard(spec, x, y, w, maxH, segBox) {
  const st = DER[spec.key] ??= { vals: {}, open: false };
  const box = place(h('div', { class: 'derive', role: 'region', 'aria-label': spec.title }), x, y, w);
  box.style.maxHeight = `${maxH}px`;
  const close = btn('닫기', () => toggle(false), { class: 'd-close' });
  box.append(h('div', { class: 'd-head' }, h('b', {}, spec.title), close));
  spec.lines.forEach(L => { const d = h('div', { class: 'd-tex' }); tex(d, L); box.append(d); });
  box.append(h('p', { class: 'd-ask' }, spec.ask));
  const cells = [];
  spec.rows.forEach((row, ri) => {
    const line = h('div', { class: 'd-row' });
    const lead = h('span', { class: 'd-lead' }); tex(lead, row.lead); line.append(lead);
    row.terms.forEach(([ans, tail], ti) => {
      const id = `${ri}-${ti}`;
      if (ti) line.append(h('span', { class: 'd-op' }, '+'));
      const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${row.label} ${ti + 1}번째 계수` });
      inp.value = st.vals[id] ?? '';
      const c = { id, inp, ans }; cells.push(c);
      inp.addEventListener('input', () => { st.vals[id] = inp.value; judge(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const nx = cells[cells.indexOf(c) + 1]; nx ? nx.inp.focus() : judge(); } });
      line.append(inp);
      if (tail) { const t = h('span', { class: 'd-tail' }); tex(t, tail); line.append(t); }
    });
    box.append(line);
  });
  const fb = h('p', { class: 'd-fb', 'aria-live': 'polite' });
  const live = h('div', { class: 'd-tex d-live' });
  const note = h('p', { class: 'd-note' }, spec.done);
  box.append(fb, live, note);
  const okOf = c => { const v = num(c.inp.value); return Number.isFinite(v) && Math.abs(v - c.ans) <= 0.021; };
  function judge() {
    cells.forEach(c => { const has = c.inp.value.trim() !== ''; c.inp.classList.toggle('ok', has && okOf(c)); c.inp.classList.toggle('no', has && !okOf(c)); });
    const all = cells.every(okOf), any = cells.some(c => c.inp.value.trim() !== '');
    fb.className = `d-fb${all ? ' ok' : ''}`;
    fb.textContent = all ? '맞습니다! 아래는 지금 위치를 식에 넣은 값입니다.' : any ? '초록이 아닌 칸을 다시 보세요. 계수는 소수 둘째 자리까지 적습니다.' : '';
    live.hidden = !all; note.hidden = !all;
    if (all) api.update();
  }
  const open = btn('식으로 미분해 보기', () => toggle(), { 'aria-pressed': 'false', class: 'd-open' });
  segBox.append(open);
  function toggle(on = !st.open) {
    st.open = on; box.hidden = !on; open.setAttribute('aria-pressed', String(on));
    if (on) cells.find(c => !okOf(c))?.inp.focus({ preventScroll: true });
  }
  ov.append(box);
  const api = {
    btn: open,
    update() { if (!live.hidden) tex(live, spec.live()); },
  };
  toggle(st.open); judge();
  return api;
}

/* ================= 그림 부품 ================= */
const PADL = 52, PADB = 40;
function axisTicks(lo, hi, n = 6) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const st = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, out = [];
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(round(v, 6));
  return { out, d: st < 1 ? 1 : 0 };
}
let fogN = 0;
/** 안개: 사각형 전체를 덮고 hole(x, y, r) 둘레만 걷힌다 */
function makeFog(parent, x, y, w, hh, R) {
  const id = `fog${++fogN}`;
  const defs = svg('defs', {}, parent);
  const gr = svg('radialGradient', { id: `${id}g` }, defs);
  svg('stop', { offset: 0, 'stop-color': '#000' }, gr);
  svg('stop', { offset: 0.55, 'stop-color': '#000' }, gr);
  svg('stop', { offset: 1, 'stop-color': '#fff' }, gr);
  const mask = svg('mask', { id: `${id}m`, maskUnits: 'userSpaceOnUse', x, y, width: w, height: hh }, defs);
  svg('rect', { x, y, width: w, height: hh, fill: '#fff' }, mask);
  const hole = svg('circle', { r: R, fill: `url(#${id}g)` }, mask);
  const rect = svg('rect', { x, y, width: w, height: hh, fill: 'var(--panel)', mask: `url(#${id}m)`, opacity: 1 }, parent);
  let on = true;
  return {
    hole(cx, cy) { setA(hole, { cx, cy }); },
    /** 발밑 구멍 크기 (0 = 닫힘, 1 = 보통). 걷는 동안 닫아 지나가는 길의 지형을 숨긴다 */
    size(kk) { hole.setAttribute('r', (R * kk).toFixed(1)); },
    get on() { return on; },
    async set(v, animate = false) {
      on = v;
      const from = +rect.getAttribute('opacity'), to = v ? 1 : 0;
      if (!animate) { rect.setAttribute('opacity', to); return; }
      await tween(1300, t => rect.setAttribute('opacity', (from + (to - from) * ease(t)).toFixed(3)));
    },
  };
}
/** 등산객: 주홍 원 + 바닥 고리 */
function makeHiker(parent) {
  const g = svg('g', {}, parent);
  svg('circle', { r: 20, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, opacity: 0.45 }, g);
  svg('circle', { r: 11, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 3 }, g);
  const out = text(g, 0, 36, '', { 'font-size': 15, 'text-anchor': 'middle', class: 't-b halo' });
  return { g, at(x, y, note = '') { g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); out.textContent = note; } };
}

/* ---------- 2변수 지도: a축 가로, b축 세로, 같은 눈금 ---------- */
const surfCache = new WeakMap();
const RAMP_L = [[214, 238, 231], [168, 214, 200], [238, 226, 190], [222, 178, 132], [168, 112, 76]];
const RAMP_D = [[22, 64, 56], [30, 92, 78], [92, 82, 54], [122, 84, 54], [96, 56, 36]];
const ramp = (t, R) => { const p = clamp(t, 0, 0.9999) * (R.length - 1), i = Math.floor(p), w = p - i; return R[i].map((v, j) => v + (R[i + 1][j] - v) * w); };
function surfaceURL(M, V) {
  const key = [V.pw, V.ph, V.u, V.a0, V.b1, isDark()].join('|');
  const hit = surfCache.get(M);
  if (hit && hit.key === key) return hit.url;
  const step = 2, gw = Math.ceil(V.pw / step), gh = Math.ceil(V.ph / step);
  const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(gw, gh);
  const corners = [M.L(V.a0, V.b0), M.L(V.a1, V.b0), M.L(V.a0, V.b1), M.L(V.a1, V.b1), M.L(M.start.a, M.start.b)];
  const span = Math.max(...corners) - M.Lmin, s = span / 400;
  const tOf = v => Math.log(1 + (v - M.Lmin) / s) / Math.log(1 + span / s);
  const R = isDark() ? RAMP_D : RAMP_L, band = new Int16Array(gw * gh), tv = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const t = tOf(M.L(V.a0 + (i + 0.5) * step * V.u, V.b1 - (j + 0.5) * step * V.u));
    tv[j * gw + i] = t; band[j * gw + i] = Math.floor(t * 16);
  }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const q = j * gw + i, c = ramp(tv[q], R);
    const edge = (i + 1 < gw && band[q + 1] !== band[q]) || (j + 1 < gh && band[q + gw] !== band[q]);
    const m = edge ? (isDark() ? 1.45 : 0.7) : 1;
    img.data.set([Math.min(255, c[0] * m), Math.min(255, c[1] * m), Math.min(255, c[2] * m), 255], q * 4);
  }
  ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL();
  surfCache.set(M, { key, url });
  return url;
}
function makeMap(parent, M, { x, y, w, h: hh, fogR = 74, blind = false }) {
  const px = x + PADL, py = y, pw = w - PADL, ph = hh - PADB;
  const s = M.start, b = M.best, ca = (s.a + b.a) / 2, cb = (s.b + b.b) / 2;
  const half = Math.max(Math.abs(s.a - b.a), Math.abs(s.b - b.b)) * 0.85 + 3;
  const u = Math.max((2 * half) / pw, (2 * half) / ph);
  const V = { pw, ph, u, a0: ca - (u * pw) / 2, b1: cb + (u * ph) / 2 };
  V.a1 = V.a0 + u * pw; V.b0 = V.b1 - u * ph;
  const X = a => px + (a - V.a0) / u, Y = bb => py + (V.b1 - bb) / u;
  const A = qx => V.a0 + (qx - px) * u, B = qy => V.b1 - (qy - py) * u;
  const g = svg('g', {}, parent);
  const cg = clipGroup(g, px, py, pw, ph);
  // blind: 걷는 동안에는 발밑 구멍 안에도 등고선을 보여 주지 않는다(안개가 걷힐 때 reveal)
  if (blind) svg('rect', { x: px, y: py, width: pw, height: ph, fill: 'var(--bg)' }, cg);
  const img = svg('image', { x: px, y: py, width: pw, height: ph, preserveAspectRatio: 'none', href: surfaceURL(M, V), opacity: blind ? 0 : 1 }, cg);
  const minG = svg('g', { opacity: 0 }, cg);
  const mx = X(b.a), my = Y(b.b);
  svg('path', { d: `M${mx - 10} ${my - 10} L${mx + 10} ${my + 10} M${mx + 10} ${my - 10} L${mx - 10} ${my + 10}`, stroke: 'var(--ink)', 'stroke-width': 4, 'stroke-linecap': 'round' }, minG);
  const minTag = tag(minG, { size: 15 }).set('바닥 · 최소제곱법 해');
  minTag.at(clamp(mx, px + 90, px + pw - 90), my + (my > py + ph - 40 ? -26 : 26));
  const fog = makeFog(cg, px, py, pw, ph, fogR);
  const extraG = svg('g', {}, cg);
  const trailLine = svg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linejoin': 'round' }, cg);
  const trailDots = svg('g', {}, cg);
  const arrowsG = svg('g', {}, cg);
  const hiker = makeHiker(cg);
  const arriveTag = tag(g, { cls: 'area', size: 18 }).show(false);
  // 축과 눈금
  svg('rect', { x: px, y: py, width: pw, height: ph, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  const ta = axisTicks(V.a0, V.a1, 7), tb = axisTicks(V.b0, V.b1, 7);
  ta.out.forEach(v => text(g, X(v), py + ph + 22, f(v, ta.d), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }));
  tb.out.forEach(v => text(g, px - 8, Y(v) + 5, f(v, tb.d), { 'text-anchor': 'end', class: 't-muted', 'font-size': 15 }));
  text(g, px + pw, py + ph + 38, '기울기 a →', { 'text-anchor': 'end', class: 't-b', 'font-size': 16 });
  text(g, px - 46, py + 14, 'b', { class: 't-b', 'font-size': 17 });
  text(g, px - 46, py + 32, '절편', { class: 't-muted', 'font-size': 13 });
  const inside = (qx, qy) => qx >= px && qx <= px + pw && qy >= py && qy <= py + ph;
  const pxOf = (a, bb) => {
    let qx = X(a), qy = Y(bb);
    const ok = Number.isFinite(qx) && Number.isFinite(qy) && inside(qx, qy);
    if (!ok) { qx = clamp(Number.isFinite(qx) ? qx : px + pw, px + 14, px + pw - 14); qy = clamp(Number.isFinite(qy) ? qy : py, py + 14, py + ph - 14); }
    return [qx, qy, ok];
  };
  let cur = [s.a, s.b];
  const arrows = [];
  return {
    M, V, X, Y, A, B, px, py, pw, ph, fog, pxOf,
    get cur() { return cur; },
    setHiker(a, bb) {
      cur = [a, bb];
      const [qx, qy, ok] = pxOf(a, bb);
      hiker.at(qx, qy, ok ? '' : '지도 밖');
      fog.hole(qx, qy);
      arrows.forEach(ar => ar.place());
    },
    setTrail(path, { numbered = true, max = 400 } = {}) {
      const pts = path.slice(0, max).map(p => pxOf(p[0], p[1]));
      trailLine.setAttribute('points', pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
      trailDots.replaceChildren();
      pts.forEach((p, i) => {
        if (i === pts.length - 1) return;
        svg('circle', { cx: p[0], cy: p[1], r: 5, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 1.5 }, trailDots);
        if (numbered && i < 12) text(trailDots, p[0], p[1] - 10, i ? String(i) : '출발', { 'text-anchor': 'middle', 'font-size': 14, class: 't-b halo' });
      });
    },
    /** 등산객에 붙는 화살표. dir() → [da, db] (a, b 좌표의 방향), len 픽셀 */
    arrow({ color = 'var(--blue)', len = 80, label = '', dir }) {
      const ar = makeArrow(arrowsG, color, 4);
      const lt = tag(arrowsG, { size: 15, cls: color.includes('blue') ? 'blue' : color.includes('accent') ? 'accent' : '' });
      const api = {
        dir, len, label, ...ar,
        place() {
          const d = api.dir && api.dir();
          const n = d ? Math.hypot(d[0], d[1]) : 0;
          if (!n || ar.g.style.display === 'none') { ar.g.style.opacity = n ? 1 : 0; lt.show(false); return; }
          ar.g.style.opacity = 1;
          const [qx, qy] = pxOf(cur[0], cur[1]), ux = d[0] / n, uy = -d[1] / n;
          ar.set(qx + ux * 16, qy + uy * 16, qx + ux * api.len, qy + uy * api.len);
          lt.show(!!api.label).set(api.label).at(qx + ux * (api.len + 34), qy + uy * (api.len + 22));
        },
        show(on) { ar.g.style.display = on ? '' : 'none'; lt.show(on && !!api.label); if (on) api.place(); },
      };
      arrows.push(api);
      return api;
    },
    showMin(on, animate = false) {
      if (!animate) { minG.setAttribute('opacity', on ? 1 : 0); return Promise.resolve(); }
      return tween(600, t => { minG.setAttribute('opacity', t); minG.setAttribute('transform', `translate(${mx} ${my}) scale(${1.6 - 0.6 * ease(t)}) translate(${-mx} ${-my})`); });
    },
    setExtra(paths) {
      extraG.replaceChildren();
      paths.forEach(p => {
        const pts = p.map(q => pxOf(q[0], q[1]));
        svg('polyline', { points: pts.map(q => q.slice(0, 2).join(',')).join(' '), fill: 'none', stroke: 'var(--blue)', 'stroke-width': 2, 'stroke-dasharray': '6 5' }, extraG);
      });
    },
    arrive(msg) { const [qx, qy] = pxOf(cur[0], cur[1]); arriveTag.show(true).set(msg); return tween(500, t => arriveTag.at(clamp(qx, px + 140, px + pw - 140), qy - 30 - 24 * ease(t))); },
    repaint() { img.setAttribute('href', surfaceURL(M, V)); },
    /** 가려 둔 등고선 지형을 드러낸다 */
    reveal(animate = false) {
      if (!animate) { img.setAttribute('opacity', 1); return Promise.resolve(); }
      return tween(1300, t => img.setAttribute('opacity', ease(t).toFixed(3)));
    },
    shake() { hiker.g.firstChild.classList.remove('shake'); void hiker.g.getBBox(); hiker.g.firstChild.classList.add('shake'); },
  };
}

/* ---------- 손실 곡면 3D: 철사 그물 그릇. 끌어서 돌리기·기울이기 ---------- */
/* showMin: 바닥 × 표시(③처럼 바닥 찾기가 아닌 활동에서는 끈다).
 * fixedTop: 곡면을 그리는 높이 상한을 고정한다(없으면 발자국에 맞춰 정함). 고정하면 화살표를 돌려도 곡면이 그대로다.
 * axisScale: a축과 b축을 각자 범위에 맞춰 늘린다(길쭉한 골짜기도 그릇처럼 보이게. reference plus.html C3와 같은 방식).
 * set(path, { arrows: [{ from: [a, b], d: [da, db], color }], numbered }): 발자국과, 곡면을 따라 그리는 방향 화살표 */
function makeBowl(parent, M, V, { x, y, w, h: hh }, { showMin = true, fixedTop = null, axisScale = false, radius = 0.36, height = 0.5, yaw0 = -0.6, tilt0 = 0.5 } = {}) {
  const g = svg('g', {}, parent);
  svg('rect', { x, y, width: w, height: hh, fill: 'var(--bg)', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  const ca = (V.a0 + V.a1) / 2, cb = (V.b0 + V.b1) / 2, H = Math.max(V.a1 - V.a0, V.b1 - V.b0) / 2;
  const Ha = axisScale ? (V.a1 - V.a0) / 2 : H, Hb = axisScale ? (V.b1 - V.b0) / 2 : H;
  const cx = x + w / 2, cy = y + hh * 0.6, RR = Math.min(w, hh) * radius, HZ = hh * height;
  let yaw = yaw0, tilt = tilt0;                        // 돌리기(라디안), 기울이기(0.15 옆에서 ~ 1.45 위에서)
  let path = [], arrows = [], numbered = true, TOP = fixedTop ?? 1;
  const z = l => (Math.min(l, TOP) - M.Lmin) / (TOP - M.Lmin);
  const proj = (a, b, l) => {
    const u = (a - ca) / Ha, v = (b - cb) / Hb, c = Math.cos(yaw), sn = Math.sin(yaw);
    const xr = u * c - v * sn, yr = u * sn + v * c;
    return [cx + xr * RR, cy - yr * RR * Math.sin(tilt) - z(l) * HZ * Math.cos(tilt)];
  };
  const P = (a, b, l) => proj(a, b, l).map(v => v.toFixed(1)).join(' ');
  const floor = svg('path', { fill: 'var(--panel)', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  const axes = svg('g', {}, g);
  const wire = svg('g', {}, g);
  const drops = svg('g', {}, g);
  const trail = svg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, g);
  const dots = svg('g', {}, g);
  const arrG = svg('g', {}, g);
  const minG = svg('g', {}, g);
  text(g, x + 16, y + 30, '손실 곡면 L(a, b)', { class: 't-b', 'font-size': 19 });
  text(g, x + 16, y + 54, '그림을 끌거나 ↻ · ⤢ 손잡이로 돌려 보세요', { class: 't-muted', 'font-size': 14 });
  function drawAll() {
    const f = [[V.a0, V.b0], [V.a1, V.b0], [V.a1, V.b1], [V.a0, V.b1]].map(([a, b]) => P(a, b, M.Lmin));
    floor.setAttribute('d', `M${f.join(' L')} Z`);
    axes.replaceChildren();
    const [ax, ay] = proj(V.a1, V.b0, M.Lmin), [bx, by] = proj(V.a0, V.b1, M.Lmin);
    text(axes, ax + 10, ay + 6, 'a', { class: 't-b', 'font-size': 17 });
    text(axes, bx - 20, by + 6, 'b', { class: 't-b', 'font-size': 17 });
    // 철사 그물은 보는 방향이나 높이 상한이 바뀔 때만 다시 그린다
    const wkey = `${yaw}|${tilt}|${TOP}`;
    if (wire._key !== wkey) {
      wire._key = wkey;
      wire.replaceChildren();
      const N = 16, K = 48;
      const line = pts => {
        let d = '', pen = false;
        pts.forEach(([a, b]) => { const l = M.L(a, b); if (l > TOP) { pen = false; return; } d += `${pen ? 'L' : 'M'}${P(a, b, l)}`; pen = true; });
        if (d) svg('path', { d, fill: 'none', stroke: 'var(--blue)', 'stroke-width': 1.4, opacity: 0.6 }, wire);
      };
      for (let i = 0; i <= N; i++) {
        const a = V.a0 + ((V.a1 - V.a0) * i) / N, b = V.b0 + ((V.b1 - V.b0) * i) / N;
        line(Array.from({ length: K + 1 }, (_, j) => [a, V.b0 + ((V.b1 - V.b0) * j) / K]));
        line(Array.from({ length: K + 1 }, (_, j) => [V.a0 + ((V.a1 - V.a0) * j) / K, b]));
      }
    }
    drops.replaceChildren(); dots.replaceChildren();
    const pts = path.map(([a, b]) => proj(a, b, M.L(a, b)));
    trail.setAttribute('points', pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
    path.forEach(([a, b], i) => {
      const [px2, py2] = pts[i], [fx, fy] = proj(a, b, M.Lmin), last = i === path.length - 1;
      svg('line', { x1: px2, y1: py2, x2: fx, y2: fy, stroke: 'var(--muted)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, drops);
      svg('circle', { cx: px2, cy: py2, r: last ? 10 : 5.5, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 2 }, dots);
      if (numbered && !last && i < 12) text(dots, px2, py2 - 11, i ? String(i) : '출발', { 'text-anchor': 'middle', 'font-size': 14, class: 't-b halo' });
    });
    // 방향 화살표: 곡면 위를 따라 그려서 오르막인지 내리막인지 보이게 한다
    arrG.replaceChildren();
    arrows.forEach(({ from: [a0, b0], d: [da, db], color }) => {
      const pts2 = Array.from({ length: 17 }, (_, j) => { const a = a0 + (da * j) / 16, b = b0 + (db * j) / 16; return proj(a, b, M.L(a, b)); });
      const [ex, ey] = pts2[16], [qx, qy] = pts2[13], t = Math.atan2(ey - qy, ex - qx);
      svg('polyline', { points: pts2.slice(0, 15).map(p => p.map(v => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, arrG);
      svg('path', { d: 'M-2 -8 L14 0 L-2 8 Z', fill: color, transform: `translate(${(ex - 12 * Math.cos(t)).toFixed(1)} ${(ey - 12 * Math.sin(t)).toFixed(1)}) rotate(${((t * 180) / Math.PI).toFixed(1)})` }, arrG);
    });
    minG.replaceChildren();
    if (showMin) {
      const [mx, my] = proj(M.best.a, M.best.b, M.Lmin);
      svg('path', { d: `M${mx - 9} ${my - 9} L${mx + 9} ${my + 9} M${mx + 9} ${my - 9} L${mx - 9} ${my + 9}`, stroke: 'var(--ink)', 'stroke-width': 4, 'stroke-linecap': 'round' }, minG);
      text(minG, mx, my + 28, '바닥', { 'text-anchor': 'middle', 'font-size': 15, class: 't-b halo' });
    }
    rot.at(x + 40 + ((yaw + Math.PI) / (2 * Math.PI)) * (w - 80), y + hh - 28).set(round(yaw, 2));
    til.at(x + w - 30, y + 90 + ((1.45 - tilt) / 1.3) * (hh - 180)).set(round(tilt, 2));
  }
  // 손잡이 길(눈금 막대)
  const track = svg('g', {}, g);
  svg('line', { x1: x + 40, x2: x + w - 40, y1: y + hh - 28, y2: y + hh - 28, stroke: 'var(--line)', 'stroke-width': 6, 'stroke-linecap': 'round' }, track);
  svg('line', { x1: x + w - 30, x2: x + w - 30, y1: y + 90, y2: y + hh - 90, stroke: 'var(--line)', 'stroke-width': 6, 'stroke-linecap': 'round' }, track);
  const rot = handle({ label: '↻', aria: '손실 곡면 돌리기 (좌우 화살표)', min: -Math.PI, max: Math.PI, value: yaw, step: 0.1, big: 0.5,
    fmtv: v => `${Math.round((v * 180) / Math.PI)}도`, onChange: v => { yaw = v; drawAll(); api.onTurn(); },
    drag: ([qx]) => -Math.PI + ((qx - x - 40) / (w - 80)) * 2 * Math.PI });
  const til = handle({ label: '⤢', aria: '손실 곡면 기울이기 (위아래 화살표: 위에서 보기 ↔ 옆에서 보기)', min: 0.15, max: 1.45, value: tilt, step: 0.05, big: 0.3,
    fmtv: v => (v > 1.2 ? '위에서 내려다보기' : v < 0.4 ? '옆에서 보기' : '비스듬히 보기'), onChange: v => { tilt = v; drawAll(); api.onTurn(); },
    drag: ([, qy]) => 1.45 - ((qy - y - 90) / (hh - 180)) * 1.3 });
  // 그림을 직접 끌기: 좌우 → 돌리기, 위아래 → 기울이기
  const hit = svg('rect', { x, y: y + 64, width: w - 60, height: hh - 110, fill: 'transparent', style: 'cursor: grab; touch-action: none' }, g);
  let last = null;
  hit.addEventListener('pointerdown', e => { if (busy) return; e.preventDefault(); hit.setPointerCapture(e.pointerId); last = toStage(e); });
  hit.addEventListener('pointercancel', () => { last = null; });
  hit.addEventListener('pointermove', e => {
    if (!last || !hit.hasPointerCapture(e.pointerId)) return;
    const q = toStage(e);
    yaw = clamp(yaw + (q[0] - last[0]) * 0.01, -Math.PI, Math.PI);
    tilt = clamp(tilt + (q[1] - last[1]) * 0.006, 0.15, 1.45);
    last = q; drawAll(); api.onTurn();
  });
  hit.addEventListener('pointerup', () => { last = null; });
  const api = {
    g, onTurn() {}, turned: 0,
    set(p, { arrows: ar = [], numbered: nb = true } = {}) {
      path = p.slice(); arrows = ar; numbered = nb;
      // 높이 상한은 발자국만 보고 정한다(방향 화살표는 넣지 않는다 → 화살표를 돌려도 곡면 크기가 그대로)
      TOP = fixedTop ?? Math.max(M.L(M.start.a, M.start.b), ...path.map(([a, b]) => M.L(a, b))) * 1.15 - M.Lmin * 0.15;
      drawAll(); return api;
    },
    /** 방향 (da, db)를 화면에서 반지름의 k배 길이가 되도록 늘인 (a, b) 변화량 */
    span(da, db, k) { const n = Math.hypot(da / Ha, db / Hb) || 1; return [(da / n) * k, (db / n) * k]; },
    show(on) { g.style.display = on ? '' : 'none'; rot.show(on); til.show(on); return api; },
    view: () => [yaw, tilt],
  };
  return api.show(false);
}

/* ---------- 1변수 곡선: 안개 속 발밑만 ---------- */
function makeCurve(parent, M, { x, y, w, h: hh, fogR = 80 }) {
  const px = x + PADL, py = y, pw = w - PADL, ph = hh - PADB;
  const [lo, hi] = M.view;
  const N = 240, as = [...Array(N + 1)].map((_, i) => lo + ((hi - lo) * i) / N), es = as.map(M.E);
  const eMin = Math.min(...es), eMax = Math.max(Math.max(...es.filter((_, i) => i % 6 === 0)), M.E(M.start)) ;
  const top = eMin + (eMax - eMin) * 1.08;
  const X = a => px + ((a - lo) / (hi - lo)) * pw, Y = e => py + ph - 14 - ((e - eMin) / (top - eMin)) * (ph - 30);
  const A = qx => lo + ((qx - px) / pw) * (hi - lo);
  const sx = pw / (hi - lo), sy = (ph - 30) / (top - eMin);
  const g = svg('g', {}, parent);
  const cg = clipGroup(g, px, py, pw, ph);
  svg('path', { d: as.map((a, i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(es[i]).toFixed(1)}`).join(' '), fill: 'none', stroke: 'var(--muted)', 'stroke-width': 4, 'stroke-linecap': 'round' }, cg);
  const minG = svg('g', { opacity: 0 }, cg);
  svg('line', { x1: X(M.best), x2: X(M.best), y1: Y(M.bestLoss), y2: py + ph, stroke: 'var(--ok)', 'stroke-width': 2, 'stroke-dasharray': '4 5' }, minG);
  text(minG, X(M.best) + 8, py + ph - 10, '가장 낮은 곳', { class: 't-area t-b', 'font-size': 15 });
  const fog = makeFog(cg, px, py, pw, ph, fogR);
  const ground = svg('g', {}, g);
  svg('line', { x1: px, x2: px + pw, y1: py + ph, y2: py + ph, stroke: 'var(--ink)', 'stroke-width': 2 }, ground);
  const ta = axisTicks(lo, hi, 10);
  ta.out.forEach(v => { svg('line', { x1: X(v), x2: X(v), y1: py + ph, y2: py + ph + 6, stroke: 'var(--muted)' }, ground); text(ground, X(v), py + ph + 24, f(v, ta.d), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }); });
  text(g, px + pw, py + ph + 40, '위치 a →', { 'text-anchor': 'end', class: 't-b' });
  text(g, px - 46, py + 14, '높이', { class: 't-b' });
  text(g, px - 46, py + 32, 'E(a)', { class: 't-muted', 'font-size': 14 });
  const trailG = svg('g', {}, cg);
  const preview = makeArrow(g, 'var(--accent)', 3);
  const prevTag = tag(g, { cls: 'accent', size: 15 });
  const tanG = svg('g', {}, cg);
  const tan = svg('line', { stroke: 'var(--accent)', 'stroke-width': 5, 'stroke-linecap': 'round' }, tanG);
  const tanTag = tag(g, { cls: 'accent', size: 16 });
  const drop = svg('line', { stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, cg);
  const hiker = makeHiker(cg);
  const arriveTag = tag(g, { cls: 'area', size: 18 }).show(false);
  const pos = a => { const ok = a >= lo && a <= hi; const qa = clamp(a, lo, hi); return [X(qa), clamp(Y(M.E(qa)), py + 14, py + ph - 14), ok]; };
  let cur = M.start;
  return {
    M, X, Y, A, lo, hi, px, py, pw, ph, fog,
    groundY: py + ph,
    setHiker(a, { tangent = true } = {}) {
      cur = a;
      const [qx, qy, ok] = pos(a);
      hiker.at(qx, qy, ok ? '' : '범위 밖');
      fog.hole(qx, qy);
      setA(drop, { x1: qx, x2: qx, y1: qy + 12, y2: py + ph }); drop.style.display = '';
      const d = M.dE(a), vx = sx, vy = -d * sy, n = Math.hypot(vx, vy), L = 70;
      setA(tan, { x1: qx - (vx / n) * L, y1: qy - (vy / n) * L, x2: qx + (vx / n) * L, y2: qy + (vy / n) * L });
      tanG.style.display = tangent && ok ? '' : 'none';
      tanTag.show(tangent && ok).set(`발밑 기울기 ${f2(d)}`).at(clamp(qx, px + 90, px + pw - 90), Math.max(py + 18, qy - 52));
    },
    /** 걷는 동안: 두 발자국 사이를 포물선으로 뛰어간다. 지나가는 곳의 높이는 보여 주지 않는다 */
    travel(a0, a1, t) {
      const [x0, y0] = pos(a0), [x1, y1] = pos(a1);
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * Math.min(90, 30 + Math.abs(x1 - x0) * 0.15);
      hiker.at(x, y); fog.hole(x, y);
      tanG.style.display = 'none'; tanTag.show(false); drop.style.display = 'none';
    },
    setPreview(t) {
      const on = t != null && Math.abs(t - cur) > 1e-9;
      preview.show(on); prevTag.show(on);
      if (!on) return;
      const gy = py + ph - 26, x1 = X(clamp(cur, lo, hi)), x2 = X(clamp(t, lo, hi));
      preview.set(x1, gy, x2, gy);
      prevTag.set(`Δa = ${sg(t - cur, 1)}`).at((x1 + x2) / 2, gy - 22);
    },
    setTrail(path, { numbered = false } = {}) {
      trailG.replaceChildren();
      const pts = path.map(a => pos(a));
      if (pts.length > 1) svg('polyline', { points: pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-dasharray': numbered ? '' : '2 6' }, trailG);
      pts.forEach((p, i) => {
        if (i === pts.length - 1) return;
        svg('circle', { cx: p[0], cy: p[1], r: 6, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 1.5 }, trailG);
        if (numbered && i < 14) text(trailG, p[0], p[1] - 12, i ? String(i) : '출발', { 'text-anchor': 'middle', 'font-size': 14, class: 't-b halo' });
      });
    },
    showMin(on) { return tween(on ? 600 : 0, t => minG.setAttribute('opacity', on ? t : 0)); },
    arrive(msg) { const [qx, qy] = pos(cur); arriveTag.show(true).set(msg); return tween(500, t => arriveTag.at(clamp(qx, px + 140, px + pw - 140), qy - 40 - 24 * ease(t))); },
    shake() { hiker.g.firstChild.classList.remove('shake'); void hiker.g.getBBox(); hiker.g.firstChild.classList.add('shake'); },
    repaint() {},
  };
}

/* ---------- 작은 그래프: 상자 + 축 ---------- */
function panel(parent, { x, y, w, h: hh, title }) {
  const g = svg('g', {}, parent);
  svg('rect', { x, y, width: w, height: hh, rx: 12, fill: 'var(--bg)', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  if (title) text(g, x + 14, y + 26, title, { class: 't-b', 'font-size': 16 });
  return g;
}
/** 산점도와 지금 직선 ŷ = ax + b (위치 = 직선) */
function makeScatter(parent, days, box, title = '지금 위치 = 직선 하나') {
  const g = panel(parent, { ...box, title });
  const p = { l: box.x + 46, r: box.x + box.w - 70, t: box.y + 52, b: box.y + box.h - 30 };
  const xmax = Math.ceil(Math.max(...days.map(d => d.wind)) + 0.5), ymax = Math.ceil((Math.max(...days.map(d => d.pm)) * 1.15) / 20) * 20;
  const X = v => p.l + (v / xmax) * (p.r - p.l), Y = v => p.b - (v / ymax) * (p.b - p.t);
  for (let v = 0; v <= ymax; v += ymax > 60 ? 20 : 10) { svg('line', { x1: p.l, x2: p.r, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, g); text(g, p.l - 6, Y(v) + 5, String(v), { 'text-anchor': 'end', class: 't-muted', 'font-size': 14 }); }
  for (let v = 0; v <= xmax; v += xmax > 6 ? 2 : 1) text(g, X(v), p.b + 20, String(v), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 14 });
  text(g, p.r + 8, p.b + 5, '풍속 x', { class: 't-muted', 'font-size': 14 });
  text(g, p.l - 40, p.t - 10, 'PM2.5 y', { class: 't-muted', 'font-size': 13 });
  const cg = clipGroup(g, p.l, p.t, p.r - p.l, p.b - p.t);
  const res = days.map(() => svg('line', { stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, cg));
  const ln = svg('line', { stroke: 'var(--accent)', 'stroke-width': 4, 'stroke-linecap': 'round' }, cg);
  days.forEach(d => svg('circle', { cx: X(d.wind), cy: Y(d.pm), r: 5, fill: 'var(--ink)' }, g));
  const eq = text(g, box.x + box.w - 14, box.y + 26, '', { 'text-anchor': 'end', class: 't-accent t-b', 'font-size': 17 });
  return {
    set(a, b) {
      setA(ln, { x1: X(0), y1: Y(b), x2: X(xmax), y2: Y(a * xmax + b) });
      days.forEach((d, i) => setA(res[i], { x1: X(d.wind), x2: X(d.wind), y1: Y(d.pm), y2: Y(a * d.wind + b) }));
      eq.textContent = `ŷ = ${f2(a)}x ${b < 0 ? '−' : '+'} ${f2(Math.abs(b))}`;
    },
  };
}
/** 단면 그래프: 한 변수만 바꾼 L과 그 점의 접선 */
function makeSection(parent, box, title) {
  const g = panel(parent, { ...box, title });
  const p = { l: box.x + 16, r: box.x + box.w - 16, t: box.y + 62, b: box.y + box.h - 30 };
  const cg = clipGroup(g, p.l, p.t - 4, p.r - p.l, p.b - p.t + 4);
  svg('line', { x1: p.l, x2: p.r, y1: p.b, y2: p.b, stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  const curve = svg('path', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 3 }, cg);
  const tan = svg('line', { stroke: 'var(--accent)', 'stroke-width': 4, 'stroke-linecap': 'round' }, cg);
  const dot = svg('circle', { r: 6, fill: 'var(--accent)' }, cg);
  const lab = text(g, (p.l + p.r) / 2, box.y + box.h - 8, '', { 'text-anchor': 'middle', class: 't-muted', 'font-size': 14 });
  const sl = text(g, box.x + 14, box.y + 50, '', { class: 't-accent t-b', 'font-size': 17 });
  return {
    g,
    set(fn, t0, lo, hi, slope, label, name) {
      const ts = [...Array(81)].map((_, i) => lo + ((hi - lo) * i) / 80), ys = ts.map(fn);
      const y0 = Math.min(...ys), y1 = Math.max(Math.min(Math.max(...ys), y0 + (fn(t0) - y0) * 2.5 + 8), y0 + 1);
      const X = t => p.l + ((t - lo) / (hi - lo)) * (p.r - p.l), Y = v => p.b - ((v - y0) / (y1 - y0)) * (p.b - p.t);
      curve.setAttribute('d', ts.map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(ys[i]).toFixed(1)}`).join(' '));
      const d = (hi - lo) * 0.2;
      setA(tan, { x1: X(t0 - d), y1: Y(fn(t0) - slope * d), x2: X(t0 + d), y2: Y(fn(t0) + slope * d) });
      setA(dot, { cx: X(t0), cy: Y(fn(t0)) });
      lab.textContent = label;
      sl.textContent = `${name} = ${f2(slope)}`;
    },
  };
}
/** 방향 θ에 따른 변화율 D(θ) = ∂L/∂a·cosθ + ∂L/∂b·sinθ */
function makeDirPlot(parent, box) {
  const g = panel(parent, { ...box, title: '방향 θ로 걸을 때 높이가 변하는 빠르기' });
  const p = { l: box.x + 64, r: box.x + box.w - 18, t: box.y + 44, b: box.y + box.h - 30 };
  const X = t => p.l + (t / 360) * (p.r - p.l);
  const zero = svg('line', { x1: p.l, x2: p.r, stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
  [0, 90, 180, 270, 360].forEach(t => text(g, X(t), p.b + 22, `${t}°`, { 'text-anchor': 'middle', class: 't-muted', 'font-size': 14 }));
  const yHi = text(g, p.l - 8, p.t + 5, '', { 'text-anchor': 'end', class: 't-muted', 'font-size': 14 });
  const yLo = text(g, p.l - 8, p.b + 5, '', { 'text-anchor': 'end', class: 't-muted', 'font-size': 14 });
  const curve = svg('path', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 3 }, g);
  const bestL = svg('line', { y1: p.t, y2: p.b, stroke: 'var(--blue)', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g);
  const bestT = text(g, 0, p.t + 16, '가장 많이 내려감', { 'text-anchor': 'middle', class: 't-blue t-b halo', 'font-size': 14 });
  const dot = svg('circle', { r: 7, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 2 }, g);
  const val = tag(g, { cls: 'accent', size: 15 });
  return {
    g,
    set(gr, th, showBest = true) {
      const m = Math.hypot(gr[0], gr[1]) || 1, Y = v => p.t + (1 - (v + m) / (2 * m)) * (p.b - p.t);
      setA(zero, { y1: Y(0), y2: Y(0) });
      yHi.textContent = f(m, 1); yLo.textContent = f(-m, 1);
      let d = '';
      for (let t = 0; t <= 360; t += 3) d += `${t ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(G.directional(gr, (t * Math.PI) / 180)).toFixed(1)}`;
      curve.setAttribute('d', d);
      const b = G.steepestDeg(gr);
      setA(bestL, { x1: X(b), x2: X(b) }); bestL.style.display = bestT.style.display = showBest ? '' : 'none';
      setA(bestT, { x: clamp(X(b), p.l + 60, p.r - 60) });
      const v = G.directional(gr, (th * Math.PI) / 180);
      setA(dot, { cx: X(th), cy: Y(v) });
      val.set(`${f2(v)}`).at(clamp(X(th), p.l + 30, p.r - 30), Y(v) + (v > 0 ? 24 : -22));
    },
  };
}
/** 걸음마다 손실 감소율 */
function makeRedPlot(parent, box) {
  const g = panel(parent, { ...box, title: '걸음마다 손실 감소율' });
  const p = { l: box.x + 56, r: box.x + box.w - 14, t: box.y + 40, b: box.y + box.h - 26 };
  const Y = r => p.t + (1 - (clamp(r, -0.5, 1) + 0.5) / 1.5) * (p.b - p.t);
  [-0.5, 0, 0.5, 1].forEach(r => { svg('line', { x1: p.l, x2: p.r, y1: Y(r), y2: Y(r), stroke: 'var(--line)' }, g); text(g, p.l - 6, Y(r) + 5, `${Math.round(r * 100)}%`, { 'text-anchor': 'end', class: 't-muted', 'font-size': 13 }); });
  const nl = svg('line', { y1: p.t, y2: p.b, stroke: 'var(--blue)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, g);
  const nt = text(g, 0, p.b + 18, '', { class: 't-blue', 'font-size': 13 });
  const ln = svg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
  return {
    set(rs, N) {
      const n = Math.max(N + 2, rs.length - 1), X = i => p.l + (i / n) * (p.r - p.l);
      setA(nl, { x1: X(N), x2: X(N) }); setA(nt, { x: X(N) + 4 }); nt.textContent = `${N}걸음`;
      ln.setAttribute('points', rs.map((r, i) => `${X(i).toFixed(1)},${Y(Number.isFinite(r) ? r : -1).toFixed(1)}`).join(' '));
    },
  };
}
/** HTML 표 상자 (걸음 기록, 학습률 기록) */
function logbox(x, y, w, hh, title, heads) {
  const tb = h('tbody');
  const box = place(h('div', { class: 'logbox' }, h('h4', {}, title), h('table', {}, h('thead', {}, h('tr', {}, heads.map(t => h('th', {}, t)))), tb)), x, y, w);
  box.style.height = `${hh}px`; box.style.overflowY = 'auto';
  ov.append(box);
  return {
    box,
    set(rows, nowIdx = -1) { tb.replaceChildren(...rows.map((r, i) => h('tr', { class: i === nowIdx ? 'now' : '' }, r.map(c => h('td', {}, c))))); },
  };
}

/* ================= 튜토리얼 말풍선 ================= */
const coach = (() => {
  let st = null, beats = [], i = 0, ready = false, box = null, msgEl = null, actEl = null, defAt = [40, 90, 420], targetFn = null;
  let misses = 0;
  function start(step, list, at) { st = step; beats = list; defAt = at; show(0, false); }
  function setAct(...main) {
    actEl.replaceChildren(i > 0 ? btn('◀ 이전', () => show(i - 1, true), { class: 'back' }) : h('span'), h('span', { class: 'mains' }, ...main));
  }
  function show(n, focus) {
    i = n; ready = false; misses = 0;
    const b = beats[i];
    if (box) box.remove();
    const [x, y, w] = b.at || defAt;
    box = h('div', { class: 'coach enter', role: 'region', 'aria-label': `${st.mark} 안내` });
    place(box, x, y, w); box._y0 = y;
    box.append(h('div', { class: 'c-top' }, `${st.mark} ${st.short} · ${i + 1} / ${beats.length}`, h('span', { class: 'dots' }, ...beats.map((_, j) => h('i', { class: j <= i ? 'on' : '' })))));
    const textEl = h('div', { class: 'c-text', tabindex: '-1', html: b.text });
    box.append(textEl);
    if (b.choices) {
      const ch = h('div', { class: 'c-choices' });
      b.choices.forEach(c => {
        const bt = btn(c.t, () => {
          if (ready) return;
          if (c.ok) { bt.classList.add('right'); ch.querySelectorAll('button').forEach(x2 => { x2.disabled = x2 !== bt; }); done(c.fb); }
          else { bt.classList.add('wrong'); say(c.fb, true); }
        });
        ch.append(bt);
      });
      box.append(ch);
    }
    msgEl = h('p', { class: 'c-msg', 'aria-live': 'polite' });
    actEl = h('div', { class: 'c-act' });
    box.append(msgEl, actEl);
    setAct(...(b.action ? [btn(b.action.label, () => { if (ready) return; const r = b.action.run(); if (r.ok) done(r.msg); else if (r.msg) say(r.msg, true); }, { class: 'main' })] : []));
    ov.append(box);
    requestAnimationFrame(() => box.classList.remove('enter'));
    targetFn = b.target || null;
    if (b.enter) b.enter();
    if (b.final) finish();
    else if (!b.wait && !b.choices && !b.action) done(null);
    if (focus) textEl.focus();
    check();
  }
  function say(m, warn = false) {
    if (!msgEl) return;
    const b = beats[i];
    if (warn) misses++;
    msgEl.textContent = warn && misses >= 2 && b && b.hint ? `${m} 힌트: ${b.hint}` : m || '';
    msgEl.classList.toggle('warn', warn);
    drawGuide();
  }
  function done(m) {
    if (ready) return;
    ready = true;
    say(typeof m === 'function' ? m() : m, false);
    setAct(btn('다음 →', () => show(i + 1, true), { class: 'main' }));
    if (beats[i].after) beats[i].after();
    drawGuide();
  }
  function finish() {
    ready = true;
    markDone(st);
    const last = cur >= STEPS.length - 1;
    setAct(last ? btn('처음 단계로', () => goStep(0), {}) : btn('다음 단계 →', () => goStep(cur + 1), { class: 'main' }));
  }
  function check() {
    if (!box) return;
    const b = beats[i];
    if (!ready && b.wait && b.wait()) done(b.ok);
    // hideWhen: 한 번 해 본 뒤에는 말풍선을 치워 그림을 가리지 않는다(끝나면 결과와 함께 다시 보임)
    box.hidden = !ready && !!b.hideWhen && b.hideWhen();
    drawGuide();
  }
  /** 말풍선 가장자리에서 눌러 볼 곳까지 점선, 그 자리에 깜빡이는 고리 */
  function drawGuide() {
    guide.replaceChildren();
    // 말풍선이 길어져도 무대 아래로 잘리지 않게 위로 올린다
    if (box && !box.hidden) box.style.top = `${Math.max(8, Math.min(box._y0, H - 8 - box.offsetHeight))}px`;
    if (!box || box.hidden || !targetFn || ready) return;
    const t = targetFn();
    if (!t) return;
    const x = parseFloat(box.style.left), y = parseFloat(box.style.top), w = box.offsetWidth, hh = box.offsetHeight;
    const cx = clamp(t[0], x, x + w), cy = clamp(t[1], y, y + hh), dx = t[0] - cx, dy = t[1] - cy, d = Math.hypot(dx, dy);
    if (d > 44) svg('line', { x1: cx, y1: cy, x2: t[0] - (dx / d) * 34, y2: t[1] - (dy / d) * 34, stroke: 'var(--blue)', 'stroke-width': 3, 'stroke-dasharray': '7 6' }, guide);
    svg('circle', { cx: t[0], cy: t[1], r: 32, fill: 'none', stroke: 'var(--blue)', 'stroke-width': 4, class: 'pulse' }, guide);
  }
  return { start, check, place: drawGuide, say, isReady: () => ready, reset() { box = null; targetFn = null; beats = []; } };
})();

/* ================= 상태 ================= */
const S = {
  room: store.get('s2:room', ''),
  seed: store.get('s2:seed', '산-' + (1000 + Math.floor(Math.random() * 9000))),
  lv1: store.get('s2:lv1', 1), lv2: store.get('s2:lv2', 1),
  kind: store.get('s2:kind', '2d'), lvk: store.get('s2:lvk', 1),
  one: null, two: null, pr: null, lr: null,
  handRes: {},                       // 손으로 걸은 결과: 산 → 감소율
  hand: store.get('s2:hand5', {}),   // 손계산 칸에 적은 값
};
store.set('s2:seed', S.seed);
const seedStr = () => S.room.trim().toUpperCase() || S.seed;
const H5 = G.practiceMountain(data.hand5), HC = G.handCalc(data.hand5);
const m1 = lv => G.mountain1D(seedStr(), lv, data.full, data.levels2d);
const m2 = lv => G.mountain2D(data.full, data.levels2d, seedStr(), lv);
const LV2 = { 1: data.levels2d['1'].name, 2: data.levels2d['2'].name, 3: data.levels2d['3'].name };
const mKey = (kind, lv) => `${kind}|${lv}|${seedStr()}`;
function newOne() { const M = m1(S.lv1); S.one = { M, path: [M.start], target: M.start, done: false, res: null }; }
function newTwo() { const M = m2(S.lv2); S.two = { M, path: [[M.start.a, M.start.b]], target: [M.start.a, M.start.b], probe: [null, null], done: false, res: null }; }
function newPr() { S.pr = { a: H5.start.a, b: H5.start.b, trail: [[H5.start.a, H5.start.b]], theta: 90, stride: 1, guessed: false, revealed: false, side: false }; }
const defEta = kind => (kind === 'h5' ? HAND_ETA() : 0.02);
const HAND_ETA = () => G.HAND.eta;
function newLr() {
  const M = S.kind === '1d' ? m1(S.lvk) : S.kind === '2d' ? m2(S.lvk) : H5;
  S.lr = { M, eta: defEta(S.kind), path: [], runs: {}, reveal: false, ls: false, boom: false };
  S.lr.path = [start4()];
}
const is1 = () => S.kind === '1d';
const start4 = () => (is1() ? S.lr.M.start : [S.lr.M.start.a, S.lr.M.start.b]);
const loss4 = p => (is1() ? S.lr.M.E(p) : S.lr.M.L(p[0], p[1]));
const min4 = () => (is1() ? S.lr.M.bestLoss : S.lr.M.Lmin);
const red4 = p => G.reduction(loss4(start4()), loss4(p), min4());
function resetAll() { newOne(); newTwo(); newLr(); }

/* ================= 단계 ================= */
const STEPS = [
  /* ---------- ① 안개 낀 산 · a 하나 ---------- */
  {
    key: '1', mark: '①', short: '미분', title: '안개 낀 산 · 발밑 기울기 E′(a)',
    build(st) {
      if (!S.one || S.one.M.lv !== S.lv1) newOne();
      const O = S.one, M = O.M;
      const lvSeg = seg(24, 18, [{ label: '레벨', items: [1, 2, 3].map(lv => ({ t: `${lv} ${G.LEVELS_1D[lv]}`, v: lv })) }], v => v === S.lv1,
        v => { S.lv1 = v; store.set('s2:lv1', v); newOne(); goStep(cur); });
      const V = makeCurve(scene, M, { x: 24, y: 78, w: 700, h: 730 });
      // 오른쪽 위: 지금 a = 직선 하나 (레벨 1·2). 레벨 3(골짜기 둘)은 산점도 없이 계기를 위로 올린다
      const sc = M.days ? makeScatter(scene, M.days, { x: 744, y: 76, w: 512, h: 214 }, `지금 위치 a = 직선 하나 (b = ${M.b0} 고정)`) : null;
      const top = sc ? 300 : 76, goY = sc ? 566 : 470;
      const [mLeft, mA, mG] = meters(['남은 걸음', '지금 위치 a', '발밑 기울기 E′(a)'], 744, top, 512, { row: true });
      const log = logbox(744, top + 84, 512, goY - 12 - (top + 84), '걸음 기록', ['걸음', 'a', '높이 E(a)', '기울기']);
      const res = resultBox(744, top, 512);
      const hd = handle({ label: 'a', aria: '다음에 설 위치 a (좌우 화살표 0.1, Shift는 1)', min: V.lo, max: V.hi, value: O.target, fmtv: v => `a = ${f1(v)}`,
        onChange: v => { O.target = round(v, 1); draw(); }, drag: ([qx]) => V.A(qx) });
      const go1 = fbtn('여기로 걷기 ▶', () => walk(), 744, goY, 512, { class: 'main' });
      const again = btn('같은 산 다시', () => { newOne(); goStep(cur); });
      const toLr = btn('⑤ 학습률로 내려가 보기', () => { S.kind = '1d'; S.lvk = S.lv1; newLr(); goStep(4); }, { class: 'main' });
      res.row.append(again, toLr);
      const here = () => O.path[O.path.length - 1];
      const X1 = G.expand1D(M);
      const dc = deriveCard(M.days ? {
        key: mKey('1d', M.lv), title: '식으로 미분해 보기 · E(a)',
        lines: [`\\begin{aligned} E(a) &= \\tfrac{1}{${M.days.length}}\\textstyle\\sum_{i=1}^{${M.days.length}}(ax_i + ${M.b0} - y_i)^2 \\\\ &= ${polyTex([[r2(X1.c2), 'a^2'], [r2(X1.c1), 'a'], [r2(X1.c0), '']])} \\end{aligned}`],
        ask: 'a로 미분해 발밑 기울기 E′(a)의 식을 적어 보세요.',
        rows: [{ label: 'E′(a)', lead: "E'(a) =", terms: [[r2(2 * r2(X1.c2)), 'a'], [r2(X1.c1), '']] }],
        live: () => { const a = here(), p = r2(2 * r2(X1.c2)), q = r2(X1.c1); return `E'(${f2(a)}) = ${fmt(p, 2)}\\times(${f2(a)}) ${q < 0 ? '-' : '+'} ${fmt(Math.abs(q), 2)} = ${f2(p * a + q)}`; },
        done: '계기의 발밑 기울기와 비교해 보세요. 이차함수 pa² + qa + r의 도함수 2pa + q와 같은 모양이고, E′(a) = 0인 a가 바닥입니다.',
      } : {
        key: mKey('1d', M.lv), title: '식으로 미분해 보기 · E(a)',
        lines: [`E(a) = u^4 - 4u^2 + u + 6, \\quad u = a - ${fmt(X1.s, 1)}`],
        ask: 'u = a − ' + fmt(X1.s, 1) + '로 두고 a로 미분해 보세요(du/da = 1).',
        rows: [{ label: 'E′(a)', lead: "E'(a) =", terms: [[4, 'u^3'], [-8, 'u'], [1, '']] }],
        live: () => { const a = here(), u = a - X1.s; return `a = ${f2(a)},\\; u = ${f2(u)} \\;\\Rightarrow\\; E'(a) = 4u^3 - 8u + 1 = ${f2(M.dE(a))}`; },
        done: '계기의 발밑 기울기와 같은 값입니다. 이 산은 E′(a) = 0인 곳이 셋입니다(바닥 둘, 꼭대기 하나). 발밑 기울기만 보면 작은 골짜기에 멈출 수 있습니다.',
      }, 744, 76, 512, 540, lvSeg.box);
      function draw() {
        const a = here();
        V.setHiker(a, { tangent: !O.done });
        V.setPreview(O.done ? null : O.target);
        V.setTrail(O.path, { numbered: O.done });
        hd.at(V.X(clamp(O.target, V.lo, V.hi)), V.groundY).set(O.target).show(!O.done);
        mLeft.textContent = `${M.steps - (O.path.length - 1)}`;
        mA.textContent = f2(a); mG.textContent = f2(M.dE(a));
        sc?.set(O.done ? a : O.target, M.b0);
        log.set(O.path.map((p, i) => [i ? String(i) : '출발', f2(p), f2(M.E(p)), f2(M.dE(p))]), O.path.length - 1);
        log.box.hidden = O.done; go1.hidden = O.done;
        ctx = () => ({ kind: '1d', M, a });
        dc.update();
        panels();
        coach.check();
      }
      async function walk() {
        if (busy || O.done) return;
        const a0 = here(), a1 = O.target;
        if (Math.abs(a1 - a0) < 1e-9) { coach.say('지금 자리와 다른 a를 고르세요.', true); return; }
        busy = true; V.setPreview(null);
        await tween(180, t => V.fog.size(1 - ease(t)));                 // 안개 닫기
        await tween(650 + Math.min(500, Math.abs(a1 - a0) * 120), t => { V.travel(a0, a1, ease(t)); sc?.set(a0 + (a1 - a0) * ease(t), M.b0); });
        O.path.push(a1);
        const r = G.reduction(M.E(M.start), M.E(a1), M.bestLoss);
        if (r >= G.ARRIVE || O.path.length - 1 >= M.steps) { O.done = true; O.early = r >= G.ARRIVE; }
        draw();
        await tween(280, t => V.fog.size(ease(t)));                     // 도착한 발밑만 다시 열기
        busy = false;
        if (O.done) await finish();
      }
      async function finish() {
        const last = here(), r = G.reduction(M.E(M.start), M.E(last), M.bestLoss);
        O.res = r; S.handRes[mKey('1d', M.lv)] = r;
        hd.show(false);
        const k = O.path.length - 1;
        if (O.early) { V.arrive(`바닥에 도착했습니다! (${k}걸음)`); toast(`${k}걸음 만에 바닥 도착! 안개를 걷습니다.`); await wait(700); }
        await V.fog.set(false, true);
        await V.showMin(true);
        await res.show(r, O.early ? ` · ${k}걸음 만에 도착` : M.lv === 3 && Math.abs(last - M.local) < 0.3 ? ' · 작은 골짜기에 멈췄습니다' : '');
        coach.check();
      }
      if (O.done) { V.fog.set(false); V.showMin(true); res.show(O.res); }
      draw();
      coach.start(st, [
        { text: `<p>안개 때문에 <b>발밑 기울기</b>만 보입니다.</p><p>땅 위의 <b>a 손잡이</b>를 끌어 다음 위치를 고르세요.${M.days ? ' 오른쪽 직선도 함께 기울어집니다.' : ''}</p>`, target: () => hd.pos(), wait: () => Math.abs(O.target - here()) > 1e-9 || O.path.length > 1, hint: '손잡이를 누른 채 좌우로 끌거나, 손잡이를 고르고 화살표 키를 누릅니다.' },
        { text: `<p><b>여기로 걷기</b>를 눌러 걸어 보세요.</p><p>${M.steps}걸음 안에 가장 낮은 곳으로! 일찍 닿으면 바로 안개가 걷힙니다.</p>`, target: () => (O.done ? null : elPos(go1)), hideWhen: () => O.path.length > 1, wait: () => O.done && O.res != null, ok: () => (O.early ? `${O.path.length - 1}걸음 만에 바닥에 도착! 안개가 걷혔습니다.` : `손실 감소율 ${pct(O.res)}. 안개가 걷혔습니다.`) },
        { text: '<p>발밑 기울기가 <b>음수(−)</b>였다면 어느 쪽이 내리막이었나요?</p>', at: [744, 500, 512], choices: [
          { t: 'a를 키우는 쪽 (오른쪽)', ok: true, fb: '맞습니다. 기울기의 부호와 반대쪽으로 가면 내려갑니다.' },
          { t: 'a를 줄이는 쪽 (왼쪽)', fb: '기울기가 음수이면 오른쪽으로 갈수록 낮아집니다.' },
          { t: '기울기만으로는 알 수 없다', fb: '부호가 방향을 알려 줍니다. 크기는 얼마나 가파른지를 알려 줍니다.' },
        ] },
        { final: true, at: [744, 500, 512], text: '<p><b>① 완료!</b> 이제 위치가 <span class="f">(a, b)</span> 두 개인 산으로 갑니다.</p>' },
      ], [744, 622, 512]);
    },
  },

  /* ---------- ② 두 방향 산 · a와 b ---------- */
  {
    key: '2', mark: '②', short: '편미분', title: '두 방향 산 · ∂L/∂a와 ∂L/∂b',
    build(st) {
      if (!S.two || S.two.M.lv !== S.lv2) newTwo();
      const T = S.two, M = T.M;
      const lvSeg = seg(24, 18, [{ label: '레벨', items: [1, 2, 3].map(lv => ({ t: `${lv} ${LV2[lv]}`, v: lv })) }], v => v === S.lv2,
        v => { S.lv2 = v; store.set('s2:lv2', v); newTwo(); goStep(cur); });
      const V = makeMap(scene, M, { x: 24, y: 76, w: 690, h: 730, blind: true });
      const bowl = makeBowl(scene, M, V.V, { x: 24, y: 76, w: 690, h: 730 });
      const view0 = bowl.view();
      bowl.onTurn = () => { const [y0, t0] = view0, [y1, t1] = bowl.view(); T.turned = Math.max(T.turned || 0, Math.abs(y1 - y0) + Math.abs(t1 - t0)); coach.check(); };
      let show3d = false;
      const tg3 = fbtn('손실 곡면 3D ▶', () => { show3d = !show3d; draw(); }, 536, 88, 170);
      const sc = makeScatter(scene, M.days, { x: 744, y: 76, w: 512, h: 214 });
      const pa = fbtn('a 방향으로 살짝', () => probe(0), 744, 300, 250);
      const pb = fbtn('b 방향으로 살짝', () => probe(1), 1006, 300, 250);
      const [gA, gB] = meters(['ΔL ÷ 0.01 (a 방향)', 'ΔL ÷ 0.01 (b 방향)'], 744, 352, 512, { row: true });
      const [mL, mD, mLeft] = meters(['높이 L(a, b)', '지난 걸음 ΔL', '남은 걸음'], 744, 428, 512, { row: true });
      const go2 = fbtn('여기로 걷기 ▶', () => walk(), 744, 504, 512, { class: 'main' });
      const res = resultBox(744, 300, 512);
      const again = btn('같은 산 다시', () => { newTwo(); goStep(cur); });
      const toLr = btn('⑤ 학습률로 내려가 보기', () => { S.kind = '2d'; S.lvk = S.lv2; newLr(); goStep(4); }, { class: 'main' });
      res.row.append(again, toLr);
      const here = () => T.path[T.path.length - 1];
      const X2 = G.expand2D(M), nD = M.days.length;
      const dc = deriveCard({
        key: mKey('2d', M.lv), title: '식으로 미분해 보기 · L(a, b)',
        lines: [`\\begin{aligned} L(a,b) &= \\tfrac{1}{${nD}}\\textstyle\\sum_{i=1}^{${nD}}(ax_i + b - y_i)^2 \\\\ &= ${polyTex([[r2(X2.A), 'a^2'], [r2(X2.B), 'ab'], [1, 'b^2']])} \\\\ &\\quad ${r2(X2.D) >= 0 ? '+' : ''}${polyTex([[r2(X2.D), 'a'], [r2(X2.E), 'b'], [r2(X2.F), '']])} \\end{aligned}`],
        ask: 'b를 상수로 보고 a로, a를 상수로 보고 b로 미분해 보세요.',
        rows: [
          { label: '∂L/∂a', lead: '\\dfrac{\\partial L}{\\partial a} =', terms: [[r2(2 * r2(X2.A)), 'a'], [r2(X2.B), 'b'], [r2(X2.D), '']] },
          { label: '∂L/∂b', lead: '\\dfrac{\\partial L}{\\partial b} =', terms: [[r2(X2.B), 'a'], [2, 'b'], [r2(X2.E), '']] },
        ],
        live: () => {
          const [a, b] = here(), A2 = r2(2 * r2(X2.A)), B = r2(X2.B), D = r2(X2.D), E = r2(X2.E);
          const t = v => (v < 0 ? `(${f2(v)})` : f2(v)), c = v => `${v < 0 ? '-' : '+'} ${fmt(Math.abs(v), 2)}`;
          return `\\begin{aligned} \\tfrac{\\partial L}{\\partial a} &= ${fmt(A2, 2)}\\times${t(a)} + ${fmt(B, 2)}\\times${t(b)} ${c(D)} = ${f2(A2 * a + B * b + D)} \\\\ \\tfrac{\\partial L}{\\partial b} &= ${fmt(B, 2)}\\times${t(a)} + 2\\times${t(b)} ${c(E)} = ${f2(B * a + 2 * b + E)} \\end{aligned}`;
        },
        done: '[a 방향으로 살짝]·[b 방향으로 살짝]으로 잰 값과 비교해 보세요. 계수를 반올림해서 조금 다를 수 있습니다.',
      }, 744, 76, 512, 474, lvSeg.box);
      const arA = V.arrow({ len: 56, label: 'a쪽 내리막', dir: () => (T.probe[0] == null ? null : [-Math.sign(T.probe[0]) || 1, 0]) });
      const arB = V.arrow({ len: 56, label: 'b쪽 내리막', dir: () => (T.probe[1] == null ? null : [0, -Math.sign(T.probe[1]) || 1]) });
      const prev = makeArrow(scene, 'var(--accent)', 3);
      const tgt = handle2({ label: '●', cls: 'small', aria: '다음에 설 자리 (a, b). 좌우 화살표는 a, 위아래는 b. Shift는 1씩', value: T.target,
        fmtv: ([a, b]) => `a = ${f1(a)}, b = ${f1(b)}`,
        onChange: ([a, b]) => { T.target = [round(clamp(a, V.V.a0, V.V.a1), 1), round(clamp(b, V.V.b0, V.V.b1), 1)]; draw(); },
        drag: ([qx, qy]) => [V.A(qx), V.B(qy)] });
      const tgtTag = tag(scene, { cls: 'accent', size: 15 });
      function draw() {
        const [a, b] = here();
        V.setHiker(a, b);
        V.setTrail(T.path, { numbered: true });
        arA.show(!T.done && T.probe[0] != null); arB.show(!T.done && T.probe[1] != null);
        const [tx, ty] = V.pxOf(T.target[0], T.target[1]), [hx, hy] = V.pxOf(a, b);
        tgt.at(tx, ty).set(T.target).show(!T.done);
        const moved = Math.hypot(T.target[0] - a, T.target[1] - b) > 1e-9;
        prev.show(!T.done && moved); if (moved) prev.set(hx, hy, tx, ty);
        tgtTag.show(!T.done && moved).set(`(${f1(T.target[0])}, ${f1(T.target[1])})`).at(tx, ty + (ty > V.py + V.ph - 50 ? -30 : 30));
        sc.set(a, b);
        gA.textContent = T.probe[0] == null ? '?' : f2(T.probe[0]);
        gB.textContent = T.probe[1] == null ? '?' : f2(T.probe[1]);
        mL.textContent = f2(M.L(a, b));
        mD.textContent = T.path.length > 1 ? sg(M.L(a, b) - M.L(...T.path[T.path.length - 2])) : '–';
        mLeft.textContent = `${M.steps - (T.path.length - 1)}`;
        [pa, pb, go2].forEach(x2 => { x2.hidden = T.done; });
        tg3.hidden = !(T.done && T.res != null);
        tg3.textContent = show3d ? '◀ 등고선 지도' : '손실 곡면 3D ▶';
        tg3.setAttribute('aria-pressed', String(show3d));
        bowl.show(show3d && !tg3.hidden); if (show3d) bowl.set(T.path);
        ctx = () => ({ kind: '2d', M, a, b });
        dc.update();
        panels();
        coach.check();
      }
      async function probe(kk) {
        if (busy || T.done) return;
        const [a, b] = here();
        busy = true;
        // 살짝 움직였다 돌아오는 모습: 내리막 쪽(기울기 부호의 반대)으로, 화면에서는 크게 보여 준다
        const g = G.probe(M, a, b, kk), down = -Math.sign(g) || 1;
        const da = kk === 0 ? down * 24 * V.V.u : 0, db = kk === 1 ? down * 24 * V.V.u : 0;
        await tween(260, t => V.setHiker(a + da * ease(t), b + db * ease(t)));
        await tween(260, t => V.setHiker(a + da * (1 - ease(t)), b + db * (1 - ease(t))));
        busy = false;
        T.probe[kk] = g;
        draw();
      }
      async function walk() {
        if (busy || T.done) return;
        const [a0, b0] = here(), [a1, b1] = T.target;
        if (Math.hypot(a1 - a0, b1 - b0) < 1e-9) { coach.say('지도에서 ● 손잡이를 옮겨 다음 자리를 고르세요.', true); return; }
        busy = true; prev.show(false); tgt.show(false); tgtTag.show(false); arA.show(false); arB.show(false);
        await tween(180, t => V.fog.size(1 - ease(t)));                 // 안개 닫기: 지나가는 길의 지형은 보이지 않는다
        await tween(800, t => { const e = ease(t), a = a0 + (a1 - a0) * e, b = b0 + (b1 - b0) * e; V.setHiker(a, b); sc.set(a, b); });
        T.path.push([a1, b1]); T.probe = [null, null];
        const r = G.reduction(M.L(M.start.a, M.start.b), M.L(a1, b1), M.Lmin);
        if (r >= G.ARRIVE || T.path.length - 1 >= M.steps) { T.done = true; T.early = r >= G.ARRIVE; }
        draw();
        await tween(280, t => V.fog.size(ease(t)));                     // 도착한 발밑만 다시 열기
        busy = false;
        if (T.done) await finish();
      }
      async function finish() {
        const [a, b] = here(), r = G.reduction(M.L(M.start.a, M.start.b), M.L(a, b), M.Lmin);
        T.res = r; S.handRes[mKey('2d', M.lv)] = r;
        const k = T.path.length - 1;
        if (T.early) { V.arrive(`바닥에 도착했습니다! (${k}걸음)`); toast(`${k}걸음 만에 바닥 도착! 안개를 걷습니다.`); await wait(700); }
        await Promise.all([V.fog.set(false, true), V.reveal(true)]);
        await V.showMin(true, true);
        draw();
        await res.show(r, (T.early ? ` · ${k}걸음 만에 도착` : '') + ` · 바닥 (${f2(M.best.a)}, ${f2(M.best.b)})`);
        coach.check();
      }
      if (T.done) { V.fog.set(false); V.reveal(); V.showMin(true); res.show(T.res, ` · 바닥 (${f2(M.best.a)}, ${f2(M.best.b)})`); }
      draw();
      coach.start(st, [
        { text: '<p>지도의 한 점 (a, b) = 직선 하나입니다.</p><p><b>● 손잡이</b>를 끌며 오른쪽 직선이 바뀌는 것을 보세요.</p>', target: () => tgt.pos(), wait: () => Math.hypot(T.target[0] - here()[0], T.target[1] - here()[1]) > 0.5 || T.path.length > 1 },
        { text: '<p><b>a 방향으로 살짝</b>, <b>b 방향으로 살짝</b>을 눌러 발밑 기울기를 재세요.</p>', target: () => (T.probe[0] == null ? elPos(pa) : elPos(pb)), wait: () => (T.probe[0] != null && T.probe[1] != null) || T.path.length > 1, ok: '두 기울기의 부호가 각 방향의 내리막을 알려 줍니다(파란 화살표).' },
        { text: `<p>기울기를 보고 다음 자리를 정해 <b>걷기</b>.</p><p>${M.steps}걸음 안에 바닥으로!</p>`, at: [744, 560, 512], target: () => (T.done ? null : elPos(go2)), hideWhen: () => T.path.length > 1, wait: () => T.done && T.res != null, ok: () => (T.early ? `${T.path.length - 1}걸음 만에 바닥에 도착! 안개가 걷혔습니다.` : `감소율 ${pct(T.res)}. 걸을 때마다 기울기를 다시 재야 했습니다.`) },
        { text: '<p>안개가 걷혔습니다. <b>손실 곡면 3D ▶</b>를 눌러 산 전체를 보고, 그림을 끌어 돌려 보세요.</p><p>내 발자국은 그릇의 어디쯤일까요?</p>', at: [744, 500, 512], target: () => (show3d ? null : elPos(tg3)), wait: () => show3d && (T.turned || 0) > 0.6, ok: '산은 가운데가 움푹한 그릇 모양입니다. 마지막 발자국과 바닥 × 사이의 높이가 아직 남은 손실입니다.' },
        { text: '<p>∂L/∂a < 0, ∂L/∂b < 0이면 어느 쪽으로 가야 할까요?</p>', at: [744, 500, 512], choices: [
          { t: 'a도 b도 키운다', ok: true, fb: '맞습니다. 두 방향 모두 기울기의 반대쪽, 즉 + 쪽이 내리막입니다.' },
          { t: 'a도 b도 줄인다', fb: '기울기가 음수이면 값을 키울 때 L이 줄어듭니다.' },
          { t: 'a만 키우고 b는 그대로', fb: 'b 방향도 내리막이 있습니다. 두 방향을 함께 쓰면 더 빨리 내려갑니다.' },
        ] },
        { final: true, at: [744, 500, 512], text: '<p><b>② 완료!</b> 두 기울기를 합치면 가장 가파른 방향이 될까요? ③에서 확인합니다.</p>' },
      ], [744, 560, 512]);
    },
  },

  /* ---------- ③ 가장 가파른 길 (연습 산) ---------- */
  {
    key: '3', mark: '③', short: '기울기 벡터', title: '가장 가파른 길 · 연습 산 5일', h: 1530,
    build(st) {
      if (!S.pr) newPr();
      const P = S.pr, M = H5;
      // 아래: 무대 폭에 맞춘 손실 곡면 3D (reference plus.html C3처럼). 바닥 찾기가 아니라 '지금 어느 쪽으로 가는지'를 본다(바닥 × 없음).
      // 범위는 바닥 둘레 L ≤ 40인 골짜기가 다 들어가게(a ±4.5, b ±15), 축마다 따로 늘려 그릇 모양으로. 높이 상한 40으로 고정
      const BY = 836;                                            // 곡면 칸의 위쪽(위 820px은 다른 단계와 같은 배치)
      const dom = { a0: M.best.a - 4.5, a1: M.best.a + 4.5, b0: M.best.b - 15, b1: M.best.b + 15 };
      const bowl = makeBowl(scene, M, dom, { x: 24, y: BY, w: 1232, h: 680 }, { showMin: false, fixedTop: 40, axisScale: true, radius: 0.4, height: 0.48, yaw0: 0.55, tilt0: 0.7 }).show(true);
      text(scene, 40, BY + 86, '주홍: 고른 방향 θ', { class: 't-accent t-b', 'font-size': 17 });
      const bowlKey = text(scene, 40, BY + 112, '파랑: 가장 가파른 내리막', { class: 't-blue t-b', 'font-size': 17 });
      // 곡면 위 화살표 길이: 그 방향으로 가며 높이가 가장 낮아지는 곳에서 멈춘다(골짜기를 건너 반대편 비탈로 올라가 보이지 않게).
      // 오르막 방향이면 짧게(최대 길이의 30%) 그린다.
      const onBowl = (da, db) => {
        const [ma, mb] = bowl.span(da, db, 0.6);
        let best = 0, lb = M.L(P.a, P.b);
        for (let i = 1; i <= 40; i++) { const l = M.L(P.a + (ma * i) / 40, P.b + (mb * i) / 40); if (l < lb) { lb = l; best = i / 40; } }
        const k = Math.max(best, 0.3);
        return [ma * k, mb * k];
      };
      const bowlSet = (path, withArrows = true) => {
        const t = (P.theta * Math.PI) / 180, g = M.grad(P.a, P.b);
        const arrows = !withArrows ? [] : [
          { from: [P.a, P.b], d: onBowl(Math.cos(t), Math.sin(t)), color: 'var(--accent)' },
          ...(P.revealed ? [{ from: [P.a, P.b], d: onBowl(-g[0], -g[1]), color: 'var(--blue)' }] : []),
        ];
        bowl.set(path, { arrows, numbered: false });
        bowlKey.style.display = P.revealed ? '' : 'none';
      };
      // 위(② 두 방향 산과 같은 배치): 왼쪽 등고선 지도(나침반), 오른쪽 단면 두 개 · 방향별 변화율 · 걷기
      const V = makeMap(scene, M, { x: 24, y: 76, w: 690, h: 730, fogR: 96 });
      V.fog.set(false);
      const RD = 90;                                             // 나침반 반지름(px)
      const sa = makeSection(scene, { x: 744, y: 76, w: 250, h: 190 }, '단면 ① b 고정, a만');
      const sb = makeSection(scene, { x: 1006, y: 76, w: 250, h: 190 }, '단면 ② a 고정, b만');
      const dp = makeDirPlot(scene, { x: 744, y: 278, w: 512, h: 170 });
      const stride = seg(744, 462, [{ label: '보폭', items: [0.2, 0.5, 1, 2].map(v => ({ t: String(v), v, aria: `보폭 ${v}` })) }], v => v === P.stride, v => { P.stride = v; stride.refresh(); });
      const goB = fbtn('이 방향으로 한 걸음 ▶', () => walk(), 744, 518, 300, { class: 'main' });
      const ring = svg('circle', { r: RD, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '4 6', opacity: 0.6 }, scene);
      const thA = V.arrow({ color: 'var(--accent)', len: RD, label: 'θ', dir: () => [Math.cos((P.theta * Math.PI) / 180), Math.sin((P.theta * Math.PI) / 180)] });
      const grA = V.arrow({ color: 'var(--blue)', len: RD, label: '−기울기', dir: () => { const g = M.grad(P.a, P.b); return [-g[0], -g[1]]; } });
      const gap = tag(scene, { size: 15 });
      const dial = handle({ label: 'θ', cls: 'small', aria: '걸을 방향 θ (도). 좌우 화살표 5도, Shift는 45도', min: -360, max: 720, step: 5, big: 45, value: P.theta, fmtv: v => `${Math.round(v)}도`,
        onChange: v => { P.theta = ((Math.round(v / 5) * 5) % 360 + 360) % 360; P.guessed = true; draw(); },
        drag: ([qx, qy]) => { const [hx, hy] = V.pxOf(P.a, P.b); return ((Math.atan2(hy - qy, qx - hx) * 180) / Math.PI + 360) % 360; } });
      const msg = text(scene, 744, 600, '', { class: 't-b', 'font-size': 18 });   // 걷기 버튼 아래: 걸은 뒤 높이 변화
      function draw() {
        const g = M.grad(P.a, P.b), th = P.theta, best = G.steepestDeg(g), dif = G.angleGap(th, best);
        V.setHiker(P.a, P.b);
        V.setTrail(P.trail, { numbered: false });
        const [hx, hy] = V.pxOf(P.a, P.b);
        setA(ring, { cx: hx, cy: hy });
        dial.at(hx + RD * Math.cos((th * Math.PI) / 180), hy - RD * Math.sin((th * Math.PI) / 180)).set(th);
        thA.show(true); grA.show(P.revealed);
        gap.show(P.revealed).set(`차이 ${Math.round(dif)}°`).at(hx, hy + RD + 24);
        sa.set(t => M.L(t, P.b), P.a, P.a - 3, P.a + 3, g[0], `a (b = ${f1(P.b)} 고정)`, '∂L/∂a');
        sb.set(t => M.L(P.a, t), P.b, P.b - 12, P.b + 12, g[1], `b (a = ${f1(P.a)} 고정)`, '∂L/∂b');
        dp.set(g, th, P.revealed);
        bowlSet(P.trail);
        ctx = () => ({ kind: 'h5', M, a: P.a, b: P.b, theta: th });
        panels();
        coach.check();
      }
      async function walk() {
        if (busy) return;
        const t = (P.theta * Math.PI) / 180, a0 = P.a, b0 = P.b, a1 = a0 + P.stride * Math.cos(t), b1 = b0 + P.stride * Math.sin(t), L0 = M.L(a0, b0);
        busy = true;
        await tween(600, k2 => { const e = ease(k2); P.a = a0 + (a1 - a0) * e; P.b = b0 + (b1 - b0) * e; V.setHiker(P.a, P.b); const [hx, hy] = V.pxOf(P.a, P.b); setA(ring, { cx: hx, cy: hy }); bowlSet([...P.trail, [P.a, P.b]], false); });
        busy = false;
        P.a = a1; P.b = b1; P.trail.push([a1, b1]); if (P.trail.length > 40) P.trail.shift();
        const dL = M.L(a1, b1) - L0;
        P.lastGap = G.angleGap(P.theta, G.steepestDeg(M.grad(a0, b0))); P.lastDL = dL; P.lastStride = P.stride;
        msg.textContent = `높이 변화 ΔL = ${sg(dL)}   (지금 L = ${f2(M.L(a1, b1))})`;
        draw();
      }
      const reset = btn('출발점으로', () => { newPr(); goStep(cur); }, { class: 'fbtn' });
      place(reset, 1056, 518, 200); reset.textContent = '처음 자리'; ov.append(reset);
      draw();
      coach.start(st, [
        { text: '<p>오른쪽 위 단면 두 개의 <b>접선 기울기</b>가 ∂L/∂a, ∂L/∂b입니다.</p><p>다른 변수는 고정하고 한 변수로만 미분한 값입니다.</p>', target: () => [1000, 170] },
        { text: '<p><b>θ 손잡이</b>를 돌려 가장 가파른 내리막 방향을 예측하세요.</p><p>아래 손실 곡면의 주홍 화살표도 함께 움직입니다.</p>', target: () => dial.pos(),
          action: { label: '내 예측 확인', run: () => { if (!P.guessed) return { ok: false, msg: '먼저 θ 손잡이를 돌려 방향을 고르세요.' }; P.revealed = true; draw(); const d = G.angleGap(P.theta, G.steepestDeg(M.grad(P.a, P.b))); return { ok: true, msg: `파란 화살표 (−∂L/∂a, −∂L/∂b)와 ${Math.round(d)}° 차이입니다.` }; } } },
        { text: '<p>위 그래프에서 높이가 <b>가장 빨리 줄어드는</b> 방향은?</p>', choices: [
          { t: '기울기 벡터의 반대 방향 (파란 화살표)', ok: true, fb: '맞습니다. 내적 ∇L·(cosθ, sinθ)는 두 벡터가 반대일 때 가장 작습니다.' },
          { t: 'a축 방향 (θ = 0°)', fb: '그래프에서 θ = 0°의 값과 점선 위치의 값을 비교해 보세요.' },
          { t: 'b축 방향 (θ = 90°)', fb: '그래프에서 가장 낮은 점이 어디인지 보세요.' },
        ] },
        { text: '<p>파란 화살표와 <b>90°</b> 어긋난 방향으로 보폭 0.5 이하로 한 걸음 걸어 보세요.</p>', enter: () => { P.revealed = true; draw(); }, target: () => dial.pos(),
          wait: () => P.lastGap != null && Math.abs(P.lastGap - 90) <= 10 && P.lastStride <= 0.5, hint: '파란 화살표에서 θ를 90° 돌린 뒤 보폭 0.2나 0.5를 고르고 한 걸음.',
          ok: () => `ΔL = ${sg(P.lastDL)}. 높이가 거의 그대로입니다. 곡면의 같은 높이(등고선)를 따라 걸었습니다.` },
        { final: true, text: '<p><b>③ 완료!</b> 가장 가파른 내리막 = 기울기 벡터의 반대 방향. 이제 손으로 한 걸음 계산해 봅니다.</p>' },
      ], [744, 618, 512]);
    },
  },

  /* ---------- ④ 손계산 카드 ---------- */
  {
    key: '4', mark: '④', short: '손계산', title: '손계산 · 한 걸음 직접 계산',
    build(st) {
      const M = H5, { a, b, eta } = HC;
      const V = makeMap(scene, M, { x: 784, y: 76, w: 472, h: 270, fogR: 96 });
      V.fog.set(false);
      // 편미분 풀이: 다른 변수는 상수로 두고, 괄호 속을 미분한 값(xᵢ 또는 1)을 곱한다
      ov.append(place(h('div', { class: 'deriv', html:
        '<h4>편미분은 이렇게 구합니다</h4>' +
        '<p class="lead">L = <sup>1</sup>⁄<sub>5</sub> Σ(ŷᵢ − yᵢ)², &nbsp;ŷᵢ − yᵢ = axᵢ + b − yᵢ</p>' +
        '<p><b>∂L/∂a</b> — b는 상수로 보고 a로만 미분합니다.<br>(axᵢ + b − yᵢ)² → 2(axᵢ + b − yᵢ) × <u>xᵢ</u> <span>괄호 속을 a로 미분하면 xᵢ</span><br>⇒ ∂L/∂a = <sup>2</sup>⁄<sub>5</sub> Σ(ŷᵢ − yᵢ)<u>xᵢ</u></p>' +
        '<p><b>∂L/∂b</b> — a는 상수로 보고 b로만 미분합니다.<br>(axᵢ + b − yᵢ)² → 2(axᵢ + b − yᵢ) × <u>1</u> <span>괄호 속을 b로 미분하면 1</span><br>⇒ ∂L/∂b = <sup>2</sup>⁄<sub>5</sub> Σ(ŷᵢ − yᵢ)</p>' }), 784, 358, 472));
      const grA = V.arrow({ color: 'var(--blue)', len: 90, label: '−기울기', dir: () => { const g = M.grad(...V.cur); return [-g[0], -g[1]]; } });
      grA.show(false);
      V.setHiker(a, b);
      const cells = [];
      const field = (id, ans, label) => {
        const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': label, 'data-id': id });
        inp.value = S.hand[id] ?? '';
        const judge = () => {
          const v = num(inp.value), ok = Number.isFinite(v) && Math.abs(v - ans) <= 0.011;
          inp.classList.toggle('ok', ok); inp.classList.toggle('no', !ok && inp.value.trim() !== '');
          S.hand[id] = inp.value; store.set('s2:hand5', S.hand);
          return ok;
        };
        // 다음 칸으로: 이 칸 뒤에서 아직 맞히지 못한 첫 칸
        const next = () => { const i = cells.findIndex(c => c.inp === inp); cells.slice(i + 1).find(c => !c.ok())?.inp.focus({ preventScroll: true }); };
        inp.addEventListener('input', () => { if (judge()) { after(); next(); } else inp.classList.remove('no'); });
        inp.addEventListener('change', () => { judge(); after(); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { judge(); after(); next(); } });
        const c = { id, inp, judge, ok: () => Number.isFinite(num(inp.value)) && Math.abs(num(inp.value) - ans) <= 0.011 };
        cells.push(c);
        if (inp.value) judge();
        return inp;
      };
      // 표: 예측 → 오차 → 오차² (L에 씀) → 오차×x (∂L/∂a에 씀). 마지막 줄은 합
      const rows = HC.xs.map((x, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, String(x)), h('td', {}, String(HC.ys[i])),
        h('td', {}, field(`yh${i}`, HC.yhat[i], `${i + 1}일 예측값 ŷ`)), h('td', {}, field(`e${i}`, HC.err[i], `${i + 1}일 오차 ŷ − y`)),
        h('td', {}, field(`q${i}`, HC.err[i] ** 2, `${i + 1}일 오차의 제곱`)), h('td', {}, field(`x${i}`, HC.err[i] * x, `${i + 1}일 오차 곱하기 x`))));
      rows.push(h('tr', { class: 'sum' }, h('td', { colspan: '4' }, '합 Σ'),
        h('td', {}, field('se', HC.sumErr, '오차의 합 Σ(ŷ − y)')), h('td', {}, field('se2', HC.sumErr2, '오차 제곱의 합 Σ(ŷ − y)²')), h('td', {}, field('sex', HC.sumErrX, '오차 곱하기 x의 합 Σ(ŷ − y)x'))));
      // 식 줄: 합을 맞히면 □ 자리에 그 값이 들어간다
      const slot = id => h('span', { class: 'slot', 'data-sum': id }, '□');
      const eqs = [
        [[`L(${f(a, 0)}, ${b}) = `, h('sup', {}, '1'), '⁄', h('sub', {}, '5'), ' × Σ(ŷ − y)² = ', h('sup', {}, '1'), '⁄', h('sub', {}, '5'), ' × ', slot('se2'), ' ='], 'L', HC.L, 'L'],
        [['∂L/∂a = ', h('sup', {}, '2'), '⁄', h('sub', {}, '5'), ' × Σ(ŷ − y)x = ', h('sup', {}, '2'), '⁄', h('sub', {}, '5'), ' × ', slot('sex'), ' ='], 'ga', HC.ga, '∂L/∂a'],
        [['∂L/∂b = ', h('sup', {}, '2'), '⁄', h('sub', {}, '5'), ' × Σ(ŷ − y) = ', h('sup', {}, '2'), '⁄', h('sub', {}, '5'), ' × ', slot('se'), ' ='], 'gb', HC.gb, '∂L/∂b'],
        [[`다음 a = ${f(a, 0)} − ${eta} × `, slot('ga'), ' ='], 'na', HC.nextA, '다음 a'],
        [[`다음 b = ${b} − ${eta} × `, slot('gb'), ' ='], 'nb', HC.nextB, '다음 b'],
      ].map(([t, id, ans, name]) => [h('label', {}, ...t), field(id, ans, name)]);
      const sheet = place(h('div', { class: 'sheet' },
        h('h3', {}, `출발 (a, b) = (${f(a, 0)}, ${b}) · ŷ = ${f(a, 0)}x + ${b} · η = ${eta}`),
        h('table', {}, h('thead', {}, h('tr', {}, ['날', 'x', 'y', 'ŷ', 'ŷ − y', '(ŷ − y)²', '(ŷ − y)·x'].map(t => h('th', {}, t)))), h('tbody', {}, rows)),
        h('div', { class: 'eqs' }, eqs.flat()),
        h('p', { class: 'note' }, '맞는 값을 적으면 초록색이 되고 다음 칸으로 넘어갑니다. 수업용 가상 데이터 5일.')), 24, 76, 740);
      ov.append(sheet);
      const okAll = ids => ids.every(id => cells.find(c => c.id === id).ok());
      const tableIds = HC.xs.flatMap((_, i) => [`yh${i}`, `e${i}`, `q${i}`, `x${i}`]);
      let walked = false;
      async function after() {
        sheet.querySelectorAll('.slot').forEach(sp => {
          const c = cells.find(c2 => c2.id === sp.dataset.sum), ok = c.ok();
          sp.textContent = ok ? (num(c.inp.value) < 0 ? `(${f(num(c.inp.value), 1).replace(/\.0$/, '')})` : f(num(c.inp.value), 1).replace(/\.0$/, '')) : '□';
          sp.classList.toggle('on', ok);
        });
        if (okAll(['ga', 'gb'])) grA.show(true);
        if (!walked && okAll(['na', 'nb'])) {
          walked = true; busy = true; grA.show(false);
          const trail = [[a, b]];
          await tween(1000, t => { const e = ease(t); V.setHiker(a + (HC.nextA - a) * e, b + (HC.nextB - b) * e); });
          trail.push([HC.nextA, HC.nextB]); V.setTrail(trail, { numbered: false });
          busy = false; toast(`계산한 자리 (${f2(HC.nextA)}, ${f2(HC.nextB)})로 한 걸음!`);
        }
        ctx = () => ({ kind: 'h5', M, a, b, eta });
        panels();
        coach.check();
      }
      after();
      coach.start(st, [
        { text: '<p>날마다 <b>ŷ</b>, <b>ŷ − y</b>, <b>(ŷ − y)²</b>, <b>(ŷ − y)·x</b>를 차례로 적으세요.</p><p>맞으면 다음 칸으로 넘어갑니다.</p>', target: () => elPos(cells[0].inp), wait: () => okAll(tableIds) },
        { text: '<p>세 열의 <b>합 Σ</b>을 구하고, 아래 식으로 <b>L</b>과 두 편미분을 계산하세요.</p><p>풀이는 오른쪽 상자에 있습니다.</p>', target: () => elPos(cells.find(c => c.id === 'se').inp), wait: () => okAll(['se', 'se2', 'sex', 'L', 'ga', 'gb']), ok: '맞았습니다. 지도에 −기울기 화살표가 나타났습니다.' },
        { text: `<p>η = ${eta}로 다음 (a, b)를 구하세요. 맞히면 등산객이 걸어갑니다.</p>`, target: () => elPos(cells.find(c => c.id === 'na').inp), wait: () => okAll(['na', 'nb']), ok: () => `L이 ${f2(HC.L)} → ${f2(M.L(HC.nextA, HC.nextB))}로 줄었습니다.` },
        { final: true, text: '<p><b>④ 완료!</b> 이 계산을 정해진 횟수만큼 되풀이하는 것이 경사하강법입니다.</p>' },
      ], [784, 630, 472]);
    },
  },

  /* ---------- ⑤ 학습률로 내려가기 ---------- */
  {
    key: '5', mark: '⑤', short: '학습률', title: '학습률로 내려가기 · 안개 걷기',
    build(st) {
      if (!S.lr) newLr();
      const R = S.lr, M = R.M, N = M.steps;
      seg(24, 18, [
        { label: 'a 하나', items: [1, 2, 3].map(lv => ({ t: String(lv), v: `1d|${lv}`, aria: `a 하나 · ${G.LEVELS_1D[lv]}` })) },
        { label: 'a와 b', items: [1, 2, 3].map(lv => ({ t: String(lv), v: `2d|${lv}`, aria: `a와 b · ${LV2[lv]}` })) },
        { label: '', items: [{ t: '연습 산', v: 'h5|0' }] },
      ], v => v === `${S.kind}|${S.lvk}`, v => { const [kd, lv] = v.split('|'); S.kind = kd; S.lvk = +lv; store.set('s2:kind', kd); store.set('s2:lvk', +lv); newLr(); goStep(cur); });
      const box = { x: 24, y: 76, w: 730, h: 730 };
      const V = is1() ? makeCurve(scene, M, box) : makeMap(scene, M, box);
      // 학습률 손잡이: 값 목록 위를 끈다
      const tx0 = 800, tx1 = 1240, ty = 128, nE = G.ETAS.length - 1, ex = i => tx0 + ((tx1 - tx0) * i) / nE;
      svg('line', { x1: tx0, x2: tx1, y1: ty, y2: ty, stroke: 'var(--line)', 'stroke-width': 6, 'stroke-linecap': 'round' }, scene);
      G.ETAS.forEach((e, i) => svg('line', { x1: ex(i), x2: ex(i), y1: ty + 8, y2: ty + 14, stroke: 'var(--muted)' }, scene));
      [0.001, 0.01, 0.1, 1].forEach(e => text(scene, ex(G.ETAS.indexOf(e)), ty + 32, String(e), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 13 }));
      const etaT = text(scene, tx0, ty - 30, '', { class: 't-b', 'font-size': 20 });
      const hE = handle({ label: 'η', cls: 'small', aria: '학습률 η', min: 0, max: nE, step: 1, big: 3, value: G.ETAS.indexOf(R.eta), fmtv: i => `η = ${G.ETAS[i]}`,
        onChange: i => { R.eta = G.ETAS[Math.round(i)]; reset(); }, drag: ([qx]) => Math.round(((qx - tx0) / (tx1 - tx0)) * nE) });
      const b1 = fbtn('한 걸음', () => run(1), 784, 172, 110);
      const bN = fbtn(`${N}걸음 ▶`, () => run(N - (R.path.length - 1)), 904, 172, 140, { class: 'main' });
      const b0 = fbtn('처음으로', () => reset(), 1054, 172, 202);
      const bF = fbtn('안개 걷기', () => toggleFog(), 784, 226, 200, { 'aria-pressed': String(R.reveal) });
      const bL = fbtn('교과서 공식으로 한 번에', () => lsShot(), 994, 226, 262);
      bL.hidden = is1();
      const [mK, mL, mR] = meters(['걸음', '지금 손실', '손실 감소율'], 784, 282, 472, { row: true });
      const rp = makeRedPlot(scene, { x: 784, y: 362, w: 472, h: 150 });
      const lg = logbox(784, 522, 472, 120, `학습률 실험 기록 · ${N}걸음 뒤`, ['학습률 η', '감소율', '결과']);
      const say = text(scene, 784, 668, '', { class: 't-b', 'font-size': 16 });
          function setPos(p) { if (is1()) V.setHiker(p); else V.setHiker(p[0], p[1]); }
      function draw() {
        const p = R.path[R.path.length - 1], kk = R.path.length - 1, L = loss4(p), r = red4(p);
        setPos(p);
        V.setTrail(R.path, { numbered: R.path.length < 14 });
        if (is1()) V.setPreview(null);
        hE.at(ex(G.ETAS.indexOf(R.eta)), ty).set(G.ETAS.indexOf(R.eta));
        etaT.textContent = `학습률 η = ${R.eta}`;
        mK.textContent = `${kk} / ${N}`;
        mL.textContent = Number.isFinite(L) && L < 1e9 ? f2(L) : '∞';
        mR.textContent = R.boom ? '발산' : pctR(r);
        rp.set(R.path.map(red4), N);
        bF.textContent = R.reveal ? '안개 덮기' : '안개 걷기'; bF.setAttribute('aria-pressed', String(R.reveal));
        const hk = S.handRes[mKey(S.kind, S.lvk)];
        const rows = Object.entries(R.runs).map(([e, v]) => [+e, v]).sort((x2, y2) => x2[0] - y2[0]);
        lg.set([
          ...(hk != null && S.kind !== 'h5' ? [['손으로 고른 좌표', pct(hk), G.reductionLabel(hk).label]] : []),
          ...rows.map(([e, v]) => [String(e), pctR(v), G.reductionLabel(v).label]),
        ], rows.findIndex(x2 => x2[0] === R.eta) + (hk != null && S.kind !== 'h5' ? 1 : 0));
        ctx = () => ({ kind: is1() ? '1d' : S.kind, M, a: is1() ? p : p[0], b: is1() ? null : p[1], eta: R.eta });
        panels();
        coach.check();
      }
      function reset() { if (busy) return; R.path = [start4()]; R.boom = false; say.textContent = ''; draw(); }
      async function run(n) {
        if (busy || R.boom || n <= 0) return;
        busy = true;
        for (let i = 0; i < n; i++) {
          const p = R.path[R.path.length - 1];
          const q = is1() ? G.gdStep1(M, p, R.eta) : G.gdStep2(M, p[0], p[1], R.eta);
          const ms = n > 10 ? 160 : 380;
          const ok = await tween(ms, t => { const e = ease(t); setPos(is1() ? p + (q - p) * e : [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); });
          if (!ok) { busy = false; return; }
          R.path.push(q);
          const L = loss4(q);
          if (R.path.length - 1 === N) R.runs[R.eta] = red4(R.path[N]);
          if (!Number.isFinite(L) || L > 1e12 || R.path.length > 600) { R.boom = true; R.runs[R.eta] ??= -Infinity; break; }
          draw();
        }
        busy = false;
        draw();
        const kk = R.path.length - 1;
        if (R.boom) { say.textContent = '발산! 학습률이 너무 커서 반대편 비탈로 튀어 나갔습니다.'; V.shake(); }
        else if (red4(R.path[kk]) < -0.5) { say.textContent = '높아지고 있습니다. 반대편 비탈로 튀는 중입니다.'; V.shake(); }
        else if (kk === N) say.textContent = `${N}걸음 뒤 감소율 ${pct(R.runs[R.eta])} · ${G.reductionLabel(R.runs[R.eta]).label}`;
        coach.check();
      }
      async function toggleFog() { if (busy) return; R.reveal = !R.reveal; busy = true; await V.fog.set(!R.reveal, true); if (R.reveal) await V.showMin(true, !is1()); else V.showMin(false); busy = false; draw(); }
      async function lsShot() {
        if (busy || is1()) return;
        R.ls = true;
        if (!R.reveal) { R.reveal = true; busy = true; await V.fog.set(false, true); busy = false; }
        await V.showMin(true, true);
        say.textContent = `최소제곱법: a = ${f2(M.best.a)}, b = ${f2(M.best.b)} (Σ(x−x̄)(y−ȳ)/Σ(x−x̄)², ȳ − a·x̄)`;
        draw();
      }
      if (R.reveal) { V.fog.set(false); V.showMin(true); }
      draw();
      const runsOK = () => Object.values(R.runs).some(v => v >= 0.9);
      const runsBad = () => Object.values(R.runs).some(v => !Number.isFinite(v) || v < 0);
      coach.start(st, [
        { text: `<p>이제 좌표는 갱신식이 정합니다. <b>학습률 η</b>만 고르고 <b>${N}걸음 ▶</b>.</p>`, target: () => elPos(bN), wait: () => Object.keys(R.runs).length > 0 },
        { text: '<p>η를 바꿔 가며 <b>90% 이상</b> 내려가는 η와 <b>튀어 나가는</b> η를 모두 찾으세요.</p>', target: () => hE.pos(), wait: () => runsOK() && runsBad(), hint: 'η 손잡이를 오른쪽 끝(1 이상)으로 옮겨 보세요.', ok: '알맞은 η는 산의 가파르기에 따라 다릅니다.' },
        { text: '<p><b>안개 걷기</b>로 전체 지형과 발자국을 보세요.</p>', target: () => elPos(bF), wait: () => R.reveal },
        ...(is1() ? [] : [{ text: '<p><b>교과서 공식으로 한 번에</b>: 최소제곱법 해 ×와 도착점이 같은 곳인가요?</p>', target: () => elPos(bL), wait: () => R.ls, ok: '충분히 걸으면 경사하강법도 같은 바닥(×)에 닿습니다.' }]),
        { final: true, text: '<p><b>⑤ 완료!</b> 손실 → 기울기 → 갱신식. ⑥ 정리에서 오늘 활동을 확인 문제로 되짚어 봅니다.</p>' },
      ], [784, 684, 472]);
    },
  },

  /* ---------- ⑥ 정리 · 활동 정리 확인 문제 ---------- */
  {
    key: '6', mark: '⑥', short: '정리', title: '정리 · 활동을 확인 문제로',
    build(st) {
      if (!reviewBox) makeReview();
      const box = place(h('div', { class: 'wrapup' },
        h('p', { class: 'w-lead' }, '①~⑤에서 해 본 것을 되짚어 봅니다. 위 단계로 돌아가 다시 해 보며 풀어도 좋습니다.'),
        reviewBox), 24, 76, W - 48);
      ov.append(box);
      // 문제가 무대 높이보다 길면 무대를 늘린다(③처럼 아래로 스크롤)
      const grow = () => { if (box.isConnected && Math.abs(Math.max(H0, 76 + box.offsetHeight + 24) - H) > 1) sizeStage(Math.max(H0, 76 + box.offsetHeight + 24)); };
      grow();
      new ResizeObserver(grow).observe(box);   // 풀이 문장이 나타나 길어지면 무대도 늘린다
      ctx = () => ({ kind: 'h5', M: H5, a: HC.a, b: HC.b });
      panels();
    },
  },
];

/* ⑥ 정리 확인 문제: 한 번 만들어 두고 단계를 오가도 푼 상태를 유지한다(새로 고치면 빈 문제로) */
let reviewBox = null, review = null;
function makeReview() {
  reviewBox = h('div', { class: 'review' });
  review = Review(reviewBox, { items: REVIEW_ITEMS, onAll: () => markDone(STEPS.find(x => x.key === '6')) });
}

/* ================= 단계 이동 ================= */
let cur = 0;
let ctx = () => ({ kind: 'h5', M: H5, a: HC.a, b: HC.b });
const DONE = new Set(store.get('s2:steps', []));
function markDone(st) {
  if (DONE.has(st.key)) return;
  DONE.add(st.key);
  store.set('s2:steps', [...DONE]);
  renderStepper();
  toast(STEPS.every(x => DONE.has(x.key)) ? '모든 단계를 마쳤습니다!' : `${st.mark} ${st.short} 완료`);
}
function renderStepper() {
  const items = [];
  STEPS.forEach((st, i) => {
    const b = btn('', () => goStep(i), { class: DONE.has(st.key) ? 'done' : '', 'aria-current': i === cur ? 'step' : null, 'aria-label': `${st.mark} ${st.short}${DONE.has(st.key) ? ' (완료)' : ''}` });
    b.append(h('b', {}, st.mark), h('span', { class: 't' }, st.short));
    items.push(h('li', {}, b));
  });
  $('steps').replaceChildren(...items);
}
function sizeStage(hh) {
  H = hh;
  [scene, guide].forEach(s => { s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('height', H); });
  stg.style.height = `${H}px`;
  fit();
}
function goStep(n) {
  gen++; busy = false;
  cur = n;
  const st = STEPS[n];
  sizeStage(st.h || H0);
  scene.replaceChildren(); guide.replaceChildren(); ov.replaceChildren(); coach.reset();
  scene.setAttribute('aria-label', `${st.mark} ${st.title} 실험 화면`);
  chips(st);
  renderStepper();
  st.build(st);
  store.set('s2:step', st.key);
  history.replaceState(null, '', `#${st.key}`);
}

/* ================= 무대 아래: 틀 띠 · 수식 · 시트 (정리 확인 문제는 ⑥ 단계) ================= */
FrameStrip($('frameStrip'), { active: ['손실', '최적화'] });
sessionNav($('nav'), 2);
const REVIEW_ITEMS = [
  { q: '① 그릇 모양 산(레벨 1·2)에서 발밑 기울기 E′(a)의 절댓값이 클수록, 다음 걸음은 어떻게 고르는 것이 좋을까요?', choices: [
    { t: '바닥에서 멀리 있다는 뜻이므로 기울기 반대쪽으로 더 크게 걷는다.', ok: true, fb: '맞습니다. 그릇 모양에서는 E′(a)가 바닥까지의 거리에 비례합니다. 그래서 갱신식 a ← a − η·E′(a)는 기울기가 클수록 크게 움직입니다.' },
    { t: '가파른 곳은 위험하므로 기울기와 상관없이 아주 조금만 걷는다.', fb: '기울기가 크면 바닥이 멀다는 뜻입니다. 조금씩만 걸으면 정해진 걸음 안에 내려가지 못합니다.' },
    { t: '기울기와 같은 쪽으로 크게 걷는다.', fb: '기울기와 같은 쪽은 오르막입니다.' },
  ] },
  { q: '② 두 방향 산의 레벨 3(좁은 골짜기)에서 바닥을 찾기 어려운 까닭은 무엇일까요?', choices: [
    { t: '한 방향은 아주 가파르고 다른 방향은 완만해서, 기울기 반대 방향이 바닥을 똑바로 가리키지 않는다.', ok: true, fb: '맞습니다. 등고선이 길쭉하면 가장 가파른 내리막이 골짜기를 가로질러 지그재그로 움직이기 쉽습니다.' },
    { t: '골짜기가 두 개라서 작은 골짜기에 갇힌다.', fb: '직선 ŷ = ax + b의 손실 L(a, b)는 바닥이 하나뿐인 그릇 모양입니다.' },
    { t: '바닥이 없어서 끝없이 내려간다.', fb: '손실은 0보다 작아질 수 없으므로 바닥이 있습니다. 안개를 걷은 등고선 모양을 떠올려 보세요.' },
  ] },
  { q: '③ 기울기 반대 방향과 90° 어긋난 방향으로 한 걸음 걸으면 높이는 어떻게 될까요?', choices: [
    { t: '거의 변하지 않는다. 등고선을 따라 걷는 셈이다.', ok: true, fb: '맞습니다. 방향별 변화율 ∇L·(cos θ, sin θ) = |∇L| cos 90° = 0입니다.' },
    { t: '가장 빨리 내려간다.', fb: '가장 빨리 내려가는 것은 기울기 반대 방향(사잇각 180°)입니다.' },
    { t: '가장 빨리 올라간다.', fb: '가장 빨리 올라가는 것은 기울기 방향(사잇각 0°)입니다.' },
  ] },
  { q: '⑤ 연습 산(5일)에서 (−5, 50)을 출발해 학습률 η = 0.1로 걸으면 어떻게 될까요?', choices: [
    { t: '바닥을 지나쳐 반대편 비탈로 튀며 손실이 오히려 커진다.', ok: true, fb: '맞습니다. 첫걸음에 L이 13.8에서 17.56으로 커집니다. 이 산은 η가 약 0.084보다 작아야 바닥으로 모입니다.' },
    { t: 'η = 0.05보다 두 배 빨리 바닥에 닿는다.', fb: '보폭을 두 배로 늘리면 골짜기를 건너뛸 수 있습니다. ⑤에서 연습 산을 골라 η = 0.1로 실행해 보세요.' },
    { t: '아주 천천히 내려간다.', fb: '천천히 내려가는 것은 학습률이 너무 작을 때입니다.' },
  ] },
  { q: '⑤ 안개를 걷고 [교과서 공식으로 한 번에]를 누르면 연습 산의 바닥이 보입니다. 최소제곱법으로 구한 바닥의 a는 얼마일까요?', answer: -6, fb: '맞습니다. a = Σ(x − x̄)(y − ȳ) ÷ Σ(x − x̄)² = −60 ÷ 10 = −6, b = 38 − (−6) × 3 = 56. 경사하강법이 도착하는 곳과 같습니다.', hint: 'x̄ = 3, ȳ = 38. Σ(x − x̄)(y − ȳ)와 Σ(x − x̄)²를 구해 나눠 보세요.' },
];
const pp = v => (v < 0 ? `(${f2(v)})` : f2(v));
const sgnT = v => (v < 0 ? `- ${f2(-v)}` : `+ ${f2(v)}`);
function linLines(M, a, b, { theta, eta } = {}) {
  const [ga, gb] = M.grad(a, b), out = [
    `\\hat y = ax + b = ${f2(a)}x ${sgnT(b)}`,
    `L(a,b) = \\frac{1}{n}\\sum_{i=1}^{n}(ax_i + b - y_i)^2 = ${f2(M.L(a, b))}`,
    `\\frac{\\partial L}{\\partial a} = \\frac{2}{n}\\sum(\\hat y_i - y_i)\\,x_i = ${f2(ga)}, \\qquad \\frac{\\partial L}{\\partial b} = \\frac{2}{n}\\sum(\\hat y_i - y_i) = ${f2(gb)}`,
  ];
  if (theta != null) {
    const t = (theta * Math.PI) / 180;
    out.push(`D(\\theta) = \\frac{\\partial L}{\\partial a}\\cos\\theta + \\frac{\\partial L}{\\partial b}\\sin\\theta = ${pp(ga)}\\cos ${theta}^\\circ + ${pp(gb)}\\sin ${theta}^\\circ = ${f2(G.directional([ga, gb], t))}`);
    out.push('D(\\theta) = \\nabla L \\cdot (\\cos\\theta, \\sin\\theta) = |\\nabla L|\\cos(\\text{사잇각}) \\;\\Rightarrow\\; \\text{사잇각 } 180^\\circ \\text{에서 가장 작다}');
  }
  if (eta != null) {
    out.push(`a \\leftarrow a - \\eta\\frac{\\partial L}{\\partial a} = ${f2(a)} - ${eta}\\times${pp(ga)} = ${f2(a - eta * ga)}`);
    out.push(`b \\leftarrow b - \\eta\\frac{\\partial L}{\\partial b} = ${f2(b)} - ${eta}\\times${pp(gb)} = ${f2(b - eta * gb)}`);
  }
  return out;
}
const formula = FormulaPanel($('panel-formula'), {
  lines: () => {
    const c = ctx();
    if (c.kind === '1d') {
      const g = c.M.dE(c.a), out = [
        ...(c.M.days ? [
          `\\hat y = ax + b_0 = ${f2(c.a)}x + ${c.M.b0} \\quad (b_0 = ${c.M.b0}\\text{ 고정, } ${c.M.days.length}\\text{일})`,
          `E(a) = \\frac{1}{n}\\sum(ax_i + b_0 - y_i)^2 = ${f2(c.M.E(c.a))}, \\qquad E'(a) = \\frac{2}{n}\\sum(\\hat y_i - y_i)\\,x_i`,
        ] : []),
        `\\text{지금 위치 } a = ${f2(c.a)}, \\qquad \\text{발밑 기울기 } E'(a) = ${f2(g)}`,
        `E'(a) ${g < 0 ? '<' : '>'} 0 \\;\\Rightarrow\\; a\\text{를 ${g < 0 ? '키우는' : '줄이는'} 쪽이 내리막}`,
      ];
      if (c.eta != null) out.push(`a \\leftarrow a - \\eta E'(a) = ${f2(c.a)} - ${c.eta}\\times${pp(g)} = ${f2(c.a - c.eta * g)}`);
      return out;
    }
    return linLines(c.M, c.a, c.b, { theta: c.theta, eta: c.eta });
  },
});
const FORM = [];
const sheet = SheetPanel($('panel-sheet'), {
  filename: '02-linear.csv',
  columns: [
    { key: 'x', label: '풍속 x', digits: 1 }, { key: 'y', label: 'PM2.5 y', digits: 0 }, { key: 'yh', label: '예측 ŷ', digits: 2 },
    { key: 'e', label: '오차 ŷ−y', digits: 2 }, { key: 'e2', label: '오차²', digits: 2 }, { key: 'ex', label: '오차×x', digits: 2 },
  ],
  rows: () => {
    let c = ctx();
    if (c.kind === '1d') c = c.M.days ? { M: { xs: c.M.days.map(r => r.wind), ys: c.M.days.map(r => r.pm) }, a: c.a, b: c.M.b0 } : { M: H5, a: HC.a, b: HC.b };
    const { M, a, b } = c, n = M.xs.length;
    FORM.length = 0;
    FORM.push(`H1 = a (${f2(a)}),  H2 = b (${f2(b)})`, 'C2 (예측):   =$H$1*A2+$H$2', 'D2 (오차):   =C2-B2', 'E2 (오차²):  =D2^2', 'F2 (오차×x): =D2*A2',
      `L(a,b):      =AVERAGE(E2:E${n + 1})`, `∂L/∂a:       =2*AVERAGE(F2:F${n + 1})`, `∂L/∂b:       =2*AVERAGE(D2:D${n + 1})`);
    return M.xs.map((x, i) => { const yh = a * x + b, e = yh - M.ys[i]; return { x, y: M.ys[i], yh, e, e2: e * e, ex: e * x }; });
  },
  formulas: FORM,
});
Tabs($('tabs'));
let panelQ = 0;
function panels() { cancelAnimationFrame(panelQ); panelQ = requestAnimationFrame(() => { formula.update(); sheet.update(); }); }

/* ================= 산 고르기 · 기록 지우기 ================= */
function seedInfo() { $('seedInfo').textContent = S.room.trim() ? `방 「${S.room.trim().toUpperCase()}」의 산` : S.seed; }
$('room').value = S.room;
$('room').addEventListener('change', () => { S.room = $('room').value; store.set('s2:room', S.room); seedInfo(); resetAll(); goStep(cur); toast('방 코드에 맞는 산으로 바꿨습니다.'); });
$('newMount').addEventListener('click', () => {
  S.room = ''; $('room').value = ''; store.set('s2:room', '');
  S.seed = '산-' + (1000 + Math.floor(Math.random() * 9000)); store.set('s2:seed', S.seed);
  seedInfo(); resetAll(); goStep(cur); toast(`새 산: ${S.seed}`);
});
$('resetBtn').addEventListener('click', () => {
  if (!confirm('이 브라우저에 저장된 완료 표시와 손계산 기록을 모두 지울까요?')) return;
  DONE.clear(); S.hand = {};
  store.set('s2:steps', []); store.set('s2:hand5', {});
  reviewBox = null;
  newPr(); goStep(cur); toast('기록을 지웠습니다.');
});

/* ================= 시작 ================= */
addEventListener('resize', () => { fit(); coach.place(); });
addEventListener('hashchange', () => { const i = STEPS.findIndex(st => `#${st.key}` === location.hash); if (i >= 0 && i !== cur) goStep(i); });
new ResizeObserver(() => { fit(); coach.place(); }).observe($('top'));
onThemeChange(() => goStep(cur));
seedInfo();
resetAll();
fit();
const fromHash = STEPS.findIndex(st => `#${st.key}` === location.hash);
const fromStore = STEPS.findIndex(st => st.key === store.get('s2:step', '1'));
goStep(fromHash >= 0 ? fromHash : Math.max(0, fromStore));
document.getElementById('boot').remove();   // 무대가 그려졌으면 안내를 지운다
