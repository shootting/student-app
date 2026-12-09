/* 3차시 「S자 곡선 맞추기」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 직선의 한계 → 2 σ(z) → 3 곡선 맞추기·결정 경계 → 4 활성화 함수 갈아끼우기 → 5 오즈·로그 오즈 → 6 2차시와 같은 갱신식 → 정리 확인 문제 → 손계산.
 * 계산은 logi-math.js, 데이터는 data/air-log.json의 hand8(8일). */
import { loadData, leastSquares } from '../../assets/data.js';
import { SheetPanel } from '../../assets/common.js';
import * as S from '../../assets/steps.js';
import * as G from './logi-math.js';

const { f, f2, h, btn, svg, text, tex, $ } = S;
let data;
try { data = await loadData('../../data/air-log.json'); }
catch (e) { $('boot').textContent = `데이터(data/air-log.json)를 읽지 못했습니다: ${e.message}`; throw e; }

const H8 = data.hand8, xs = H8.map(r => r.wind), ys = H8.map(r => r.bad);
const HC = G.handCalc(H8);
const W = 560, HH = 380, BOX = { l: 64, r: 536, t: 34, b: 322 };
const dotColor = y => (y ? 'var(--accent)' : 'var(--blue)');
/** 점 8개(나쁨 1 = 주홍, 보통 0 = 파랑)와 범례 */
function dots(P, parent, { hollow = () => false } = {}) {
  const g = svg('g', {}, parent);
  const draw = () => {
    g.replaceChildren();
    H8.forEach((r, i) => {
      const o = hollow(i);
      svg('circle', { cx: P.X(r.wind), cy: P.Y(r.bad), r: 9, fill: o ? 'var(--bg)' : dotColor(r.bad), stroke: dotColor(r.bad), 'stroke-width': 3 }, g);
    });
  };
  draw();
  return { draw };
}
function legend(parent, x, y) {
  svg('circle', { cx: x, cy: y - 5, r: 7, fill: 'var(--accent)' }, parent); text(parent, x + 12, y, '나쁨 (1)', { 'font-size': 15 });
  svg('circle', { cx: x + 100, cy: y - 5, r: 7, fill: 'var(--blue)' }, parent); text(parent, x + 112, y, '보통 (0)', { 'font-size': 15 });
}
const sgnT = v => (v < 0 ? `- ${f(-v, 2).replace(/\.?0+$/, '')}` : `+ ${f(v, 2).replace(/\.?0+$/, '')}`);
const lin = (a, b) => `${a === 1 ? '' : a === -1 ? '-' : f(a, 1).replace(/\.0$/, '')}x ${sgnT(b)}`;

/* ---------- Step 1: 직선으로는 왜 안 될까? ---------- */
{
  const LS = leastSquares(xs, ys), yhat = x => LS.a * x + LS.b;
  const s = S.canvas('fig1', W, HH);
  const P = S.plane(s, BOX, { x0: 0, x1: 7, y0: -0.4, y1: 1.4 });
  svg('rect', { x: BOX.l, y: P.Y(1), width: BOX.r - BOX.l, height: P.Y(0) - P.Y(1), fill: 'var(--panel)' }, s);
  text(s, BOX.r - 8, P.Y(1) + 22, '확률이 될 수 있는 곳 (0 ~ 1)', { 'text-anchor': 'end', class: 't-muted', 'font-size': 15 });
  P.axes({ xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [-0.4, 0, 0.5, 1, 1.4], xl: '풍속 x (m/s)', yl: '나쁨 여부', grid: false, yf: v => f(v, 1).replace(/\.0$/, '') });
  s.append(P.g);
  svg('line', { x1: BOX.l, x2: BOX.r, y1: P.Y(0), y2: P.Y(0), stroke: 'var(--muted)', 'stroke-dasharray': '4 4' }, s);
  dots(P, s);
  legend(s, BOX.r - 196, BOX.t - 12);
  const line = svg('path', { d: S.curveD(yhat, P.X, P.Y, 0, 7), stroke: 'var(--ink)', 'stroke-width': 3, fill: 'none' }, s);
  const mk = svg('circle', { r: 8, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 3 }, s);
  const lab = text(s, 0, 0, '', { 'text-anchor': 'middle', class: 't-b halo', 'font-size': 17 });
  let shown = false, x = 1;
  const side = $('side1'), info = h('div', { class: 'info' });
  const bLine = btn('직선 맞추기', () => { shown = true; bLine.disabled = true; draw(); }, { class: 'main' });
  side.append(h('div', { class: 'btns' }, bLine));
  S.slider(side, { label: '풍속 x', min: 0, max: 7, step: 0.5, value: x, show: v => `${f(v, 1)} m/s`, onInput: v => { x = v; draw(); } });
  side.append(info);
  function draw() {
    line.style.display = mk.style.display = lab.style.display = shown ? '' : 'none';
    const v = yhat(x);
    S.setA(mk, { cx: P.X(x), cy: P.Y(v) });
    S.setA(lab, { x: P.X(x), y: P.Y(v) - 16 }); lab.textContent = f2(v);
    info.innerHTML = !shown ? '먼저 [직선 맞추기]를 눌러 보세요.'
      : `직선: ŷ = ${f2(LS.a)}x + ${f2(LS.b)}<br>풍속 ${f(x, 1)} m/s → ŷ = <span class="big">${f2(v)}</span><br>${v < 0 ? '<b>0보다 작습니다. 확률이 될 수 없습니다.</b>' : v > 1 ? '<b>1보다 큽니다. 확률이 될 수 없습니다.</b>' : '아직은 0과 1 사이입니다. 더 센 바람으로 가 보세요.'}`;
  }
  draw();
  S.Check($('chk1'), { id: 1, step: 's1', q: `6 m/s에서 직선의 예측값은 ${f2(yhat(6))}입니다. 이 값을 '나쁨일 확률'로 쓸 수 있을까요?`, choices: [
    { t: '쓸 수 없다. 확률은 0보다 작을 수 없다.', ok: true, fb: '맞습니다. 직선은 0과 1 밖으로 나가므로, 값을 0~1로 바꾸는 함수가 필요합니다.' },
    { t: '쓸 수 있다. 0에 가까우므로 거의 0%라는 뜻이다.', fb: '−0.12%라는 확률은 없습니다. 확률의 범위를 떠올려 보세요.' },
  ] });
}

/* ---------- Step 2: S자 함수 σ(z) ---------- */
{
  const s = S.canvas('fig2', W, HH);
  const P = S.plane(s, BOX, { x0: -6, x1: 6, y0: -0.05, y1: 1.05 });
  P.axes({ xt: [-6, -4, -2, 0, 2, 4, 6], yt: [0, 0.5, 1], xl: 'z', yl: 'σ(z)', yf: v => f(v, 1).replace(/\.0$/, '') }); s.append(P.g);
  svg('line', { x1: P.X(0), x2: P.X(0), y1: BOX.t, y2: BOX.b, stroke: 'var(--line)', 'stroke-width': 1.5 }, s);
  svg('path', { d: S.curveD(G.sigmoid, P.X, P.Y, -6, 6), stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
  const vg = svg('line', { stroke: 'var(--accent)', 'stroke-dasharray': '5 5', 'stroke-width': 2 }, s);
  const hg = svg('line', { stroke: 'var(--accent)', 'stroke-dasharray': '5 5', 'stroke-width': 2 }, s);
  const pt = svg('circle', { r: 9, fill: 'var(--accent)' }, s);
  const lab = text(s, 0, 0, '', { class: 't-accent t-b halo', 'font-size': 18 });
  const side = $('side2'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  let z = 2;
  S.slider(side, { label: '직선값 z', min: -6, max: 6, step: 0.5, value: z, show: v => f(v, 1), onInput: v => { z = v; draw(); } });
  info.append(eq, h('div', { id: 'tbl2' }));
  side.append(info);
  const tbl = h('table', {}, h('tr', {}, h('th', {}, 'z'), ...[-4, -2, 0, 2, 4].map(v => h('td', { class: 'n' }, f(v, 0)))),
    h('tr', {}, h('th', {}, 'σ(z)'), ...[-4, -2, 0, 2, 4].map(v => h('td', { class: 'n' }, f2(G.sigmoid(v))))));
  $('tbl2').append(tbl);
  function draw() {
    const p = G.sigmoid(z);
    S.setA(vg, { x1: P.X(z), x2: P.X(z), y1: BOX.b, y2: P.Y(p) });
    S.setA(hg, { x1: BOX.l, x2: P.X(z), y1: P.Y(p), y2: P.Y(p) });
    S.setA(pt, { cx: P.X(z), cy: P.Y(p) });
    S.setA(lab, { x: P.X(z) + (z > 3 ? -70 : 14), y: P.Y(p) + (p > 0.8 ? 28 : -12) }); lab.textContent = f2(p);
    tex(eq, `\\sigma(${f(z, 1)}) = \\frac{1}{1 + e^{${z <= 0 ? f(-z, 1) : '-' + f(z, 1)}}} = \\frac{1}{1 + ${f(Math.exp(-z), 3)}} \\approx ${f2(p)}`);
  }
  draw();
  tex($('why2'), '\\sigma(z) = \\frac{1}{1 + e^{-z}}');
  S.Check($('chk2'), { id: 2, step: 's2', q: 'σ(0)의 값은 얼마일까요?', answer: 0.5, fb: '맞습니다. e⁰ = 1이므로 σ(0) = 1/(1 + 1) = 0.5. 확률 50%의 자리는 z = 0입니다.', hint: 'e⁰ = 1을 식에 넣어 보세요.' });
}

/* ---------- Step 3: 곡선을 점에 맞추기 ---------- */
const fit = S.store.get('s3:fit', { a: 1, b: -1 });
{
  const s = S.canvas('fig3', W, HH);
  const P = S.plane(s, BOX, { x0: 0, x1: 7, y0: -0.08, y1: 1.08 });
  P.axes({ xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [0, 0.5, 1], xl: '풍속 x (m/s)', yl: '나쁨 확률 p', yf: v => f(v, 1).replace(/\.0$/, '') }); s.append(P.g);
  const zoneL = svg('rect', { y: BOX.t, height: BOX.b - BOX.t, fill: 'var(--accent)', opacity: 0.07 }, s);
  const bl = svg('line', { y1: BOX.t, y2: BOX.b, stroke: 'var(--ink)', 'stroke-dasharray': '6 5', 'stroke-width': 2 }, s);
  const blT = text(s, 0, BOX.b - 12, '', { 'text-anchor': 'middle', class: 't-b halo', 'font-size': 16 });
  const cv = svg('path', { stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
  const pred = i => (G.sigmoid(fit.a * xs[i] + fit.b) >= 0.5 ? 1 : 0);
  const D = dots(P, s, { hollow: i => pred(i) !== ys[i] });
  legend(s, BOX.r - 196, BOX.t - 12);
  text(s, BOX.r - 290, BOX.t - 12, '○ 틀린 날', { class: 't-muted', 'font-size': 15 });
  const side = $('side3'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  const sa = S.slider(side, { label: '기울기 a', min: -4, max: 4, step: 0.5, value: fit.a, show: v => f(v, 1), onInput: v => { fit.a = v; draw(); } });
  const sb = S.slider(side, { label: '절편 b', min: -6, max: 12, step: 0.5, value: fit.b, show: v => f(v, 1), onInput: v => { fit.b = v; draw(); } });
  const nums = S.numbers(side, ['결정 경계', '맞힌 날']);
  info.append(eq); side.append(info);
  side.append(h('div', { class: 'btns' }, btn('예제 값 (a = −2, b = 6)', () => { fit.a = -2; fit.b = 6; sa.set(-2); sb.set(6); draw(); })));
  function draw() {
    S.store.set('s3:fit', fit);
    cv.setAttribute('d', S.curveD(x => G.sigmoid(fit.a * x + fit.b), P.X, P.Y, 0, 7));
    const bd = fit.a ? -fit.b / fit.a : NaN, inR = Number.isFinite(bd) && bd >= 0 && bd <= 7;
    bl.style.display = blT.style.display = inR ? '' : 'none';
    if (inR) { S.setA(bl, { x1: P.X(bd), x2: P.X(bd) }); S.setA(blT, { x: P.X(bd) }); blT.textContent = `x = ${f2(bd)}`; }
    // '나쁨'으로 예보하는 쪽을 옅게 칠한다
    const cb = S.clamp(bd, 0, 7);
    const [L0, L1] = fit.a === 0 ? (fit.b >= 0 ? [0, 7] : [0, 0]) : fit.a < 0 ? [0, cb] : [cb, 7];
    S.setA(zoneL, { x: P.X(L0), width: Math.max(0, P.X(L1) - P.X(L0)) });
    D.draw();
    const ok = xs.filter((_, i) => pred(i) === ys[i]).length;
    nums.set('결정 경계', Number.isFinite(bd) ? `${f2(bd)} m/s` : '없음');
    nums.set('맞힌 날', `${ok} / 8`);
    tex(eq, fit.a ? `z = ${lin(fit.a, fit.b)},\\quad x = -\\frac{b}{a} = -\\frac{${f(fit.b, 1)}}{${f(fit.a, 1)}} = ${f2(bd)}` : `a = 0 \\text{이면 곡선이 평평해서 경계가 없습니다}`);
    fit.correct = ok; fit.boundary = Number.isFinite(bd) ? +bd.toFixed(2) : null;
  }
  draw();
  tex($('why3'), '\\sigma(ax + b) = 0.5 \\iff ax + b = 0 \\iff x = -\\frac{b}{a}');
  S.Check($('chk3'), { id: 3, step: 's3', q: 'a = −2, b = 6이면 확률이 50%가 되는 풍속(결정 경계)은 몇 m/s일까요?', answer: 3, unit: 'm/s', fb: '맞습니다. x = −6/(−2) = 3. 3 m/s보다 바람이 약하면 \'나쁨\'으로 예보합니다.', hint: 'x = −b/a에 넣어 보세요.' });
}

/* ---------- Step 4: 활성화 함수 갈아끼우기 ---------- */
const act = S.store.get('s4:act', { k: 'sigmoid' });
{
  const AT = G.actTable(xs);              // z = −2x + 6 → 4, 3, 2, 1, −1, −2, −4, −6
  const Y0 = -1.5, Y1 = 4.5, Z0 = -7, Z1 = 7;
  const LATEX = {
    identity: 'g(z) = z',
    step: 'g(z) = \\begin{cases} 1 & (z \\ge 0) \\\\ 0 & (z < 0) \\end{cases}',
    sigmoid: 'g(z) = \\sigma(z) = \\frac{1}{1 + e^{-z}}',
    tanh: 'g(z) = \\tanh z = \\frac{e^{z} - e^{-z}}{e^{z} + e^{-z}}',
    relu: 'g(z) = \\max(0,\\ z)',
  };
  // [출력 범위, 확률로 읽기, 학습, 한 줄 설명]
  const NOTE = {
    identity: ['−∞ ~ ∞', '아니요', '됨', 'g′ = 1이라 학습은 되지만, Step 1의 직선 그대로라 0과 1 밖으로 나갑니다.'],
    step: ['0, 1뿐', '아니요', '안 됨', '예/아니요만 말하고 "얼마나"를 말하지 못합니다. 어디서나 g′ = 0이라 a, b를 고칠 방향이 없습니다.'],
    sigmoid: ['0 ~ 1', '예', '됨', '0과 1 사이의 값을 내고, z가 클수록 커지며, 어디서나 g′ = σ(1 − σ) > 0입니다.'],
    tanh: ['−1 ~ 1', '아니요', '됨', 'S자 모양은 같지만 z < 0이면 음수가 나와 확률이 될 수 없습니다.'],
    relu: ['0 ~ ∞', '아니요', 'z < 0 멈춤', '1을 넘는 값이 나오고, z < 0인 날은 모두 0이며 그곳에서 g′ = 0입니다.'],
  };
  const side = $('side4'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' }), tblBox = h('div', { class: 'info', style: 'overflow-x:auto' });
  S.choice(side, Object.entries(G.ACTS).map(([v, A]) => ({ t: A.name, v })), { value: act.k, label: '끼울 함수 g', onPick: v => { act.k = v; draw(); } });
  let z = 2;
  S.slider(side, { label: '직선값 z', min: -6, max: 6, step: 0.5, value: z, show: v => f(v, 1), onInput: v => { z = v; draw(); } });
  const nums = S.numbers(side, ['출력 범위', '확률로 읽기', '학습']);
  const note = h('p', {});
  info.append(note, eq); side.append(info, tblBox);
  function draw() {
    S.store.set('s4:act', act);
    const A = G.ACTS[act.k], s = S.canvas('fig4', W, HH);
    const P = S.plane(s, BOX, { x0: Z0, x1: Z1, y0: Y0, y1: Y1 });
    svg('rect', { x: BOX.l, y: P.Y(1), width: BOX.r - BOX.l, height: P.Y(0) - P.Y(1), fill: 'var(--panel)' }, s);
    text(s, BOX.l + 8, P.Y(1) - 8, '확률이 될 수 있는 곳 (0 ~ 1)', { class: 't-muted', 'font-size': 15 });
    P.axes({ xt: [-6, -4, -2, 0, 2, 4, 6], yt: [-1, 0, 0.5, 1, 2, 3, 4], xl: '직선값 z = −2x + 6', yl: 'g(z)', grid: false, yf: v => f(v, 1).replace(/\.0$/, '') }); s.append(P.g);
    svg('line', { x1: P.X(0), x2: P.X(0), y1: BOX.t, y2: BOX.b, stroke: 'var(--line)', 'stroke-width': 1.5 }, s);
    // 비교용 시그모이드(옅은 점선)
    if (act.k !== 'sigmoid') svg('path', { d: S.curveD(G.sigmoid, P.X, P.Y, Z0, Z1), stroke: 'var(--muted)', 'stroke-width': 2, 'stroke-dasharray': '5 5', fill: 'none' }, s);
    if (act.k === 'step') {
      svg('path', { d: `M${P.X(Z0)},${P.Y(0)}H${P.X(0)}M${P.X(0)},${P.Y(1)}H${P.X(Z1)}`, stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
      svg('circle', { cx: P.X(0), cy: P.Y(0), r: 6, fill: 'var(--bg)', stroke: 'var(--area)', 'stroke-width': 3 }, s);
      svg('circle', { cx: P.X(0), cy: P.Y(1), r: 6, fill: 'var(--area)' }, s);
    } else svg('path', { d: S.curveD(A.fn, P.X, P.Y, Z0, Z1, 280, Y0, Y1), stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
    // 8일(나쁨 주홍, 보통 파랑)을 z 자리에 놓는다. 그림 밖이면 가장자리에 빈 점과 값
    AT.z.forEach((zi, i) => {
      const g = A.fn(zi), out = g < Y0 || g > Y1, cy = P.Y(S.clamp(g, Y0, Y1));
      svg('circle', { cx: P.X(zi), cy, r: 8, fill: out ? 'var(--bg)' : dotColor(ys[i]), stroke: dotColor(ys[i]), 'stroke-width': 3 }, s);
      if (out) text(s, P.X(zi), cy + (g < Y0 ? -14 : 24), f(g, 0), { 'text-anchor': 'middle', class: 't-b halo', 'font-size': 15 });
    });
    legend(s, BOX.r - 196, BOX.t - 12);
    // 지금 z의 값
    const gz = A.fn(z), gd = A.d(z);
    if (gz >= Y0 && gz <= Y1) {
      svg('line', { x1: P.X(z), x2: P.X(z), y1: P.Y(0), y2: P.Y(gz), stroke: 'var(--accent)', 'stroke-dasharray': '5 5', 'stroke-width': 2 }, s);
      svg('circle', { cx: P.X(z), cy: P.Y(gz), r: 4.5, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 2 }, s);
    }
    nums.set('출력 범위', NOTE[act.k][0]);
    nums.set('확률로 읽기', NOTE[act.k][1]);
    nums.set('학습', NOTE[act.k][2]);
    note.textContent = NOTE[act.k][3];
    tex(eq, `\\begin{gathered} ${LATEX[act.k]} \\\\[2pt] g(${f(z, 1)}) = ${f2(gz)},\\quad g'(${f(z, 1)}) = ${f2(gd)} \\end{gathered}`);
    const cell = v => h('td', { class: 'n', style: v < 0 || v > 1 ? 'font-weight:700;color:var(--accent)' : '' }, f2(v));
    tblBox.replaceChildren(h('table', {},
      h('tr', {}, h('th', {}, '날'), ...H8.map(r => h('td', { class: 'n' }, String(r.day)))),
      h('tr', {}, h('th', {}, 'z'), ...AT.z.map(v => h('td', { class: 'n' }, f(v, 0)))),
      h('tr', {}, h('th', {}, 'g(z)'), ...AT.out[act.k].g.map(cell))),
      h('p', { class: 'muted' }, `0과 1 사이에 든 날: ${AT.out[act.k].inUnit} / 8 (밖의 값은 주홍 굵은 글씨)`));
  }
  draw();
  const m4 = $('more4'), t1 = h('div', { class: 'tex' }), t2 = h('div', { class: 'tex' });
  m4.append(
    h('p', {}, 'tanh는 시그모이드를 늘이고 옮긴 함수입니다. 그래서 모양은 같은 S자이고 출력만 −1 ~ 1입니다.'), t1,
    h('p', {}, '시그모이드의 기울기는 z = 0에서 가장 크고(1/4), z가 0에서 멀어질수록 0에 가까워집니다.'), t2,
    h('p', {}, '확률을 내는 마지막 칸에는 시그모이드를 쓰지만, 인공신경망의 중간 층(은닉층)에서는 계산이 간단하고 z > 0에서 기울기가 1로 줄지 않는 ReLU를 많이 씁니다. 다음 단원(인공신경망)에서 다시 만납니다.'));
  tex(t1, '\\tanh z = 2\\sigma(2z) - 1');
  tex(t2, "\\sigma'(z) = \\sigma(z)\\,\\bigl(1 - \\sigma(z)\\bigr) \\le \\tfrac{1}{2}\\cdot\\tfrac{1}{2} = \\tfrac{1}{4}");
  tex($('why4'),'\\text{① } 0 < g(z) < 1 \\qquad \\text{② } z\\text{가 커지면 } g(z)\\text{도 커짐} \\qquad \\text{③ } g\'(z) > 0');
  S.Check($('chk4'), { id: 4, step: 's4', q: '다섯 함수 가운데 출력을 그대로 \'나쁨일 확률\'로 읽고, 1차시처럼 경사하강법으로 학습할 수도 있는 함수는 무엇일까요?', choices: [
    { t: 'tanh', fb: 'tanh는 z < 0이면 음수를 냅니다. 6일(z = −2)의 값 −0.96은 확률이 될 수 없습니다.' },
    { t: '계단 함수', fb: '0과 1만 내므로 "얼마나 나쁨에 가까운지"를 말하지 못하고, 기울기가 0이라 학습도 멈춥니다.' },
    { t: '시그모이드', ok: true, fb: '맞습니다. 0과 1 사이의 값을 내고, z가 클수록 커지며, 어디서나 기울기가 0보다 큽니다.' },
    { t: 'ReLU', fb: 'ReLU는 1일(z = 4)에 4를 냅니다. 확률은 1을 넘을 수 없습니다.' },
  ] });
}

/* ---------- Step 5: 오즈로 읽기 ---------- */
{
  const A = HC.a, B = HC.b, zf = x => A * x + B;
  const MODES = {
    p: { name: '확률 p', y0: -0.05, y1: 1.05, yt: [0, 0.5, 1], fn: x => G.sigmoid(zf(x)) },
    o: { name: '오즈 p/(1 − p)', y0: 0, y1: 20, yt: [0, 5, 10, 15, 20], fn: x => Math.exp(zf(x)) },
    l: { name: '로그 오즈 ln(p/(1 − p))', y0: -8, y1: 8, yt: [-8, -4, 0, 4, 8], fn: zf },
  };
  let mode = 'p', x = 2;
  const side = $('side5'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  S.choice(side, [{ t: '확률', v: 'p' }, { t: '오즈', v: 'o' }, { t: '로그 오즈', v: 'l' }], { value: mode, label: '세로축 눈금', onPick: v => { mode = v; draw(); } });
  S.slider(side, { label: '풍속 x', min: 0, max: 6, step: 0.5, value: x, show: v => `${f(v, 1)} m/s`, onInput: v => { x = v; draw(); } });
  info.append(eq); side.append(info);
  function draw() {
    const M = MODES[mode], s = S.canvas('fig5', W, HH);
    const P = S.plane(s, BOX, { x0: 0, x1: 7, y0: M.y0, y1: M.y1 });
    P.axes({ xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: M.yt, xl: '풍속 x (m/s)', yl: M.name, yf: v => f(v, 1).replace(/\.0$/, '') }); s.append(P.g);
    svg('path', { d: S.curveD(M.fn, P.X, P.Y, 0, 7, 200, M.y0, M.y1), stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
    if (mode === 'l') text(s, P.X(5.2), P.Y(-1.2), '직선!', { class: 't-area t-b halo', 'font-size': 20 });
    if (mode === 'o') text(s, P.X(3.6), P.Y(14), '0보다 크기만 하면 됨', { class: 't-muted halo', 'font-size': 15 });
    const v = M.fn(x);
    if (v >= M.y0 && v <= M.y1) {
      svg('circle', { cx: P.X(x), cy: P.Y(v), r: 9, fill: 'var(--accent)' }, s);
      text(s, P.X(x) + 14, P.Y(v) - 10, f2(v), { class: 't-accent t-b halo', 'font-size': 18 });
    } else text(s, P.X(x) + 8, BOX.t + 18, `${f2(v)} (위로 벗어남)`, { class: 't-accent t-b halo', 'font-size': 16 });
    const z = zf(x), p = G.sigmoid(z), o = Math.exp(z);
    tex(eq, `\\begin{aligned} z &= -2(${f(x, 1)}) + 6 = ${f(z, 1)} \\\\ p &= \\sigma(${f(z, 1)}) \\approx ${f(p, 3)} \\\\ \\text{오즈} &= \\frac{p}{1-p} \\approx ${f2(o)} \\\\ \\ln(\\text{오즈}) &= ${f(z, 1)} = z \\end{aligned}`);
  }
  draw();
  tex($('why5'), '1 - p = \\frac{e^{-z}}{1 + e^{-z}}, \\qquad \\frac{p}{1 - p} = \\frac{1}{e^{-z}} = e^{z}, \\qquad \\ln\\frac{p}{1-p} = z = ax + b');
  S.Check($('chk5'), { id: 5, step: 's5', q: '나쁨 확률이 p = 0.8이면 오즈는 얼마일까요?', answer: 4, fb: '맞습니다. 0.8 / 0.2 = 4. 나쁨일 가능성이 보통일 가능성의 4배라는 뜻입니다.', hint: '오즈 = p / (1 − p)' });
}

/* ---------- Step 6: 컴퓨터가 a, b를 찾는 법 ---------- */
{
  const ETA = 0.5, M = G.logisticMountain(H8);
  let a = 0, b = 0, k = 0;
  const s = S.canvas('fig6', W, HH);
  const P = S.plane(s, BOX, { x0: 0, x1: 7, y0: -0.08, y1: 1.08 });
  P.axes({ xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [0, 0.5, 1], xl: '풍속 x (m/s)', yl: '나쁨 확률 p', yf: v => f(v, 1).replace(/\.0$/, '') }); s.append(P.g);
  const ghost = svg('path', { stroke: 'var(--muted)', 'stroke-width': 2, 'stroke-dasharray': '4 5', fill: 'none' }, s);
  const bl = svg('line', { y1: BOX.t, y2: BOX.b, stroke: 'var(--ink)', 'stroke-dasharray': '6 5', 'stroke-width': 2 }, s);
  const cv = svg('path', { stroke: 'var(--area)', 'stroke-width': 4, fill: 'none' }, s);
  dots(P, s); legend(s, BOX.r - 196, BOX.t - 12);
  const side = $('side6'), eq = h('div', { class: 'tex' });
  let busy = false;
  const run = async n => {
    if (busy) return; busy = true;
    const prev = [a, b]; ghost.setAttribute('d', S.curveD(x => G.sigmoid(prev[0] * x + prev[1]), P.X, P.Y, 0, 7));
    const per = Math.max(1, Math.ceil(n / 25));
    for (let i = 0; i < n; i += per) { for (let j = 0; j < per && i + j < n; j++) { [a, b] = G.gdStepLogi(M, a, b, ETA); k++; } draw(); if (n > 1) await S.tween(30, () => {}); }
    busy = false; draw();
    if (k >= 100) S.markDone('s6');
  };
  side.append(h('div', { class: 'btns' }, btn('한 걸음', () => run(1), { class: 'main' }), btn('100걸음', () => run(100)), btn('처음으로', () => { a = 0; b = 0; k = 0; ghost.setAttribute('d', ''); draw(); })));
  const nums = S.numbers(side, ['걸음', 'a', 'b', '경계', '로그 손실']);
  side.append(h('div', { class: 'info' }, eq));
  function draw() {
    cv.setAttribute('d', S.curveD(x => G.sigmoid(a * x + b), P.X, P.Y, 0, 7));
    const bd = a ? -b / a : NaN, inR = Number.isFinite(bd) && bd >= 0 && bd <= 7;
    bl.style.display = inR ? '' : 'none'; if (inR) S.setA(bl, { x1: P.X(bd), x2: P.X(bd) });
    nums.set('걸음', String(k)); nums.set('a', f2(a)); nums.set('b', f2(b)); nums.set('경계', inR ? `${f2(bd)} m/s` : '–'); nums.set('로그 손실', f(M.L(a, b), 3));
    const [ga, gb] = M.grad(a, b);
    tex(eq, `\\begin{aligned} \\tfrac{1}{n}\\\sum(p_i - y_i)x_i &= ${f(ga, 3)} \\\\ \\tfrac{1}{n}\\\sum(p_i - y_i) &= ${f(gb, 3)} \\\\ a &\\leftarrow ${f2(a)} - ${ETA} \\times (${f(ga, 3)}) \\\\ b &\\leftarrow ${f2(b)} - ${ETA} \\times (${f(gb, 3)}) \\end{aligned}`);
  }
  draw();
  tex($('why6'), '\\begin{aligned} \\text{1차시:}\\quad a &\\leftarrow a - \\eta \\cdot \\tfrac{2}{n}\\\sum(\\hat y_i - y_i)\\,x_i \\\\ \\text{2차시:}\\quad a &\\leftarrow a - \\eta \\cdot \\tfrac{1}{n}\\\sum(p_i - y_i)\\,x_i \\end{aligned}');
  const rows = [0.9, 0.5, 0.01].map(p => h('tr', {}, h('td', { class: 'n' }, String(p)), h('td', { class: 'n' }, f2(G.sqErr(1, p))), h('td', { class: 'n' }, f2(G.logErr(1, p)))));
  $('more6').append(
    h('p', { html: '실제로 나쁨(y = 1)이었던 날, 모델이 나쁨 확률 p를 말했다고 합시다. 로그 손실은 −ln p입니다.' }),
    h('div', { class: 'table-wrap' }, h('table', {}, h('tr', {}, h('th', { class: 'n' }, '예측 p'), h('th', { class: 'n' }, '제곱 오차 (1 − p)²'), h('th', { class: 'n' }, '로그 손실 −ln p')), rows)),
    h('p', { html: '"1%라고 자신 있게 틀린" 경우 제곱 오차는 1을 넘지 못하지만, 로그 손실은 4.61로 크게 벌을 줍니다. 그래서 학습이 틀린 확신을 빨리 고칩니다.' }));
  S.Check($('chk6'), { id: 6, step: 's6', q: '1차시와 2차시의 갱신식에서 같은 점은 무엇일까요?', choices: [
    { t: '둘 다 (예측 − 실제)에 x를 곱해 평균한 값의 반대쪽으로 a를 움직인다.', ok: true, fb: '맞습니다. 손실은 달라도 "틀린 만큼, x가 큰 날일수록 많이" 고친다는 모양이 같습니다.' },
    { t: '둘 다 제곱 오차를 손실로 쓴다.', fb: '2차시는 제곱 오차 대신 로그 손실을 씁니다.' },
    { t: '둘 다 예측값이 직선 ax + b이다.', fb: '2차시의 예측값은 σ(ax + b)인 S자 곡선입니다.' },
  ] });
}

/* ---------- 손계산: a = −2, b = 6 ---------- */
const PDAYS = [0, 2, 4, 5];   // p를 계산하는 날(1·3·5·6일, z = 4, 2, −1, −2)
const calc = S.CalcFields('s3:hand', { onChange: () => calcAfter() });
{
  const rows = H8.map((r, i) => h('tr', {}, h('td', {}, String(r.day)), h('td', {}, String(r.wind)), h('td', {}, String(r.bad)),
    h('td', {}, calc.field(`z${i}`, HC.z[i], `${r.day}일 직선값 z`)),
    h('td', {}, PDAYS.includes(i) ? calc.field(`p${i}`, HC.p[i], `${r.day}일 확률 p`) : h('span', { class: 'muted' }, '·'))));
  $('calcTable').append(h('table', { class: 'calc' }, h('thead', {}, h('tr', {}, ['날', '풍속 x', '실제 y', 'z = −2x + 6', 'p = 1/(1 + e⁻ᶻ)'].map(t => h('th', {}, t)))), h('tbody', {}, rows)));
  $('calcEqs').append(
    h('label', {}, '결정 경계 x = −b/a =', calc.field('bd', HC.boundary, '결정 경계'), 'm/s'),
    h('label', {}, 'z ≥ 0인 날을 \'나쁨\'으로 예보할 때 맞힌 날 수 =', calc.field('ok', HC.correct, '맞힌 날 수'), '일'),
    h('label', {}, '3일(x = 2)의 로그 오즈 ln(p/(1 − p)) =', calc.field('lo', HC.logOddsPick, '3일의 로그 오즈')));
}
function calcAfter() {
  if (calc.allOk()) { $('calcMsg').textContent = '모두 맞았습니다! p ≥ 0.5와 z ≥ 0은 같은 말이라서, 예보는 z의 부호만 보면 됩니다.'; S.markDone('hand'); }
  else $('calcMsg').textContent = '';
}
calcAfter();

/* ---------- 정리 확인 문제 · 스프레드시트 · 결과 ---------- */
S.initPage({
  n: 3, prefix: 's3', frame: ['모델', '손실', '최적화'],
  review: [
    { q: 'Step 3에서 8일 중 7일까지는 맞힐 수 있지만, 경계를 어디에 두어도 8일을 모두 맞힐 수는 없습니다. 그 까닭은 무엇일까요?', choices: [
      { t: '보통인 4일(2.5 m/s)보다 바람이 센 5일(3.5 m/s)이 나쁨이라, 경계 하나로는 둘을 가를 수 없다.', ok: true, fb: '맞습니다. 풍속 순서와 나쁨/보통이 한 번 뒤섞여 있어서, 경계를 어디에 두어도 한 날은 틀립니다.' },
      { t: '시그모이드 곡선은 0과 1에 끝내 닿지 않기 때문이다.', fb: '예보는 p ≥ 0.5로 정하므로 곡선이 0, 1에 닿지 않아도 맞힐 수 있습니다. 자료의 순서를 보세요.' },
      { t: 'a, b를 정수로만 고를 수 있기 때문이다.', fb: 'a, b를 아무리 곱게 골라도 경계는 한 곳뿐입니다. 2.5 m/s와 3.5 m/s의 날을 보세요.' },
    ] },
    { q: '결정 경계 x = −b/a는 그대로 두고 |a|만 키우면 S자 곡선은 어떻게 바뀔까요?', choices: [
      { t: '경계 근처에서 더 가파르게 바뀌어 계단 모양에 가까워진다.', ok: true, fb: '맞습니다. |a|가 클수록 풍속이 조금만 달라져도 확률이 크게 바뀝니다. a의 부호는 곡선이 올라가는지 내려가는지를 정합니다.' },
      { t: '곡선이 오른쪽으로 옮겨 간다.', fb: '경계 −b/a를 그대로 두었으니 50%의 자리는 움직이지 않습니다.' },
      { t: '곡선이 위아래로 뒤집힌다.', fb: '뒤집히는 것은 a의 부호를 바꿀 때입니다.' },
    ] },
    { q: 'Step 4에서 시그모이드 대신 계단 함수를 끼우면, 출력은 0과 1뿐이라 확률처럼 보여도 Step 6처럼 학습할 수 없습니다. 그 까닭은 무엇일까요?', choices: [
      { t: '계단 함수는 어디서나 기울기 g′(z)가 0이라, 손실의 기울기도 0이 되어 a, b를 고칠 방향이 없다.', ok: true, fb: '맞습니다. 경사하강법은 기울기만큼 움직이는데, 합성함수의 미분에서 g′(z) = 0이 곱해지면 걸음이 0이 됩니다.' },
      { t: '계단 함수의 출력이 0과 1 밖으로 나가기 때문이다.', fb: '계단 함수의 출력은 0 또는 1뿐이라 범위는 문제없습니다. 기울기를 보세요.' },
      { t: '계단 함수로는 결정 경계가 생기지 않기 때문이다.', fb: 'z = 0에서 0과 1이 갈리므로 경계는 생깁니다(x = 3). 학습에 쓰이는 것은 기울기입니다.' },
    ] },
    { q: 'a = −2, b = 6일 때 풍속 4 m/s의 로그 오즈 ln(p/(1 − p))는 얼마일까요?', answer: -2, fb: '맞습니다. 로그 오즈는 z = ax + b와 같으므로 −2 × 4 + 6 = −2. 그래서 로그 오즈 그래프는 직선입니다.', hint: 'Step 5: 로그 오즈 = z = ax + b' },
    { q: 'Step 6에서 [100걸음]을 10번(1000걸음) 누르면 곡선이 거의 멈춥니다. 이때 결정 경계는 몇 m/s일까요? (소수 둘째 자리까지)', answer: 3.06, tol: 0.02, unit: 'm/s', fb: '맞습니다. 약 3.06 m/s. Step 3에서 손으로 맞춘 경계 3 m/s와 거의 같은 자리입니다.', hint: 'Step 6에서 걸음이 1000이 될 때까지 [100걸음]을 누르고 경계 칸을 읽어 보세요.' },
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-hand8-logistic.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'x', label: '풍속 x', digits: 1 }, { key: 'y', label: '나쁨 y' }, { key: 'z', label: 'z', digits: 1 }, { key: 'p', label: 'p', digits: 3 }, { key: 'o', label: '오즈', digits: 3 }],
  rows: () => H8.map((r, i) => ({ day: r.day, x: r.wind, y: r.bad, z: HC.z[i], p: G.sigmoid(HC.z[i]), o: Math.exp(HC.z[i]) })),
  formulas: ['H1 = a (−2),  H2 = b (6)', 'D2 (z):   =$H$1*B2+$H$2', 'E2 (p):   =1/(1+EXP(-D2))', 'F2 (오즈): =E2/(1-E2)', 'G2 (로그 오즈): =LN(F2)'],
});
S.ResultCode($('result'), { prefix: 'AIM3', payload: () => ({ review: S.reviewReport(), act: act.k, a: fit.a, b: fit.b, boundary: fit.boundary, correct: fit.correct, hand: calc.report() }) });
