/* 5차시 「증거 저울」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 빈도표 → 2 증거 하나(베이즈 정리) → 3 증거 저울(나이브 가정, 곱하기) → 4 0의 문제·라플라스 보정 → 정리 확인 문제 → 손계산.
 * 계산은 nb-math.js, 데이터는 data/air-log.json의 hand12(12일). */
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

/* ---------- 손계산 ---------- */
const HC = G.handCalc(H12);
const calc = S.CalcFields('s5:hand', { onChange: () => calcAfter() });
{
  const row = (name, id, prior, likes, score) => h('tr', {}, h('td', { class: 'lab' }, name),
    h('td', {}, calc.field(`${id}0`, prior, `${name} 사전확률`)),
    ...likes.map((v, i) => h('td', {}, calc.field(`${id}${i + 1}`, v, `${name}일 때 증거 ${i + 1}의 우도`))),
    h('td', {}, calc.field(`${id}s`, score, `${name} 점수`, 0.002)));
  $('calcTable').append(h('table', { class: 'calc' },
    h('thead', {}, h('tr', {}, ['', '사전확률', 'P(서풍 | ·)', 'P(비 없음 | ·)', 'P(습도 높음 | ·)', '곱 (점수)'].map(t => h('th', {}, t)))),
    h('tbody', {}, row('나쁨', 'b', HC.priorBad, HC.likeBad, HC.scoreBad), row('보통', 'o', HC.priorOk, HC.likeOk, HC.scoreOk))));
  $('calcEqs').append(h('label', {}, '사후확률 P(나쁨 | 서풍, 비 없음, 습도 높음) = 나쁨 점수 ÷ (두 점수의 합) =', calc.field('post', HC.post, '사후확률', 0.002)));
}
function calcAfter() {
  if (calc.allOk()) { $('calcMsg').textContent = '모두 맞았습니다! 10/36 : 1/36 = 10 : 1이므로 사후확률은 10/11 ≈ 0.909입니다.'; S.markDone('hand'); }
  else $('calcMsg').textContent = '';
}
calcAfter();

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
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-hand12-bayes.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'dir', label: '바람' }, { key: 'rain', label: '비' }, { key: 'humidLv', label: '습도' }, { key: 'bad', label: '나쁨' }],
  rows: () => H12,
  formulas: ['나쁨인 날:          =COUNTIF(E2:E13,1)', 'P(서풍|나쁨):       =COUNTIFS(B2:B13,"서풍",E2:E13,1)/COUNTIF(E2:E13,1)', '나쁨 점수:          =(6/12)*H2*H3*H4', '사후확률:           =나쁨점수/(나쁨점수+보통점수)', '라플라스 보정:      =(COUNTIFS(...)+1)/(COUNTIF(E2:E13,1)+2)'],
});
S.ResultCode($('result'), { prefix: 'AIM5', payload: () => ({ review: S.reviewReport(), order: st3, post: +pans(st3).post.toFixed(3), hand: calc.report() }) });
