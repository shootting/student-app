/* 3~6차시 단계 카드 페이지 공용 부품 (2026-12-06 결정, assets/steps.css와 짝).
 * 페이지 = 맨 위 짧은 설명 + Step 카드(설명 → 이렇게 해 보세요 → 그림·조작 → 왜 그럴까? → 확인) + 정리 확인 문제 + 손계산.
 * 그림은 SVG를 직접 그리고, 조작은 슬라이더·버튼(키보드 겸용)으로 한다. 저장은 localStorage(없어도 작동). */
import { store, fmt, FrameStrip, sessionNav } from './common.js';

export { store };

/* ================= 숫자 ================= */
export const f = (v, d = 2) => fmt(v, d).replace('-', '−');
export const f1 = v => f(v, 1), f2 = v => f(v, 2), f3 = v => f(v, 3);
export const pct = (r, d = 0) => (Number.isFinite(r) ? `${f(r * 100, d)}%` : '–');
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** 입력 읽기: 소수, 음수 기호(−), 분수(5/6)를 받는다 */
export const num = s => {
  const t = String(s).trim().replace(',', '.').replace(/−/g, '-');
  const m = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
  return m ? +m[1] / +m[2] : t === '' ? NaN : Number(t);
};
/** 분수 문자열 (약분) */
export function frac(p, q) {
  const g = (a, b) => (b ? g(b, a % b) : Math.abs(a)), d = g(p, q) || 1;
  return q / d === 1 ? String(p / d) : `${p / d}/${q / d}`;
}

/* ================= 요소 ================= */
export function h(name, attrs = {}, ...kids) {
  const e = document.createElement(name);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;   // 페이지가 직접 쓴 문장만 넣는다
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach(c => c != null && e.append(c instanceof Node ? c : String(c)));
  return e;
}
export const $ = id => document.getElementById(id);
export const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', ...attrs, onclick }, label);
const NS = 'http://www.w3.org/2000/svg';
export function setA(e, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if ((k === 'fill' || k === 'stroke') && /var\(|color-mix\(/.test(String(v))) e.style.setProperty(k, v);
    else e.setAttribute(k, typeof v === 'number' ? +v.toFixed(2) : v);
  }
  return e;
}
export const svg = (name, attrs = {}, parent) => { const e = setA(document.createElementNS(NS, name), attrs); parent?.append(e); return e; };
export function text(parent, x, y, s, attrs = {}) { const t = svg('text', { x, y, 'font-size': 17, ...attrs }, parent); t.textContent = s; return t; }
/** SVG를 비우고 viewBox를 정한다 */
export function canvas(id, w, hh) { const s = $(id); s.replaceChildren(); setA(s, { viewBox: `0 0 ${w} ${hh}` }); return s; }

/** 좌표 평면: 데이터 범위 → 그림 좌표. axes()로 눈금과 이름을 그린다 */
export function plane(parent, { l, r, t, b }, { x0, x1, y0, y1 }) {
  const X = x => l + ((x - x0) / (x1 - x0)) * (r - l), Y = y => b - ((y - y0) / (y1 - y0)) * (b - t);
  const g = svg('g', {}, parent);
  return {
    X, Y, g, box: { l, r, t, b },
    axes({ xt = [], yt = [], xl = '', yl = '', grid = true, xf = String, yf = String } = {}) {
      if (grid) yt.forEach(v => svg('line', { x1: l, x2: r, y1: Y(v), y2: Y(v), stroke: 'var(--line)', 'stroke-width': 1 }, g));
      svg('line', { x1: l, x2: r, y1: b, y2: b, stroke: 'var(--muted)', 'stroke-width': 1.5 }, g);
      svg('line', { x1: l, x2: l, y1: t, y2: b, stroke: 'var(--muted)', 'stroke-width': 1.5 }, g);
      xt.forEach(v => text(g, X(v), b + 22, xf(v), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }));
      yt.forEach(v => text(g, l - 8, Y(v) + 5, yf(v), { 'text-anchor': 'end', class: 't-muted', 'font-size': 15 }));
      if (xl) text(g, r, b + 44, xl, { 'text-anchor': 'end', class: 't-b', 'font-size': 16 });
      if (yl) text(g, l, t - 12, yl, { class: 't-b', 'font-size': 16 });
      return this;
    },
  };
}
/** 함수 그래프 path d */
export function curveD(fn, X, Y, lo, hi, n = 160, ylo = -1e9, yhi = 1e9) {
  let d = '', pen = false;
  for (let i = 0; i <= n; i++) {
    const x = lo + ((hi - lo) * i) / n, y = fn(x);
    if (!Number.isFinite(y) || y < ylo || y > yhi) { pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`; pen = true;
  }
  return d;
}

/* ================= 수식 (KaTeX, 없으면 글자) ================= */
export function tex(el, latex, display = true) {
  if (!el) return;
  if (window.katex) { try { window.katex.render(latex, el, { throwOnError: false, displayMode: display }); return; } catch { /* 아래로 */ } }
  el.textContent = latex;
}

/* ================= 움직임 ================= */
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export function tween(ms, frame) {
  if (REDUCED) { frame(1); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const f0 = now => { const k = Math.min(1, (now - t0) / ms); frame(k); if (k < 1) requestAnimationFrame(f0); else res(); };
    requestAnimationFrame(f0);
  });
}
export function toast(msg) {
  const t = $('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ================= 슬라이더 (라벨·값·키보드) ================= */
export function slider(root, { label, min, max, step = 0.1, value, show = v => f(v, 1), onInput }) {
  const id = `sl-${Math.random().toString(36).slice(2, 8)}`;
  const inp = h('input', { type: 'range', id, min, max, step, value });
  const out = h('output', { for: id });
  const upd = () => { out.textContent = show(+inp.value); };
  inp.addEventListener('input', () => { upd(); onInput?.(+inp.value); });
  root.append(h('div', { class: 'slider' }, h('label', { class: 'lbl', for: id }, h('span', {}, label), out), inp));
  upd();
  return { get value() { return +inp.value; }, set(v) { inp.value = v; upd(); }, inp };
}
/** 고르기 버튼 묶음 (하나만 눌림) */
export function choice(root, items, { value, onPick, label = '' }) {
  const box = h('div', { class: 'btns', role: 'group', 'aria-label': label });
  const bs = items.map(it => btn(it.t, () => { set(it.v); onPick(it.v); }, { 'aria-pressed': 'false' }));
  const set = v => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(items[i].v === v)));
  box.append(...bs); root.append(box); set(value);
  return { set };
}
/** 이름–값 칸 묶음. set(이름, 값) */
export function numbers(root, names) {
  const box = h('div', { class: 'nums' }), vals = {};
  names.forEach(n => { const v = h('strong', {}, '–'); vals[n] = v; box.append(h('div', {}, h('span', {}, n), v)); });
  root.append(box);
  return { set(n, s) { vals[n].textContent = s; }, box };
}

/* ================= 진행: 단계별 완료 표시 ================= */
let PREFIX = 's';
const done = () => new Set(store.get(`${PREFIX}:done`, []));
export function markDone(stepId) {
  const d = done(); if (d.has(stepId)) return;
  d.add(stepId); store.set(`${PREFIX}:done`, [...d]); paintNav();
}
function paintNav() {
  const d = done();
  document.querySelectorAll('[data-step-link]').forEach(a => a.classList.toggle('done', d.has(a.dataset.stepLink)));
}

/* ================= 확인 문제 =================
 * 고르기: { q, choices: [{ t, ok, fb }] }  /  숫자: { q, answer, tol, unit, fb, hint }
 * 페이지를 다시 열면 늘 빈 문제로 시작한다(답이 미리 체크되어 보이지 않게). 단계 완료 표시(머리줄 ✓)는 남는다.
 * 보기 순서는 문제 글로 정한 순서로 섞는다(정답이 늘 첫째가 되지 않게, 다시 열어도 같은 순서). */
const seedOf = s => { let x = 2166136261; for (const ch of String(s)) x = Math.imul(x ^ ch.codePointAt(0), 16777619); return x >>> 0; };
function shuffled(items, seed) {
  let x = seed || 1;
  const r = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  if (out.length > 1 && out[0].ok) out.push(out.shift());   // 정답이 첫째면 맨 뒤로
  return out;
}
export function Check(root, { q, choices, answer, tol = 0.011, unit = '', fb = '', hint = '다시 생각해 보세요.', step, tag = '', onOk }) {
  const fbEl = h('p', { class: 'fb', 'aria-live': 'polite' });
  const win = msg => { fbEl.className = 'fb ok'; fbEl.innerHTML = msg; if (step) markDone(step); onOk?.(); };
  root.replaceChildren(h('p', { class: tag ? 'q plain' : 'q' }, tag ? h('b', { class: 'qtag' }, tag) : null, h('span', { html: q })));
  if (choices) {
    const opts = h('div', { class: 'opts' });
    shuffled(choices, seedOf(q)).forEach(c => opts.append(btn(c.t, e => {
      const b = e.currentTarget;
      if (c.ok) { [...opts.children].forEach(x => x.classList.remove('no')); b.classList.add('ok'); win(c.fb || '맞습니다.'); }
      else { b.classList.add('no'); fbEl.className = 'fb no'; fbEl.innerHTML = c.fb || hint; }
    })));
    root.append(opts);
  } else {
    const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': '답' });
    const go = () => { const v = num(inp.value); if (Number.isFinite(v) && Math.abs(v - answer) <= tol) { inp.classList.add('ok'); win(fb || '맞습니다.'); } else { inp.classList.remove('ok'); fbEl.className = 'fb no'; fbEl.innerHTML = hint; } };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    root.append(h('div', { class: 'ans' }, inp, unit ? h('span', {}, unit) : null, btn('확인', go, { class: 'main' })));
  }
  root.append(fbEl);
}

/** 정리 확인 문제: 마지막 Step 아래에서 활동 전체를 되짚는 문제 묶음. 모두 맞히면 onAll() */
export function Review(root, { items, step, onAll }) {
  const ok = new Set(), msg = h('p', { class: 'done-msg', 'aria-live': 'polite' });
  root.replaceChildren(...items.map((it, i) => {
    const box = h('div', { class: 'check' });
    Check(box, { ...it, tag: `정리 ${i + 1}`, onOk: () => {
      ok.add(i);
      if (ok.size === items.length) { msg.textContent = '정리 문제를 모두 풀었습니다!'; if (step) markDone(step); onAll?.(); }
    } });
    return box;
  }), msg);
  return { items, report: () => items.map((_, i) => ok.has(i)) };
}

/* ================= 손계산 칸: 맞으면 초록, 다음 빈칸으로 자동 이동 ================= */
export function CalcFields(key, { onChange } = {}) {
  const saved = store.get(key, {}), cells = [];
  const okOf = c => { const v = num(c.inp.value); return Number.isFinite(v) && Math.abs(v - c.ans) <= c.tol; };
  const api = {
    field(id, ans, label, tol = 0.011) {
      const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': label });
      inp.value = saved[id] ?? '';
      const c = { id, inp, ans, tol }; cells.push(c);
      const judge = () => { const ok = okOf(c); inp.classList.toggle('ok', ok); inp.classList.toggle('no', !ok && inp.value.trim() !== ''); saved[id] = inp.value; store.set(key, saved); return ok; };
      const next = () => cells.slice(cells.indexOf(c) + 1).find(x => !okOf(x))?.inp.focus();
      inp.addEventListener('input', () => { if (judge()) { onChange?.(); next(); } else inp.classList.remove('no'); });
      inp.addEventListener('change', () => { judge(); onChange?.(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { judge(); onChange?.(); next(); } });
      if (inp.value) queueMicrotask(judge);
      return inp;
    },
    ok: id => okOf(cells.find(c => c.id === id)),
    allOk: () => cells.every(okOf),
    report: () => Object.fromEntries(cells.filter(c => c.inp.value.trim() !== '').map(c => [c.id, okOf(c)])),
    clear: () => { cells.forEach(c => { c.inp.value = ''; c.inp.classList.remove('ok', 'no'); }); store.set(key, {}); },
  };
  return api;
}

/* ================= 결과 코드 (저장소가 없을 때, CLAUDE.md §4.1) ================= */
export function encodeResult(prefix, obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
  return `${prefix}:${btoa(bin)}`;
}
export function decodeResult(code) {
  const m = /^(AIM\d):(.+)$/.exec(String(code).trim());
  if (!m) return null;
  const bin = atob(m[2]), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return { prefix: m[1], data: JSON.parse(new TextDecoder().decode(bytes)) };
}
export function ResultCode(root, { prefix, payload }) {
  const nick = h('input', { maxlength: 16, placeholder: '닉네임 (번호나 별명)', 'aria-label': '닉네임', autocomplete: 'off' });
  const room = h('input', { maxlength: 16, placeholder: '방 코드 (선택)', 'aria-label': '방 코드', autocomplete: 'off' });
  nick.value = store.get('nick', ''); room.value = store.get('room', '');
  const out = h('textarea', { rows: 3, readonly: true, 'aria-label': '결과 코드' });
  const msg = h('span', { class: 'muted small', 'aria-live': 'polite' });
  const copyB = btn('코드 복사', async () => {
    try { await navigator.clipboard.writeText(out.value); msg.textContent = '복사했습니다. 강사에게 보내 주세요.'; }
    catch { out.select(); msg.textContent = '복사가 막혀 있습니다. 코드를 길게 눌러 복사하세요.'; }
  });
  const make = () => {
    store.set('nick', nick.value.trim()); store.set('room', room.value.trim());
    out.value = encodeResult(prefix, { nick: nick.value.trim().slice(0, 16), room: room.value.trim().toUpperCase().slice(0, 16), at: new Date().toISOString().slice(0, 16), steps: [...done()], ...payload() });
    out.hidden = false; copyB.hidden = false; msg.textContent = '';
  };
  out.hidden = true; copyB.hidden = true;
  root.replaceChildren(h('div', { class: 'rc' },
    h('h3', {}, '결과 보내기'),
    h('p', { class: 'muted small' }, '결과를 코드로 만들어 강사에게 보냅니다. 이름 대신 닉네임을 씁니다.'),
    h('div', { class: 'row' }, nick, room, btn('결과 코드 만들기', make, { class: 'main' })),
    out, h('div', { class: 'row' }, copyB, msg)));
}

/* ================= 페이지 시작 =================
 * 머리줄의 단계 이동 칩, 맨 위 단계 지도, 틀 띠, 정리 확인 문제, 이전/다음, 기록 지우기 */
let REVIEW = null;
export const reviewReport = () => REVIEW?.report() ?? [];
export function initPage({ n, prefix, frame, withEval = false, review }) {
  PREFIX = prefix;
  $('boot')?.remove();
  FrameStrip($('frameStrip'), { active: frame, withEval });
  const steps = [...document.querySelectorAll('section.step')];
  const label = s => s.querySelector('h2 .no')?.textContent ?? '';
  const name = s => s.dataset.name || s.querySelector('h2')?.textContent.replace(label(s), '').trim();
  $('stepNav').replaceChildren(...steps.map(s => h('a', { href: `#${s.id}`, 'data-step-link': s.id }, label(s) || name(s))));
  $('heroMap')?.replaceChildren(...steps.filter(s => label(s).startsWith('Step')).map(s => h('a', { href: `#${s.id}` }, h('span', {}, label(s)), h('b', {}, name(s)))));
  if (review) REVIEW = Review($('review'), { items: review, step: 'wrap' });
  sessionNav($('nav'), n);
  $('resetBtn')?.addEventListener('click', () => {
    try { Object.keys(localStorage).filter(k => k.startsWith(`aimath:${prefix}:`)).forEach(k => localStorage.removeItem(k)); } catch { /* 무시 */ }
    location.hash = ''; location.reload();
  });
  fitLayout();
  paintNav();
  if (location.hash) requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
}

/* ================= 한 화면 배치 (2026-12-06) =================
 * Step 카드 하나가 화면 한 장에 들어가게: 왼쪽 그림, 오른쪽 [해 보기 | 왜 그럴까? | 확인] 탭.
 * 손계산은 첫 표를 왼쪽, 나머지를 오른쪽에 둔다. 그림 높이는 (화면 높이 − 머리줄 − 카드 머리)에 맞춘다. */
let tabSeq = 0;
function fitLayout() {
  document.querySelectorAll('section.step').forEach(sec => {
    const kids = [...sec.children].filter(c => !c.matches('h2, .lead'));
    const sim = kids.find(c => c.matches('.sim'));
    if (sim) {
      const fig = sim.querySelector('.fig'), side = sim.querySelector('.side');
      const doPane = [], whyPane = [], chkPane = [];
      kids.forEach(c => {
        if (c === sim) { if (side) doPane.push(side); }
        else if (c.matches('.why, .more')) whyPane.push(c);
        else if (c.matches('.check')) chkPane.push(c);
        else doPane.push(c);
      });
      const tabs = [['해 보기', doPane], ['왜 그럴까?', whyPane], ['확인', chkPane]].filter(([, p]) => p.length);
      const bar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': '이 단계에서 할 일' });
      const panes = tabs.map(([label, els], i) => {
        const pid = `pane${++tabSeq}`;
        const pane = h('div', { class: 'pane', id: pid, role: 'tabpanel' }, ...els);
        const btn = h('button', { type: 'button', role: 'tab', 'aria-controls': pid }, label);
        btn.addEventListener('click', () => pick(i));
        btn.addEventListener('keydown', e => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault(); const j = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; pick(j); bar.children[j].focus();
        });
        bar.append(btn);
        if (label === '확인') {
          const mark = () => btn.classList.toggle('done', !!pane.querySelector('.fb.ok, button.ok'));
          new MutationObserver(mark).observe(pane, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); mark();
        }
        return pane;
      });
      const pick = i => panes.forEach((p, k) => { p.hidden = k !== i; bar.children[k].setAttribute('aria-selected', k === i); bar.children[k].tabIndex = k === i ? 0 : -1; });
      pick(0);
      const panel = h('div', { class: 'panel' }, bar, ...panes);
      sim.replaceWith(h('div', { class: 'fit-body' + (fig ? '' : ' nofig') }, ...(fig ? [h('div', { class: 'fit-fig' }, fig)] : []), panel));
      sec.classList.add('fit');
    } else {
      const wraps = kids.filter(c => c.matches('.calc-wrap'));
      if (!wraps.length) return;
      const first = wraps[0], rest = kids.filter(c => c !== first && !c.matches('.given'));
      const spot = document.createComment('calc'); first.before(spot);
      spot.replaceWith(h('div', { class: 'fit-calc' }, h('div', {}, ...kids.filter(c => c.matches('.given')), first), h('div', {}, ...rest)));
      sec.classList.add('fit', 'calc-fit');
    }
  });
  const size = () => {
    const top = document.querySelector('.top')?.offsetHeight ?? 0, avail = innerHeight - top;
    document.documentElement.style.setProperty('--avail', `${avail}px`);
    document.documentElement.style.setProperty('--topH', `${top}px`);
    document.querySelectorAll('section.step.fit').forEach(sec => {
      const body = sec.querySelector('.fit-body, .fit-calc'); if (!body) return;
      const pb = parseFloat(getComputedStyle(sec).paddingBottom) || 0;
      sec.style.setProperty('--figH', `${Math.max(260, avail - (body.getBoundingClientRect().top - sec.getBoundingClientRect().top) - pb - 6)}px`);
      const svg = sec.querySelector('.fit-fig svg'), vb = svg?.viewBox?.baseVal;
      if (vb?.width) sec.style.setProperty('--ar', (vb.width / vb.height).toFixed(4));
    });
  };
  size();
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(size, 100); });
}
