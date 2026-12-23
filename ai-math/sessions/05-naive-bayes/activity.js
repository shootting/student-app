/* 5차시 「증거 저울」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 빈도표 → 2 증거 하나(베이즈 정리) → 3 증거 저울(나이브 가정, 곱하기) → 4 0의 문제·라플라스 보정
 * → 5 나만의 예보 저울(full 36일로 학습, eval 20일로 시험, 같은 증거 두 번) → 예보 게임(내 직감 vs 저울) → 정리 확인 문제.
 * 손계산 카드는 없다(2026-12-24, 4차시처럼 체험으로 바꿈). 계산은 nb-math.js, 데이터는 data/air-log.json. */
import { loadData } from '../../assets/data.js';
import { SheetPanel } from '../../assets/common.js';
import * as S from '../../assets/steps.js';
import * as G from './nb-math.js';

const { f, h, btn, svg, text, tex, $ } = S;
let data;
try { data = await loadData('../../data/air-log.json'); }
catch (e) { $('boot').textContent = `데이터(data/air-log.json)를 읽지 못했습니다: ${e.message}`; throw e; }

const H12 = data.hand12, A = G.ATTR, KEYS = G.KEYS, T = G.freqTable(H12);
const word = (k, v) => G.label(k, v);
const f3 = v => f(v, 3);
const badCol = b => (b ? 'var(--accent)' : 'var(--blue)');
/* 분수 [분자, 분모] 곱하기와 표기 */
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const fr = ([n, d]) => { const g = gcd(n, d) || 1; return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; };
const ftex = ([n, d], reduce = false) => { if (reduce) { const g = gcd(n, d) || 1; n /= g; d /= g; } return d === 1 ? String(n) : `\\tfrac{${n}}{${d}}`; };
const mul = (p, q) => [p[0] * q[0], p[1] * q[1]];
/** 증거 목록 → 두 접시의 인자(분수)들 */
function pans(order, laplace = false) {
  const prior = [[T.nBad, T.n], [T.nOk, T.n]];
  const facs = [[prior[0]], [prior[1]]];
  for (const [k, v] of order) {
    const [cb, co] = T.cells[k][v], kinds = A[k].vals.length;
    facs[0].push(laplace ? [cb + 1, T.nBad + kinds] : [cb, T.nBad]);
    facs[1].push(laplace ? [co + 1, T.nOk + kinds] : [co, T.nOk]);
  }
  const score = facs.map(fs => fs.reduce(mul, [1, 1]));
  const sv = score.map(([n, d]) => n / d), tot = sv[0] + sv[1];
  return { facs, score, sv, post: tot ? sv[0] / tot : NaN };
}

/* ---------- 저울 그림 ---------- */
function makeScale(id) {
  const W = 560, HH = 420, cx = 280, cy = 120, L = 190;
  const s = S.canvas(id, W, HH);
  svg('path', { d: `M${cx} ${cy} L${cx - 46} ${HH - 70} L${cx + 46} ${HH - 70} Z`, fill: 'var(--panel)', stroke: 'var(--line)', 'stroke-width': 2 }, s);
  const beam = svg('line', { stroke: 'var(--ink)', 'stroke-width': 7, 'stroke-linecap': 'round' }, s);
  svg('circle', { cx, cy, r: 9, fill: 'var(--ink)' }, s);
  const side = [0, 1].map(i => {
    const g = svg('g', {}, s);
    const str = svg('path', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.5 }, g);
    const pan = svg('path', { fill: i ? 'color-mix(in srgb, var(--blue) 14%, var(--bg))' : 'color-mix(in srgb, var(--accent) 14%, var(--bg))', stroke: i ? 'var(--blue)' : 'var(--accent)', 'stroke-width': 2.5 }, g);
    const name = text(g, 0, 0, i ? '보통' : '나쁨', { 'text-anchor': 'middle', class: `t-b ${i ? 't-blue' : 't-accent'}`, 'font-size': 18 });
    const val = text(g, 0, 0, '', { 'text-anchor': 'middle', class: 't-b', 'font-size': 20 });
    const fac = text(g, 0, 0, '', { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 });
    return { str, pan, name, val, fac };
  });
  const barBg = svg('rect', { x: 60, y: HH - 44, width: W - 120, height: 22, rx: 6, fill: 'var(--blue)' }, s);
  const bar = svg('rect', { x: 60, y: HH - 44, height: 22, rx: 6, fill: 'var(--accent)' }, s);
  const barT = text(s, W / 2, HH - 52, '', { 'text-anchor': 'middle', class: 't-b', 'font-size': 17 });
  let deg = 0;
  const place = d => {
    const t = (d * Math.PI) / 180;
    const ends = [[cx - L * Math.cos(t), cy + L * Math.sin(t)], [cx + L * Math.cos(t), cy - L * Math.sin(t)]];
    S.setA(beam, { x1: ends[0][0], y1: ends[0][1], x2: ends[1][0], y2: ends[1][1] });
    side.forEach((p, i) => {
      const [x, y] = ends[i], py = y + 96;
      p.str.setAttribute('d', `M${x} ${y} L${x - 70} ${py} M${x} ${y} L${x + 70} ${py}`);
      p.pan.setAttribute('d', `M${x - 80} ${py} Q${x} ${py + 60} ${x + 80} ${py} Z`);
      S.setA(p.name, { x, y: y - 16 }); S.setA(p.val, { x, y: py + 26 }); S.setA(p.fac, { x, y: py + 74 });
    });
  };
  place(0);
  return {
    async set(P, labels) {
      const tot = P.sv[0] + P.sv[1], to = tot ? 18 * (P.sv[0] - P.sv[1]) / tot : 0, from = deg;
      side.forEach((p, i) => { p.val.textContent = `${fr(P.score[i])}${P.score[i][1] !== 1 && P.score[i][0] ? ` ≈ ${f3(P.sv[i])}` : ''}`; p.fac.textContent = labels[i]; });
      S.setA(bar, { width: Number.isFinite(P.post) ? (W - 120) * P.post : 0 });
      barT.textContent = Number.isFinite(P.post) ? `나쁨 확률(사후확률) = ${fr([P.score[0][0] * P.score[1][1], P.score[0][0] * P.score[1][1] + P.score[1][0] * P.score[0][1]])} ≈ ${f3(P.post)}` : '두 접시가 모두 0입니다';
      deg = to;
      await S.tween(500, k => place(from + (to - from) * S.ease(k)));
    },
  };
}
// 사전확률은 약분(1/2), 우도는 센 그대로(5/6, 4/6) 보여 준다
const facLabel = fs => fs.map((x, i) => (i ? `${x[0]}/${x[1]}` : fr(x))).join(' × ');

/* ---------- Step 1: 빈도표 ---------- */
{
  const W = 700, HH = 296, CW = 104, CH = 106;
  const s = S.canvas('fig1', W, HH);
  const rowsOf = [H12.filter(r => r.bad), H12.filter(r => !r.bad)];
  const cards = [];
  rowsOf.forEach((rs, ri) => {
    text(s, 12, 24 + ri * 146, ri ? `보통인 날 (${rs.length}일)` : `나쁨인 날 (${rs.length}일)`, { class: `t-b ${ri ? 't-blue' : 't-accent'}`, 'font-size': 17 });
    rs.forEach((r, i) => {
      const g = svg('g', { transform: `translate(${12 + i * 114} ${34 + ri * 146})` }, s);
      const box = svg('rect', { width: CW, height: CH, rx: 10, fill: 'var(--bg)', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
      svg('rect', { width: CW, height: 10, rx: 5, fill: badCol(r.bad) }, g);
      text(g, 8, 30, `${r.day}일`, { class: 't-muted', 'font-size': 13 });
      KEYS.forEach((k, j) => text(g, 8, 52 + j * 18, word(k, r[k]), { 'font-size': 14.5 }));
      cards.push({ r, g, box });
    });
  });
  let sel = { k: 'dir', v: '서풍', c: 1 };
  const side = $('side1'), info = h('div', { class: 'info' });
  const cellBtns = [];
  const tb = h('table', { class: 'calc' }, h('thead', {}, h('tr', {}, h('th', {}, '조건'), h('th', {}, `나쁨 (${T.nBad}일)`), h('th', {}, `보통 (${T.nOk}일)`))),
    h('tbody', {}, KEYS.flatMap(k => A[k].vals.map(v => h('tr', {}, h('td', { class: 'lab' }, word(k, v)),
      ...[1, 0].map(c => { const b = btn(String(T.cells[k][v][c ? 0 : 1]), () => { sel = { k, v, c }; draw(); }, { 'aria-label': `${c ? '나쁨' : '보통'}인 날 중 ${word(k, v)}` }); cellBtns.push({ b, k, v, c }); return h('td', {}, b); }))))));
  side.append(h('div', { class: 'calc-wrap' }, tb), info);
  function draw() {
    cards.forEach(({ r, g, box }) => {
      const on = r.bad === sel.c && r[sel.k] === sel.v;
      g.style.opacity = r.bad === sel.c ? (on ? 1 : 0.35) : 0.18;
      S.setA(box, { stroke: on ? 'var(--ink)' : 'var(--line)', 'stroke-width': on ? 3 : 1.5 });
    });
    cellBtns.forEach(x => x.b.setAttribute('aria-pressed', String(x.k === sel.k && x.v === sel.v && x.c === sel.c)));
    const cnt = T.cells[sel.k][sel.v][sel.c ? 0 : 1], n = sel.c ? T.nBad : T.nOk;
    info.innerHTML = `${sel.c ? '나쁨' : '보통'}인 ${n}일 중 <b>${word(sel.k, sel.v)}</b>인 날: ${cnt}일<br>→ P(${word(sel.k, sel.v)} | ${sel.c ? '나쁨' : '보통'}) = <span class="big">${cnt}/${n}</span>`;
  }
  draw();
  S.Check($('chk1'), { id: 1, step: 's1', q: 'P(비 없음 | 나쁨), 곧 나쁨인 날 중 비가 없는 날의 비율은 얼마일까요?', answer: 5 / 6, fb: '맞습니다. 나쁨인 6일 중 비가 없는 날이 5일이므로 5/6입니다.', hint: '표에서 \'비 없음\' 줄의 나쁨 칸을 6으로 나눠 보세요.' });
}

/* ---------- Step 2: 증거 하나 ---------- */
{
  const W = 560, HH = 360;
  let ev = ['dir', '서풍'];
  const side = $('side2'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  S.choice(side, KEYS.flatMap(k => A[k].vals.map(v => ({ t: word(k, v), v: `${k}|${v}` }))), { value: ev.join('|'), label: '증거 고르기', onPick: v => { ev = v.split('|'); draw(); } });
  info.append(eq); side.append(info);
  function draw() {
    const [k, v] = ev, [cb, co] = T.cells[k][v], n = cb + co;
    const s = S.canvas('fig2', W, HH);
    const sq = (x, y, fill, on) => svg('rect', { x, y, width: 40, height: 40, rx: 6, fill: on ? fill : 'var(--bg)', stroke: fill, 'stroke-width': 2.5, opacity: on ? 1 : 0.5 }, s);
    text(s, 20, 36, `나쁨인 날 6일 중 ${word(k, v)}: ${cb}일`, { class: 't-b', 'font-size': 17 });
    for (let i = 0; i < 6; i++) sq(20 + i * 48, 50, 'var(--accent)', i < cb);
    text(s, 20, 136, `보통인 날 6일 중 ${word(k, v)}: ${co}일`, { class: 't-b', 'font-size': 17 });
    for (let i = 0; i < 6; i++) sq(20 + i * 48, 150, 'var(--blue)', i < co);
    svg('line', { x1: 20, x2: W - 20, y1: 214, y2: 214, stroke: 'var(--line)', 'stroke-width': 1.5 }, s);
    text(s, 20, 248, `${word(k, v)}인 날만 모으면 ${n}일`, { class: 't-b', 'font-size': 17 });
    for (let i = 0; i < n; i++) sq(20 + i * 48, 262, i < cb ? 'var(--accent)' : 'var(--blue)', true);
    text(s, 20, 340, `그중 나쁨 ${cb}일 → P(나쁨 | ${word(k, v)}) = ${fr([cb, n])}`, { class: 't-accent t-b', 'font-size': 18 });
    tex(eq, `\\begin{aligned} P(\\text{나쁨}\\mid\\text{${word(k, v)}}) &= \\frac{P(\\text{나쁨})\\,P(\\text{${word(k, v)}}\\mid\\text{나쁨})}{P(\\text{${word(k, v)}})} \\\\ &= \\dfrac{\\frac{6}{12}\\times\\frac{${cb}}{6}}{\\frac{${n}}{12}} = ${ftex([cb, n], true).replace('tfrac', 'frac')} \\end{aligned}`);
  }
  draw();
  tex($('why2'), 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)} = \\frac{P(A)\\,P(B \\mid A)}{P(B)}');
  S.Check($('chk2'), { id: 2, step: 's2', q: '비가 있는 날, 내일 나쁨일 확률 P(나쁨 | 비 있음)은 얼마일까요?', answer: 1 / 4, fb: '맞습니다. 비가 있는 4일 중 나쁨은 1일이므로 1/4입니다. 베이즈 정리로도 (6/12 × 1/6) ÷ (4/12) = 1/4.', hint: '증거 [비 있음]을 골라 막대를 세어 보세요.' });
}

/* ---------- Step 3: 증거 저울 ---------- */
const st3 = S.store.get('s5:order', []);
{
  const sc = makeScale('fig3');
  const side = $('side3'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  KEYS.forEach(k => {
    const g = h('div', {}, h('p', { class: 'small muted' }, A[k].name));
    const cur = st3.find(e => e[0] === k)?.[1] ?? null;
    S.choice(g, [{ t: '안 올림', v: null }, ...A[k].vals.map(v => ({ t: word(k, v), v }))], { value: cur, label: `${A[k].name} 증거`, onPick: v => {
      const i = st3.findIndex(e => e[0] === k); if (i >= 0) st3.splice(i, 1);
      if (v) st3.push([k, v]);
      S.store.set('s5:order', st3); draw();
    } });
    side.append(g);
  });
  info.append(eq); side.append(info);
  const cnt = h('p', { class: 'small' }); side.append(cnt);
  function draw() {
    const P = pans(st3);
    sc.set(P, P.facs.map(facLabel));
    const rows = H12.filter(r => st3.every(([k, v]) => r[k] === v)), nb = rows.filter(r => r.bad).length;
    const names = st3.map(([k, v]) => word(k, v)).join(', ') || '증거 없음';
    tex(eq, `\\begin{aligned} \\text{나쁨: } & ${P.facs[0].map((x, i) => ftex(x, !i)).join('\\times')} = ${ftex(P.score[0], true)} \\\\ \\text{보통: } & ${P.facs[1].map((x, i) => ftex(x, !i)).join('\\times')} = ${ftex(P.score[1], true)} \\end{aligned}`);
    cnt.innerHTML = `올린 증거: <b>${names}</b><br>참고로 12일 중 이 증거를 모두 갖춘 날은 ${rows.length}일${rows.length ? `(나쁨 ${nb}일)` : ' — 세어서는 확률을 낼 수 없습니다'}.`;
    if (st3.length === 3) S.markDone('s3');
  }
  draw();
  tex($('why3'), 'P(\\text{나쁨}\\mid e_1, e_2, e_3) \\;\\propto\\; P(\\text{나쁨}) \\times P(e_1\\mid\\text{나쁨}) \\times P(e_2\\mid\\text{나쁨}) \\times P(e_3\\mid\\text{나쁨})');
  const ind = G.independence(H12, 1, ['rain', '없음'], ['humidLv', '높음']);
  $('more3').append(h('p', { html: `나쁨인 ${ind.n}일 중 '비 없음'과 '습도 높음'이 <b>함께</b> 나온 날은 ${ind.ab}일, 비율로 ${fr([ind.ab, ind.n])} = ${f3(ind.joint)}입니다. 서로 상관없다고 보고 곱하면 ${fr([ind.a, ind.n])} × ${fr([ind.b, ind.n])} = ${f3(ind.product)}입니다. 비슷하지만 같지는 않습니다. 나이브 베이즈는 이 작은 차이를 눈감는 대신, 자료가 적어도 계산할 수 있다는 장점을 얻습니다.` }));
  S.Check($('chk3'), { id: 3, step: 's3', q: '증거를 "습도 → 비 → 바람" 순서로 올리면 마지막 사후확률은 어떻게 될까요?', choices: [
    { t: '바람 → 비 → 습도 순서와 같다.', ok: true, fb: '맞습니다. 곱셈은 순서를 바꿔도 결과가 같습니다. 직접 순서를 바꿔 확인해 보세요.' },
    { t: '먼저 올린 증거가 더 중요해서 달라진다.', fb: '각 접시에 곱하는 수는 순서와 관계없이 같습니다.' },
  ] });
}

/* ---------- Step 4: 0의 문제 ---------- */
{
  const ORDER = [['dir', '동풍'], ['rain', '없음'], ['humidLv', '높음']];
  let lap = S.store.get('s5:lap', false);
  const sc = makeScale('fig4');
  const side = $('side4'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  S.choice(side, [{ t: '보정 없음', v: false }, { t: '라플라스 보정 (+1)', v: true }], { value: lap, label: '라플라스 보정', onPick: v => { lap = v; S.store.set('s5:lap', v); draw(); } });
  const nums = S.numbers(side, ['보정 없이', '보정하면']);
  info.append(eq); side.append(info);
  function draw() {
    const P = pans(ORDER, lap);
    sc.set(P, P.facs.map(facLabel));
    nums.set('보정 없이', f3(pans(ORDER).post)); nums.set('보정하면', f3(pans(ORDER, true).post));
    tex(eq, lap ? `P(\\text{동풍}\\mid\\text{나쁨}) \\approx \\frac{0 + 1}{6 + 2} = \\tfrac{1}{8}` : `P(\\text{동풍}\\mid\\text{나쁨}) = \\frac{0}{6} = 0 \\;\\Rightarrow\\; \\text{나쁨 접시} = 0`);
    if (lap) S.markDone('s4');
  }
  draw();
  tex($('why4'), 'P(e \\mid \\text{나쁨}) \\approx \\frac{(\\text{나쁨 중 } e\\text{인 날}) + 1}{(\\text{나쁨인 날}) + (\\text{값의 가짓수})}');
  S.Check($('chk4'), { id: 4, step: 's4', q: '라플라스 보정을 하면 P(비 있음 | 나쁨)은 얼마가 될까요? (나쁨 6일 중 비 있음 1일, 비는 있음/없음 2가지)', answer: 2 / 8, fb: '맞습니다. (1 + 1)/(6 + 2) = 2/8 = 1/4. 보정 전 1/6보다 조금 커졌습니다.', hint: '(센 수 + 1) ÷ (6 + 2)' });
}

/* ---------- Step 5: 나만의 예보 저울 (훈련 full 36일 → 시험 eval 20일) ---------- */
const TRAIN = data.full, TEST = data.eval;
const st5 = S.store.get('s5:myscale', { uses: { dir: 1, rain: 1, humidLv: 1 }, log: [] });
const save5 = () => S.store.set('s5:myscale', st5);
const usesName = u => KEYS.filter(k => u[k]).map(k => `${A[k].name}${u[k] > 1 ? '×2' : ''}`).join('·') || '없음';
const EX = { dir: '서풍', rain: '없음', humidLv: '높음' };   // 확률이 어떻게 바뀌는지 보는 예시 날
{
  const W = 720, HH = 500, X0 = 50, X1 = 690, R = 7, STEP = 15, MAXROW = 10;
  const BANDS = [{ y: 214, name: '학습한 36일' }, { y: 444, name: '새 20일' }];
  const X = p => X0 + (X1 - X0) * p;
  let tested = null;   // 시험 중·뒤에 놓인 새 날 수 (저울을 바꾸면 지움)
  const side = $('side5');
  const score = S.numbers(h('div'), ['학습한 36일 맞힘', '새 20일 맞힘', '올린 증거']);
  const testBtn = btn('새 20일로 시험하기', () => runTest(), { class: 'main' });
  const setUses = u => { st5.uses = u; tested = null; save5(); pickers.forEach((p, k) => p.set(u[KEYS[k]] || 0)); draw(); };
  const presets = [btn('증거 없음', () => setUses({ dir: 0, rain: 0, humidLv: 0 })), btn('세 증거 한 번씩', () => setUses({ dir: 1, rain: 1, humidLv: 1 }))];
  const pickBox = h('div');
  const pickers = KEYS.map(k => {
    const g = h('div', {}, h('p', { class: 'small muted' }, `${A[k].name} 증거`));
    pickBox.append(g);
    return S.choice(g, [{ t: '안 올림', v: 0 }, { t: '한 번', v: 1 }, { t: '두 번', v: 2 }], { value: st5.uses[k] || 0, label: `${A[k].name} 증거를 올리는 횟수`, onPick: v => { st5.uses = { ...st5.uses, [k]: v }; tested = null; save5(); draw(); } });
  });
  const exInfo = h('div', { class: 'info' });
  const logBox = h('div', { class: 'table-wrap' });
  side.append(score.box, h('div', { class: 'btns' }, testBtn, ...presets), pickBox, exInfo, logBox);

  function band(s, rows, model, y, n) {
    // 같은 확률끼리 쌓고, 10개가 넘으면 옆으로 줄을 늘린다. 속이 찬 점 = 맞힘, 빈 점 = 틀림
    const groups = new Map();
    rows.slice(0, n).forEach(r => { const p = Math.round(model(r) * 1000) / 1000; if (!groups.has(p)) groups.set(p, []); groups.get(p).push(r); });
    for (const [p, rs] of groups) {
      rs.sort((a, b) => b.bad - a.bad);
      const cols = Math.ceil(rs.length / MAXROW);
      rs.forEach((r, i) => {
        const c = Math.floor(i / MAXROW), row = i % MAXROW, ok = (p >= 0.5 ? 1 : 0) === r.bad, col = badCol(r.bad);
        svg('circle', { cx: X(p) + (c - (cols - 1) / 2) * STEP, cy: y - R - 2 - row * STEP, r: R, fill: ok ? col : 'var(--bg)', stroke: col, 'stroke-width': 2.5 }, s);
      });
    }
  }
  function draw() {
    const model = G.scaleModel(TRAIN, st5.uses);
    const s = S.canvas('fig5', W, HH);
    svg('rect', { x: X(0.5), y: 30, width: X1 - X(0.5), height: HH - 70, fill: 'color-mix(in srgb, var(--accent) 7%, var(--bg))' }, s);
    svg('line', { x1: X(0.5), x2: X(0.5), y1: 30, y2: HH - 40, stroke: 'var(--muted)', 'stroke-width': 2, 'stroke-dasharray': '6 5' }, s);
    text(s, X(0.5) + 8, 22, '0.5 이상이면 나쁨으로 예보 →', { class: 't-accent t-b', 'font-size': 15 });
    BANDS.forEach(({ y, name }, i) => {
      svg('line', { x1: X0, x2: X1, y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 2 }, s);
      [0, 0.25, 0.5, 0.75, 1].forEach(t => { svg('line', { x1: X(t), x2: X(t), y1: y, y2: y + 6, stroke: 'var(--ink)', 'stroke-width': 2 }, s); text(s, X(t), y + 24, String(t), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }); });
      text(s, X0, y - (i ? 160 : 170), name, { class: 't-b', 'font-size': 17 });
      if (i === 0) band(s, TRAIN, model, y, TRAIN.length);
      else if (tested != null) band(s, TEST, model, y, tested);
      else text(s, (X0 + X1) / 2, y - 70, '[새 20일로 시험하기]를 누르면 새 날이 놓입니다', { 'text-anchor': 'middle', class: 't-muted', 'font-size': 16 });
    });
    text(s, X1, HH - 8, '● 맞힘  ○ 틀림  (주홍: 실제 나쁨, 파랑: 실제 보통)   가로: 나쁨 확률', { 'text-anchor': 'end', class: 't-muted', 'font-size': 14 });
    const ok = tested === TEST.length ? G.correctNB(model, TEST) : null;
    score.set('학습한 36일 맞힘', `${G.correctNB(model, TRAIN)}일`); score.set('새 20일 맞힘', ok == null ? '?' : `${ok}일`); score.set('올린 증거', usesName(st5.uses));
    const once = G.scaleModel(TRAIN, { ...st5.uses, ...Object.fromEntries(KEYS.map(k => [k, Math.min(1, st5.uses[k] || 0)])) });
    const dup = KEYS.some(k => st5.uses[k] > 1);
    exInfo.innerHTML = `예: <b>서풍 · 비 없음 · 습도 높음</b>인 날의 나쁨 확률<br><span class="big">${f3(model(EX))}</span>${dup ? `<br>같은 증거를 한 번씩만 올리면 ${f3(once(EX))} — 새 정보 없이 저울만 더 기울었습니다.` : ''}`;
    logBox.replaceChildren(st5.log.length ? h('table', {}, h('tr', {}, h('th', {}, '시험'), h('th', {}, '올린 증거'), h('th', { class: 'n' }, '36일'), h('th', { class: 'n' }, '새 20일')),
      st5.log.map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, r.name), h('td', { class: 'n' }, String(r.train)), h('td', { class: 'n' }, String(r.test))))) : '');
  }
  async function runTest() {
    tested = 0;
    await S.tween(1200, p => { const k = Math.round(p * TEST.length); if (k !== tested) { tested = k; draw(); } });
    tested = TEST.length; draw();
    const model = G.scaleModel(TRAIN, st5.uses);
    st5.log = [...st5.log, { name: usesName(st5.uses), uses: { ...st5.uses }, train: G.correctNB(model, TRAIN), test: G.correctNB(model, TEST) }].slice(-8);
    save5(); draw();
    if (st5.log.length >= 2) S.markDone('s5');
  }
  draw();
  const lr = k => { const b = TRAIN.filter(r => r.bad), o = TRAIN.filter(r => !r.bad), n = x => x.filter(r => r[k] === EX[k]).length; return `\\frac{${n(b)}/${b.length}}{${n(o)}/${o.length}}`; };
  tex($('why5'), `\\text{오즈} = \\frac{16}{20} \\times ${lr('dir')} \\times ${lr('rain')} \\times ${lr('humidLv')} \\approx ${f(G.scaleModel(TRAIN, { dir: 1, rain: 1, humidLv: 1 })(EX) / (1 - G.scaleModel(TRAIN, { dir: 1, rain: 1, humidLv: 1 })(EX)), 2)} \\;\\Rightarrow\\; \\text{습도를 한 번 더 곱하면 확률 } ${f3(G.scaleModel(TRAIN, { dir: 1, rain: 1, humidLv: 1 })(EX))} \\to ${f3(G.scaleModel(TRAIN, { dir: 1, rain: 1, humidLv: 2 })(EX))}`);
  S.Check($('chk5'), { id: 5, step: 's5', q: '세 증거를 한 번씩 올린 저울에서 습도만 [두 번]으로 바꾸면, 서풍 · 비 없음 · 습도 높음인 날의 나쁨 확률은 어떻게 될까요?', choices: [
    { t: '0.698에서 0.763으로 커진다. 새 정보가 없는데 습도의 우도비를 한 번 더 곱했기 때문이다.', ok: true, fb: '맞습니다. 같은 증거를 두 번 세면 저울이 지나치게 기웁니다. 서로 얽힌 증거를 독립으로 보는 나이브 베이즈의 약점이 이것입니다.' },
    { t: '0.698 그대로다. 같은 증거는 한 번만 센다.', fb: '습도를 [두 번]으로 바꾸고 예시 날의 확률을 보세요.' },
    { t: '0.5로 돌아간다. 증거가 겹치면 서로 지워진다.', fb: '곱셈이므로 우도비 10/16 ÷ 9/20 ≈ 1.39가 한 번 더 곱해집니다.' },
  ] });
}

/* ---------- 예보 게임: 내 직감 vs 증거 저울 (12일 빈도표) ---------- */
const stG = S.store.get('s5:guess', { i: 0, g: [], shown: [] });
const saveG = () => S.store.set('s5:guess', stG);
{
  const W = 720, HH = 420, X0 = 60, X1 = 660, Y = 230;
  const X = p => X0 + (X1 - X0) * p;
  const side = $('sideG');
  const nums = S.numbers(h('div'), ['푼 카드', '평균 차이']);
  const slBox = h('div');
  const sl = S.slider(slBox, { label: '내 예상 P(나쁨)', min: 0, max: 1, step: 0.01, value: stG.g[stG.i] ?? 0.5, show: v => f(v, 2), onInput: v => { if (stG.shown[stG.i]) return; stG.g[stG.i] = v; saveG(); draw(); } });
  const showB = btn('저울 공개', () => { stG.g[stG.i] = sl.value; stG.shown[stG.i] = true; saveG(); draw(); if (G.CARDS.every((_, k) => stG.shown[k])) S.markDone('guess'); }, { class: 'main' });
  const nextB = btn('다음 카드 →', () => { stG.i = (stG.i + 1) % G.CARDS.length; sl.set(stG.g[stG.i] ?? 0.5); saveG(); draw(); });
  const resetB = btn('처음부터', () => { stG.i = 0; stG.g = []; stG.shown = []; sl.set(0.5); saveG(); draw(); });
  const msg = h('div', { class: 'info', 'aria-live': 'polite' });
  const tb = h('table', { class: 'calc' }, h('thead', {}, h('tr', {}, h('th', {}, '12일 빈도표'), h('th', {}, `나쁨 ${T.nBad}일 중`), h('th', {}, `보통 ${T.nOk}일 중`))),
    h('tbody', {}, KEYS.flatMap(k => A[k].vals.map(v => h('tr', {}, h('td', { class: 'lab' }, word(k, v)), h('td', {}, String(T.cells[k][v][0])), h('td', {}, String(T.cells[k][v][1])))))));
  side.append(slBox, h('div', { class: 'btns' }, showB, nextB, resetB), msg, nums.box, h('div', { class: 'calc-wrap' }, tb));

  function draw() {
    const i = stG.i, card = G.CARDS[i], shown = !!stG.shown[i], g = stG.g[i] ?? sl.value;
    const ans = G.cardAnswer(H12, card), order = KEYS.map(k => [k, card[k]]), P = pans(order);
    const s = S.canvas('figG', W, HH);
    text(s, 20, 30, `카드 ${i + 1} / ${G.CARDS.length}`, { class: 't-muted t-b', 'font-size': 16 });
    KEYS.forEach((k, j) => {
      const x = 60 + j * 210;
      svg('rect', { x, y: 48, width: 190, height: 64, rx: 12, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1.5 }, s);
      text(s, x + 95, 89, word(k, card[k]), { 'text-anchor': 'middle', class: 't-b', 'font-size': 22 });
    });
    // 확률 자
    svg('rect', { x: X0, y: Y - 10, width: X1 - X0, height: 20, rx: 6, fill: 'color-mix(in srgb, var(--blue) 30%, var(--bg))' }, s);
    svg('rect', { x: X(0.5), y: Y - 10, width: X1 - X(0.5), height: 20, rx: 6, fill: 'color-mix(in srgb, var(--accent) 30%, var(--bg))' }, s);
    svg('line', { x1: X(0.5), x2: X(0.5), y1: Y - 16, y2: Y + 16, stroke: 'var(--ink)', 'stroke-width': 2 }, s);
    [0, 0.25, 0.5, 0.75, 1].forEach(t => text(s, X(t), Y + 86, String(t), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }));
    text(s, X0, Y - 72, '← 보통 쪽', { class: 't-blue t-b', 'font-size': 15 });
    text(s, X1, Y - 72, '나쁨 쪽 →', { 'text-anchor': 'end', class: 't-accent t-b', 'font-size': 15 });
    // 자 위쪽 ▼: 내 예상, 아래쪽 ▲: 저울
    const mark = (p, lab, col, cls, up) => {
      const x = X(p);
      svg('path', { d: up ? `M${x} ${Y - 12} L${x - 10} ${Y - 32} L${x + 10} ${Y - 32} Z` : `M${x} ${Y + 12} L${x - 10} ${Y + 32} L${x + 10} ${Y + 32} Z`, fill: col }, s);
      text(s, Math.min(Math.max(x, X0 + 50), X1 - 50), up ? Y - 40 : Y + 56, lab, { 'text-anchor': 'middle', class: `${cls} t-b`, 'font-size': 17 });
    };
    mark(g, `내 예상 ${f(g, 2)}`, 'var(--ink)', '', true);
    if (shown) {
      mark(ans.post, `저울 ${f3(ans.post)}`, 'var(--accent)', 't-accent', false);
      text(s, 20, 348, `나쁨: ${facLabel(P.facs[0])} = ${fr(P.score[0])}`, { class: 't-accent', 'font-size': 16 });
      text(s, 20, 372, `보통: ${facLabel(P.facs[1])} = ${fr(P.score[1])}`, { class: 't-blue', 'font-size': 16 });
      text(s, 20, 400, `→ 나쁨 확률 = ${fr(P.score[0])} ÷ (${fr(P.score[0])} + ${fr(P.score[1])}) = ${f3(ans.post)}${ans.post === 0 ? `   (라플라스 보정 ${f3(ans.lap)})` : ''}`, { class: 't-b', 'font-size': 16 });
    } else text(s, 20, 380, '빈도표를 보고 예상한 뒤 [저울 공개]를 누르세요.', { class: 't-muted', 'font-size': 16 });
    // 메시지와 점수
    const d = Math.abs(g - ans.post);
    msg.innerHTML = shown ? `차이 ${f(d, 2)} → <b>${G.guessGrade(d)}</b>${ans.post === 0 ? '<br>동풍은 나쁨인 날에 한 번도 없어 나쁨 접시가 0이 되었습니다(Step 4). 직감으로는 0이 아니지요? 그래서 라플라스 보정을 합니다.' : ''}` : '오즈로 어림해 보세요: 증거마다 (나쁨 칸 ÷ 보통 칸)을 곱합니다.';
    const done = G.CARDS.map((c, k) => (stG.shown[k] ? Math.abs(stG.g[k] - G.cardAnswer(H12, c).post) : null)).filter(v => v != null);
    nums.set('푼 카드', `${done.length} / ${G.CARDS.length}`);
    nums.set('평균 차이', done.length ? f(done.reduce((a, b) => a + b, 0) / done.length, 2) : '–');
    showB.disabled = shown;
    sl.inp.disabled = shown;
  }
  draw();
  tex($('whyG'), '\\frac{P(\\text{나쁨}\\mid e_1,e_2,e_3)}{P(\\text{보통}\\mid e_1,e_2,e_3)} = \\frac{P(\\text{나쁨})}{P(\\text{보통})} \\times \\frac{P(e_1\\mid\\text{나쁨})}{P(e_1\\mid\\text{보통})} \\times \\frac{P(e_2\\mid\\text{나쁨})}{P(e_2\\mid\\text{보통})} \\times \\frac{P(e_3\\mid\\text{나쁨})}{P(e_3\\mid\\text{보통})}');
}

/* ---------- 정리 확인 문제 · 스프레드시트 · 결과 ---------- */
S.initPage({
  n: 5, prefix: 's5', frame: ['모델'],
  review: [
    { q: '증거가 없을 때 나쁨 : 보통의 오즈는 1 : 1입니다. 서풍 · 비 없음 · 습도 높음을 올린 뒤(사후확률 10/11) 오즈는 처음의 몇 배일까요?', answer: 10, unit: '배', fb: '맞습니다. 사후 오즈 = 10/11 ÷ 1/11 = 10. 증거마다 우도의 비(3 × 5/3 × 2)를 곱한 값입니다.', hint: '오즈 = P(나쁨) ÷ P(보통) = (10/11) ÷ (1/11)' },
    { q: '증거 하나만 올렸는데 나쁨 접시가 0이 되는 증거는 무엇일까요?', choices: [
      { t: '동풍 — 동풍인 4일 중 나쁨이 하나도 없어 P(동풍 | 나쁨) = 0이다.', ok: true, fb: '맞습니다. 곱셈에 0이 하나라도 들어가면 다른 증거와 상관없이 나쁨 점수가 0이 됩니다.' },
      { t: '비 있음 — 비가 오면 미세먼지가 씻겨 내려간다.', fb: '비가 있는 4일 중 나쁨이 1일 있어서 P(비 있음 | 나쁨) = 1/6입니다. 0은 아닙니다.' },
      { t: '습도 낮음 — 습도가 낮은 날은 나쁨이 적다.', fb: '습도가 낮은 6일 중 나쁨이 2일 있습니다. 빈도표를 다시 보세요.' },
    ] },
    { q: '라플라스 보정(센 수에 1씩 더하기)을 하는 까닭은 무엇일까요?', choices: [
      { t: '빈도 0 하나 때문에 다른 증거와 상관없이 점수가 0이 되는 것을 막으려고', ok: true, fb: '맞습니다. 12일에 없었다고 앞으로도 절대 없다고 단정하지 않도록 아주 작은 확률을 남겨 둡니다.' },
      { t: '사후확률의 합을 1로 맞추려고', fb: '합을 1로 맞추는 것은 마지막 정규화(점수 ÷ 점수의 합)가 합니다.' },
      { t: '증거를 올리는 순서에 따라 결과가 달라지지 않게 하려고', fb: '곱셈은 순서를 바꿔도 같으므로 보정이 없어도 순서와 관계없습니다.' },
    ] },
    { q: '12일 중 서풍인 날만 보면, 내일 나쁨일 확률 P(나쁨 | 서풍)은 얼마일까요?', answer: 0.75, fb: '맞습니다. 서풍 8일 중 나쁨 6일이므로 6/8 = 3/4. 베이즈 정리로도 (6/12 × 6/6) ÷ (8/12) = 3/4입니다.', hint: 'Step 2처럼 서풍인 날을 세거나, 베이즈 정리 P(나쁨) × P(서풍 | 나쁨) ÷ P(서풍)으로 계산해 보세요.' },
    { q: 'Step 5에서 36일로 학습한 저울로 새 20일을 예보할 때, 세 증거를 한 번씩 올린 저울(14일)보다 더 많이 맞힌 것은 무엇일까요?', choices: [
      { t: '비와 습도만 올린 저울 (15일)', ok: true, fb: '맞습니다. 증거를 많이 올린다고 늘 좋은 것은 아닙니다. 새 날로 시험해 봐야 압니다.' },
      { t: '바람만 올린 저울 (11일)', fb: '[안 올림] [한 번]을 바꿔 가며 [새 20일로 시험하기]를 눌러 보세요.' },
      { t: '증거를 하나도 올리지 않은 저울 (11일)', fb: '증거가 없으면 모든 날에 같은 확률 16/36을 내므로 늘 보통으로 예보합니다.' },
    ] },
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-hand12-bayes.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'dir', label: '바람' }, { key: 'rain', label: '비' }, { key: 'humidLv', label: '습도' }, { key: 'bad', label: '나쁨' }],
  rows: () => H12,
  formulas: ['나쁨인 날:          =COUNTIF(E2:E13,1)', 'P(서풍|나쁨):       =COUNTIFS(B2:B13,"서풍",E2:E13,1)/COUNTIF(E2:E13,1)', '나쁨 점수:          =(6/12)*H2*H3*H4', '사후확률:           =나쁨점수/(나쁨점수+보통점수)', '라플라스 보정:      =(COUNTIFS(...)+1)/(COUNTIF(E2:E13,1)+2)'],
});
S.ResultCode($('result'), { prefix: 'AIM5', payload: () => ({ review: S.reviewReport(), order: st3, post: +pans(st3).post.toFixed(3), myscale: st5.log, guess: G.CARDS.map((_, k) => (stG.shown[k] ? +stG.g[k].toFixed(2) : null)) }) });
