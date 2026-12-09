// 공통 컴포넌트 (CLAUDE.md §6). 빌드 없이 ES 모듈로 불러 쓴다.
// 사용: import { FrameStrip, Slider, ... } from '../../assets/common.js';

/* ---------- 저장: localStorage가 막혀도 작동 ---------- */
const PREFIX = 'aimath:';
export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v === null ? fallback : JSON.parse(v);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* 저장 불가: 무시 */ }
  },
};

/* ---------- 작은 도구 ---------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}
/** 소수 자리 고정 표기. -0 은 0 으로 */
export function fmt(v, d = 2) {
  if (!Number.isFinite(v)) return '∞';
  const s = v.toFixed(d);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}
/** 다크 모드 전환 시 캔버스 다시 그리기 */
export function onThemeChange(fn) {
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
}
/** CSS 변수 값 읽기 (캔버스 색) */
export const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/* ---------- FrameStrip: 데이터 → 모델 → 손실 → 최적화 (→ 평가) ---------- */
const FRAME = ['데이터', '모델', '손실', '최적화', '평가'];
export function FrameStrip(root, { active = [], withEval = false } = {}) {
  const steps = withEval ? FRAME : FRAME.slice(0, 4);
  const on = new Set([].concat(active));
  root.replaceChildren(el('ol', { class: 'frame-strip', 'aria-label': '데이터에서 최적화까지의 틀' },
    steps.flatMap((s, i) => [
      i ? el('li', { class: 'arrow', 'aria-hidden': 'true' }, '→') : null,
      el('li', { class: on.has(s) ? 'on' : '', 'aria-current': on.has(s) ? 'step' : null }, s),
    ])));
}

/* ---------- Slider: 라벨·현재 값·단위. values 를 주면 비선형 값 목록 ---------- */
export function Slider(root, { label, min = 0, max = 1, step = 0.01, value, values, unit = '', digits = 2, onInput } = {}) {
  const id = 'sl-' + Math.random().toString(36).slice(2, 8);
  const list = values ? values.slice() : null;
  const input = el('input', {
    type: 'range', id,
    min: list ? 0 : min, max: list ? list.length - 1 : max, step: list ? 1 : step,
    value: list ? Math.max(0, list.indexOf(value)) : value ?? min,
  });
  const out = el('output', { for: id });
  const get = () => (list ? list[+input.value] : +input.value);
  const show = () => { out.textContent = fmt(get(), digits) + (unit ? ' ' + unit : ''); };
  input.addEventListener('input', () => { show(); onInput?.(get()); });
  root.replaceChildren(el('div', { class: 'slider' },
    el('label', { class: 'lbl', for: id }, el('span', {}, label), out), input));
  show();
  return {
    get value() { return get(); },
    set value(v) { input.value = list ? Math.max(0, list.indexOf(v)) : v; show(); },
    input,
  };
}

/* ---------- Readout: 큰 숫자 결과 ---------- */
export function Readout(root, { label, digits = 2, unit = '' } = {}) {
  const b = el('b', {}, '–');
  root.replaceChildren(el('div', { class: 'readout', 'aria-live': 'polite' }, el('span', {}, label), b));
  return { set(v) { b.textContent = (typeof v === 'number' ? fmt(v, digits) : v) + (unit ? ' ' + unit : ''); } };
}

/* ---------- MissionList: 체크 가능한 탐구 과제, 완료 상태 저장 ---------- */
export function MissionList(root, { key, items }) {
  const done = new Set(store.get(key + ':missions', []));
  const ul = el('ul', { class: 'missions' });
  items.forEach((html, i) => {
    const cb = el('input', { type: 'checkbox' });
    cb.checked = done.has(i);
    cb.addEventListener('change', () => {
      cb.checked ? done.add(i) : done.delete(i);
      store.set(key + ':missions', [...done]);
    });
    const text = el('span');
    text.innerHTML = `<b>미션 ${i + 1}</b> ${html}`; // items 는 페이지가 직접 쓴 문장만 넣는다
    ul.append(el('li', {}, el('label', {}, cb, text)));
  });
  root.replaceChildren(ul);
}

/* ---------- HandCalcCard: 문제 → 입력 → 확인 → 맞음/다시 + 풀이 ----------
   steps: [{ prompt, answer, tol = 0.01, solution, onCorrect }] 를 순서대로 연다. */
export function HandCalcCard(root, { key, title = '손계산 카드', steps }) {
  const saved = store.get(key + ':hand', {});
  const ol = el('ol');
  const items = steps.map((s, i) => {
    const id = `hc-${key}-${i}`;
    const input = el('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off' });
    const verdict = el('span', { class: 'verdict', 'aria-live': 'polite' });
    const sol = el('details', {}, el('summary', {}, '풀이 보기'), el('div', {}));
    sol.lastChild.innerHTML = s.solution ?? '';
    const check = el('button', { type: 'button', class: 'main' }, '확인');
    const li = el('li', {},
      el('label', { for: id }),
      el('div', { class: 'answer' }, input, check, verdict), sol);
    li.firstChild.innerHTML = s.prompt;
    const judge = () => {
      const v = parseFloat(String(input.value).replace(',', '.'));
      const ok = Number.isFinite(v) && Math.abs(v - s.answer) <= (s.tol ?? 0.01);
      verdict.textContent = ok ? '맞음' : '다시 계산해 보세요';
      verdict.className = 'verdict ' + (ok ? 'ok' : 'bad');
      if (ok) {
        saved[i] = true; store.set(key + ':hand', saved);
        if (items[i + 1]) items[i + 1].hidden = false;
        s.onCorrect?.(v);
      }
    };
    check.addEventListener('click', judge);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') judge(); });
    li.hidden = i > 0 && !saved[i - 1];
    return li;
  });
  ol.append(...items);
  root.replaceChildren(el('div', { class: 'handcalc' }, title ? el('h2', {}, title) : null, ol));
}

/* ---------- FormulaPanel: KaTeX 수식, 현재 값 대입 버전 실시간 갱신 ----------
   lines: () => [tex, ...]  update() 를 부를 때마다 다시 그린다. */
export function FormulaPanel(root, { lines }) {
  const box = el('div', { class: 'formula' });
  root.replaceChildren(box);
  const update = () => {
    const tex = lines();
    while (box.children.length < tex.length) box.append(el('div'));
    while (box.children.length > tex.length) box.lastChild.remove();
    tex.forEach((t, i) => {
      const d = box.children[i];
      if (window.katex) window.katex.render(t, d, { throwOnError: false, displayMode: true });
      else d.textContent = t;
    });
  };
  update();
  return { update };
}

/* ---------- SheetPanel: 표 + CSV 복사·내려받기 + 스프레드시트 수식 예시 ----------
   columns: [{ key, label, digits }], rows: () => [...], formulas: ['C2: =A2*$F$1+$F$2', ...] */
export function SheetPanel(root, { columns, rows, formulas = [], filename = 'data.csv' }) {
  const table = el('table');
  const pre = el('pre', { class: 'sheet-formula' });
  const msg = el('span', { class: 'muted small', 'aria-live': 'polite' });
  const csv = () => [columns.map(c => c.label).join(','),
    ...rows().map(r => columns.map(c => cell(r[c.key], c.digits)).join(','))].join('\n');
  const cell = (v, d) => (typeof v === 'number' && d != null ? fmt(v, d) : String(v ?? ''));
  const copy = el('button', { type: 'button' }, 'CSV 복사');
  const down = el('button', { type: 'button' }, 'CSV 내려받기');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(csv()); msg.textContent = '복사했습니다. 스프레드시트에 붙여 넣으세요.'; }
    catch { msg.textContent = '복사가 막혀 있습니다. 내려받기를 쓰세요.'; }
  });
  down.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob(['﻿' + csv()], { type: 'text/csv' }));
    el('a', { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  root.replaceChildren(el('div', { class: 'table-wrap' }, table), pre, el('div', { class: 'row' }, copy, down, msg));
  const update = () => {
    const head = el('tr', {}, columns.map(c => el('th', { class: c.digits != null ? 'n' : '' }, c.label)));
    const body = rows().map(r => el('tr', {}, columns.map(c =>
      el('td', { class: c.digits != null ? 'n' : '' }, cell(r[c.key], c.digits)))));
    table.replaceChildren(el('thead', {}, head), el('tbody', {}, body));
    pre.textContent = formulas.join('\n');
    pre.hidden = !formulas.length;
  };
  update();
  return { update };
}

/* ---------- 탭: [수식 보기 | 스프레드시트로 보기] ---------- */
export function Tabs(root, { initial = 0, onChange } = {}) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const pick = t => {
    tabs.forEach(x => {
      const on = x === t;
      x.setAttribute('aria-selected', on);
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
    onChange?.(tabs.indexOf(t), t);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n); n.focus(); }
    });
  });
  pick(tabs[Math.min(Math.max(0, initial), tabs.length - 1)]);
  return { select: i => pick(tabs[i]) };
}

/* ---------- 차시 목록 (허브·이전/다음 링크 공용) ---------- */
export const SESSIONS = [
  { n: 2, dir: '02-linear', app: '안개 낀 산', topic: '선형 회귀를 최적화로 풀기', q: '발밑만 보이는 안개 속에서, 어느 쪽으로 걸어야 가장 빨리 내려갈까?' },
  { n: 3, dir: '03-logistic', app: 'S자 곡선 맞추기', topic: '로지스틱 회귀: 확률을 예측하기', q: "풍속이 몇 m/s일 때 '나쁨'일 확률이 50%일까?" },
  { n: 4, dir: '04-decision-tree', app: '질문 나무 키우기', topic: '의사결정나무: 불순도와 정보 이득', q: "어떤 질문을 먼저 던져야 '나쁨'을 가장 잘 가를까?" },
  { n: 5, dir: '05-naive-bayes', app: '증거 저울', topic: '나이브 베이즈: 베이즈 정리로 분류하기', q: "서풍에 비가 없고 습한 날, 내일은 '나쁨'일까?" },
  { n: 6, dir: '06-evaluation', app: '예보 성적표', topic: '분류 모델 평가: 혼동행렬에서 ROC·AUC까지', q: '세 예보 모델 중 어느 것을 믿을까? 경보는 몇 %부터 울릴까?' },
];

/** 차시 페이지 바닥글의 이전/다음 링크 채우기 */
export function sessionNav(root, n) {
  const i = SESSIONS.findIndex(s => s.n === n);
  const prev = SESSIONS[i - 1], next = SESSIONS[i + 1];
  root.replaceChildren(
    prev ? el('a', { href: `../${prev.dir}/`, class: 'btn' }, `← ${prev.n - 1}차시 ${prev.app}`) : el('a', { href: '../../', class: 'btn' }, '← 차시 목록'),
    next ? el('a', { href: `../${next.dir}/`, class: 'btn' }, `${next.n - 1}차시 ${next.app} →`) : el('a', { href: '../../', class: 'btn' }, '차시 목록 →'));
}
