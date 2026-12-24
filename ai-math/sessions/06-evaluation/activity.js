/* 6차시 「예보 성적표」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 혼동행렬 → 2 성적(정확도·정밀도·재현율·F1) → 3 임계값 시소 → 4 ROC·AUC(세 모델) → 5 상황 카드
 * → 6 세 모델 합치기(확률 평균, AUC 0.980) → 쌍 맞히기(AUC = 바르게 줄 세운 쌍 비율) → 정리 확인 문제. 손계산 카드는 없다(2026-12-24).
 * 계산은 eval-math.js, 데이터는 data/air-log.json의 eval(20일, 세 모델의 나쁨 확률). 경보 규칙: p ≥ t. */
import { loadData } from '../../assets/data.js';
import { SheetPanel } from '../../assets/common.js';
import * as S from '../../assets/steps.js';
import * as G from './eval-math.js';

const { f, f2, h, btn, svg, text, tex, $ } = S;
let data;
try { data = await loadData('../../data/air-log.json'); }
catch (e) { $('boot').textContent = `데이터(data/air-log.json)를 읽지 못했습니다: ${e.message}`; throw e; }

const EV = data.eval, MODELS = G.MODELS, NAME = Object.fromEntries(MODELS.map(m => [m.key, m.name]));
const nBad = EV.filter(r => r.bad).length;
const badCol = b => (b ? 'var(--accent)' : 'var(--blue)');
const MCOL = { pLogistic: 'var(--area)', pTree: 'var(--muted)', pBayes: 'var(--blue)' };
const pc = v => (Number.isFinite(v) ? `${f(v * 100, 1).replace(/\.0$/, '')}%` : '계산 불가');
const tShow = v => (v > 1 ? '모두 보통 (경보 없음)' : f2(v));

/* ---------- 함께 쓰는 상태: 모델과 임계값 ---------- */
const st = S.store.get('s6:st', { m: 'pLogistic', t: 0.5 });
const subs = [];
const setSt = patch => { Object.assign(st, patch); S.store.set('s6:st', st); subs.forEach(fn => fn()); };
function modelPick(root) {
  const c = S.choice(root, MODELS.map(m => ({ t: m.name, v: m.key })), { value: st.m, label: '모델 고르기', onPick: v => setSt({ m: v }) });
  subs.push(() => c.set(st.m));
}
function tSlider(root) {
  const sl = S.slider(root, { label: '임계값 t (이 확률 이상이면 경보)', min: 0, max: 1.01, step: 0.01, value: st.t, show: tShow, onInput: v => setSt({ t: v }) });
  subs.push(() => { if (Math.abs(sl.value - st.t) > 1e-9) sl.set(st.t); });
}
const cur = () => G.at(EV, st.m, st.t);

/* ---------- Step 1: 경보의 네 칸 ---------- */
{
  const W = 600, HH = 360, l = 40, r = 572, base = 300, X = p => l + p * (r - l);
  const side = $('side1');
  modelPick(side); tSlider(side);
  const mat = h('div', { class: 'calc-wrap' }); side.append(mat);
  function draw() {
    const s = S.canvas('fig1', W, HH), t = st.t;
    const zx = X(Math.min(t, 1.0));
    if (t <= 1) svg('rect', { x: zx, y: 20, width: r - zx, height: base - 20, fill: 'var(--accent)', opacity: 0.07 }, s);
    svg('line', { x1: l, x2: r, y1: base, y2: base, stroke: 'var(--muted)', 'stroke-width': 1.5 }, s);
    [0, 0.25, 0.5, 0.75, 1].forEach(v => { svg('line', { x1: X(v), x2: X(v), y1: base, y2: base + 6, stroke: 'var(--muted)' }, s); text(s, X(v), base + 26, String(v), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 15 }); });
    text(s, r, base + 50, '모델이 낸 나쁨 확률 p', { 'text-anchor': 'end', class: 't-b', 'font-size': 16 });
    // 점 쌓기: 가까운 점은 위로 쌓는다
    const rows = EV.map(r0 => ({ r: r0, p: r0[st.m] })).sort((a, b) => a.p - b.p || b.r.bad - a.r.bad);
    const placed = [];
    rows.forEach(d => {
      let k = 0; while (placed.some(q => Math.abs(q.x - X(d.p)) < 20 && q.k === k)) k++;
      const x = X(d.p), y = base - 16 - k * 24; placed.push({ x, k });
      const alarm = d.p >= t, right = alarm === !!d.r.bad;
      svg('circle', { cx: x, cy: y, r: 10, fill: right ? badCol(d.r.bad) : 'var(--bg)', stroke: badCol(d.r.bad), 'stroke-width': 3 }, s);
    });
    if (t <= 1) {
      svg('line', { x1: zx, x2: zx, y1: 20, y2: base, stroke: 'var(--ink)', 'stroke-width': 2.5, 'stroke-dasharray': '7 5' }, s);
      text(s, Math.min(zx + 8, r - 90), 40, '경보 울림 →', { class: 't-accent t-b halo', 'font-size': 16 });
      text(s, Math.max(zx - 8, l + 110), 40, '← 안 울림', { 'text-anchor': 'end', class: 't-muted t-b halo', 'font-size': 16 });
    } else text(s, (l + r) / 2, 40, '임계값이 1보다 커서 경보가 한 번도 울리지 않습니다', { 'text-anchor': 'middle', class: 't-muted t-b', 'font-size': 16 });
    svg('circle', { cx: l + 8, cy: HH - 14, r: 7, fill: 'var(--accent)' }, s); text(s, l + 20, HH - 9, '실제 나쁨', { 'font-size': 14 });
    svg('circle', { cx: l + 108, cy: HH - 14, r: 7, fill: 'var(--blue)' }, s); text(s, l + 120, HH - 9, '실제 보통', { 'font-size': 14 });
    svg('circle', { cx: l + 208, cy: HH - 14, r: 7, fill: 'var(--bg)', stroke: 'var(--muted)', 'stroke-width': 2.5 }, s); text(s, l + 220, HH - 9, '빈 점 = 틀린 예보', { 'font-size': 14 });
    const m = cur();
    const cell = (name, code, v, ok) => h('td', { style: `font-size:17px;${ok ? '' : 'color:var(--bad)'}` }, h('b', {}, `${name} ${v}`), h('br'), h('span', { class: 'small muted' }, code));
    mat.replaceChildren(h('table', { class: 'calc' },
      h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, '경보 울림'), h('th', {}, '안 울림'))),
      h('tbody', {},
        h('tr', {}, h('th', {}, `실제 나쁨 (${nBad})`), cell('적중', 'TP', m.TP, true), cell('놓침', 'FN', m.FN, false)),
        h('tr', {}, h('th', {}, `실제 보통 (${EV.length - nBad})`), cell('헛경보', 'FP', m.FP, false), cell('조용히 맞힘', 'TN', m.TN, true)))));
  }
  subs.push(draw); draw();
  S.Check($('chk1'), { id: 1, step: 's1', q: '로지스틱 모델, 임계값 0.5에서 헛경보(FP)는 며칠일까요?', answer: 1, unit: '일', fb: '맞습니다. 20일 중 보통인데 경보가 울린 날은 14일(확률 0.97) 하루뿐입니다.', hint: '로지스틱을 고르고 t = 0.50에 놓은 뒤 표의 헛경보 칸을 보세요.' });
}

/* ---------- Step 2: 성적 매기기 ---------- */
{
  const W = 560, HH = 340;
  const side = $('side2');
  modelPick(side); tSlider(side);
  side.append(h('div', { class: 'btns' }, btn('모두 \'보통\'으로 예보', () => setSt({ t: G.T_NONE })), btn('t = 0.5로', () => setSt({ t: 0.5 }))));
  const info = h('div', { class: 'info' }); side.append(info);
  function draw() {
    const m = cur(), s = S.canvas('fig2', W, HH), L = 150, R = 540;
    const rows = [
      { n: '정확도', v: m.accuracy, fr: `(${m.TP} + ${m.TN}) / 20` },
      { n: '정밀도', v: m.precision, fr: `${m.TP} / (${m.TP} + ${m.FP})` },
      { n: '재현율', v: m.recall, fr: `${m.TP} / (${m.TP} + ${m.FN})` },
      { n: 'F1', v: m.f1, fr: '정밀도와 재현율의 조화평균' },
    ];
    text(s, 20, 30, `${NAME[st.m]} · 임계값 ${tShow(st.t)}`, { class: 't-b', 'font-size': 17 });
    rows.forEach((r, i) => {
      const y = 56 + i * 70;
      text(s, 20, y + 26, r.n, { class: 't-b', 'font-size': 18 });
      svg('rect', { x: L, y, width: R - L, height: 34, rx: 6, fill: 'var(--panel)' }, s);
      if (Number.isFinite(r.v)) svg('rect', { x: L, y, width: (R - L) * r.v, height: 34, rx: 6, fill: i === 0 ? 'var(--muted)' : i === 3 ? 'var(--area)' : 'var(--blue)' }, s);
      text(s, L + 10, y + 24, pc(r.v), { class: 't-b halo', 'font-size': 18 });
      text(s, L, y + 54, r.fr, { class: 't-muted', 'font-size': 14 });
    });
    info.innerHTML = `적중 ${m.TP} · 헛경보 ${m.FP} · 놓침 ${m.FN} · 조용히 맞힘 ${m.TN}${st.t > 1 ? '<br><b>정확도는 높지만 나쁨을 하나도 잡지 못했습니다(재현율 0%).</b>' : ''}`;
  }
  subs.push(draw); draw();
  tex($('why2'), '\\begin{aligned} \\text{정확도} &= \\frac{TP + TN}{\\text{전체}} & \\text{정밀도} &= \\frac{TP}{TP + FP}\\;(\\text{경보 중 진짜}) \\\\ \\text{재현율} &= \\frac{TP}{TP + FN}\\;(\\text{나쁨 중 잡은 것}) & F_1 &= \\frac{2 \\times \\text{정밀도} \\times \\text{재현율}}{\\text{정밀도} + \\text{재현율}} \\end{aligned}');
  S.Check($('chk2'), { id: 2, step: 's2', q: '20일을 모두 \'보통\'으로 예보하면 정확도는 얼마일까요? (소수로)', answer: 0.55, fb: '맞습니다. 보통인 11일을 다 맞혀 11/20 = 0.55. 하지만 나쁨 9일은 하나도 못 잡아 재현율은 0입니다.', hint: '[모두 \'보통\'으로 예보]를 눌러 보세요.' });
}

/* ---------- Step 3: 임계값 바꾸기 ---------- */
{
  const W = 560, HH = 370, BOX = { l: 64, r: 536, t: 40, b: 300 };
  const side = $('side3');
  modelPick(side); tSlider(side);
  const nums = S.numbers(side, ['정밀도', '재현율', '경보 일수']);
  function draw() {
    const s = S.canvas('fig3', W, HH);
    const P = S.plane(s, BOX, { x0: 0, x1: 1, y0: 0, y1: 1.05 });
    P.axes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.5, 1], xl: '임계값 t', yl: '', yf: v => `${v * 100}%` }); s.append(P.g);
    const line = (key, col, dash) => {
      let d = '', pen = false;
      for (let i = 0; i <= 200; i++) { const t = i / 200, v = G.at(EV, st.m, t)[key]; if (!Number.isFinite(v)) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${P.X(t).toFixed(1)} ${P.Y(v).toFixed(1)}`; pen = true; }
      svg('path', { d, fill: 'none', stroke: col, 'stroke-width': 3.5, 'stroke-dasharray': dash }, s);
    };
    line('recall', 'var(--accent)'); line('precision', 'var(--blue)', '8 5');
    text(s, BOX.l + 8, BOX.t - 14, '— 재현율', { class: 't-accent t-b', 'font-size': 16 });
    text(s, BOX.l + 110, BOX.t - 14, '- - 정밀도', { class: 't-blue t-b', 'font-size': 16 });
    const m = cur();
    if (st.t <= 1) {
      svg('line', { x1: P.X(st.t), x2: P.X(st.t), y1: BOX.t, y2: BOX.b, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, s);
      for (const [v, c] of [[m.recall, 'var(--accent)'], [m.precision, 'var(--blue)']]) if (Number.isFinite(v)) svg('circle', { cx: P.X(st.t), cy: P.Y(v), r: 8, fill: c }, s);
    }
    nums.set('정밀도', pc(m.precision)); nums.set('재현율', pc(m.recall)); nums.set('경보 일수', `${m.TP + m.FP}일`);
  }
  subs.push(draw); draw();
  S.Check($('chk3'), { id: 3, step: 's3', q: '증거 저울 모델에서 재현율 100%를 유지하는 가장 높은 임계값은 얼마일까요?', answer: G.recall100(EV, 'pBayes'), tol: 0.005, fb: `맞습니다. 나쁨인 날 중 가장 낮은 확률이 ${f2(G.recall100(EV, 'pBayes'))}이라, 그보다 높이면 그날을 놓칩니다.`, hint: '증거 저울을 고르고 재현율이 100%에서 떨어지기 직전의 t를 찾아보세요.' });
}

/* ---------- Step 4: ROC 곡선과 AUC ---------- */
{
  const W = 520, HH = 480, BOX = { l: 70, r: 490, t: 40, b: 420 };
  let overlay = false, shown = 99;
  const side = $('side4');
  modelPick(side);
  const row = h('div', { class: 'btns' }); side.append(row);
  row.append(btn('곡선 그리기', async () => { const n = G.rocOf(EV, st.m).length; for (let i = 1; i <= n; i++) { shown = i; draw(); await S.tween(260, () => {}); } shown = 99; draw(); }, { class: 'main' }));
  const ov = btn('세 모델 겹쳐 보기', () => { overlay = !overlay; ov.setAttribute('aria-pressed', String(overlay)); draw(); if (overlay) S.markDone('s4'); }, { 'aria-pressed': 'false' });
  row.append(ov);
  const nums = S.numbers(side, MODELS.map(m => `AUC ${m.name}`));
  MODELS.forEach(m => nums.set(`AUC ${m.name}`, f(G.aucOf(EV, m.key), 3)));
  const info = h('div', { class: 'info' }); side.append(info);
  function draw() {
    const s = S.canvas('fig4', W, HH);
    const P = S.plane(s, BOX, { x0: 0, x1: 1, y0: 0, y1: 1 });
    P.axes({ xt: [0, 0.5, 1], yt: [0, 0.5, 1], xl: '헛경보율 FPR', yl: '재현율 TPR' }); s.append(P.g);
    svg('line', { x1: P.X(0), y1: P.Y(0), x2: P.X(1), y2: P.Y(1), stroke: 'var(--line)', 'stroke-width': 2, 'stroke-dasharray': '6 6' }, s);
    const pts = G.rocOf(EV, st.m), vis = pts.slice(0, shown);
    const poly = vis.map(p => `${P.X(p.fpr).toFixed(1)},${P.Y(p.tpr).toFixed(1)}`).join(' ');
    if (vis.length > 1) svg('polygon', { points: `${poly} ${P.X(vis.at(-1).fpr)},${P.Y(0)} ${P.X(0)},${P.Y(0)}`, fill: MCOL[st.m], opacity: 0.15 }, s);
    if (overlay) MODELS.filter(m => m.key !== st.m).forEach(m => {
      const q = G.rocOf(EV, m.key);
      svg('polyline', { points: q.map(p => `${P.X(p.fpr)},${P.Y(p.tpr)}`).join(' '), fill: 'none', stroke: MCOL[m.key], 'stroke-width': 2.5, 'stroke-dasharray': '6 4' }, s);
      const mid = q[Math.floor(q.length / 2)];
      text(s, P.X(mid.fpr) + 10, P.Y(mid.tpr) + 18, m.name, { class: 'halo', 'font-size': 14, style: `fill:${MCOL[m.key]}` });
    });
    svg('polyline', { points: poly, fill: 'none', stroke: MCOL[st.m], 'stroke-width': 4 }, s);
    vis.forEach(p => svg('circle', { cx: P.X(p.fpr), cy: P.Y(p.tpr), r: 5, fill: MCOL[st.m] }, s));
    const m = cur();
    if (st.t <= 1 && shown === 99) { svg('circle', { cx: P.X(m.fpr), cy: P.Y(m.recall), r: 10, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3 }, s); text(s, P.X(m.fpr) + 14, P.Y(m.recall) + 26, `t = ${f2(st.t)}`, { class: 't-accent t-b halo', 'font-size': 15 }); }
    text(s, P.X(0.55), P.Y(0.18), `AUC = ${f(G.aucOf(EV, st.m), 3)}`, { class: 't-b halo', 'font-size': 20 });
    info.innerHTML = `${NAME[st.m]}: 서로 다른 확률 값 ${G.levels(EV, st.m)}가지 → 꺾이는 점 ${pts.length}개<br>주홍 동그라미는 지금 임계값 t의 위치입니다.`;
  }
  subs.push(draw); draw();
  tex($('why4'), '\\text{AUC} = \\sum \\underbrace{(\\text{FPR}_{k} - \\text{FPR}_{k-1})}_{\\text{밑변}} \\times \\underbrace{\\frac{\\text{TPR}_{k-1} + \\text{TPR}_{k}}{2}}_{\\text{평균 높이}}');
  S.Check($('chk4'), { id: 4, step: 's4', q: '세 모델 중 AUC가 가장 큰 모델은 무엇일까요?', choices: [
    { t: '로지스틱 (S자 곡선)', ok: true, fb: `맞습니다. AUC ${f(G.aucOf(EV, 'pLogistic'), 3)}로 가장 큽니다. 다음은 증거 저울 ${f(G.aucOf(EV, 'pBayes'), 3)}, 질문 나무 ${f(G.aucOf(EV, 'pTree'), 3)}입니다.` },
    { t: '질문 나무', fb: '질문 나무는 확률이 3가지뿐이라 곡선이 성기고 AUC가 가장 작습니다.' },
    { t: '증거 저울', fb: '증거 저울은 두 번째입니다. [세 모델 겹쳐 보기]로 비교해 보세요.' },
  ] });
}

/* ---------- Step 5: 상황 카드 ---------- */
const CARDS = [
  { id: 'A', title: '민감군 보호가 최우선', text: '천식 환자와 어린이집에 문자 경보를 보냅니다. 나쁨인 날을 놓치면 건강 피해가 큽니다.', best: 'recall' },
  { id: 'B', title: '헛경보가 너무 잦다는 민원', text: '경보가 울려도 공기가 괜찮은 날이 많아, 시민들이 경보를 믿지 않게 되었습니다.', best: 'precision' },
];
const METRIC = { accuracy: '정확도', precision: '정밀도', recall: '재현율', f1: 'F1' };
const cards = S.store.get('s6:cards', {});
{
  const side = $('side5');
  const grid = h('div', { style: 'display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))' }); side.append(grid);
  CARDS.forEach(c => {
    const s = cards[c.id] = { metric: null, model: 'pLogistic', t: 0.5, why: '', ...cards[c.id] };
    const box = h('div', { class: 'check' });
    box.append(h('p', { class: 'q plain', html: `상황 ${c.id} · ${c.title}` }), h('p', {}, c.text));
    const save = () => { S.store.set('s6:cards', cards); if (CARDS.every(k => cards[k.id].metric && cards[k.id].why.trim())) S.markDone('s5'); };
    const fb = h('p', { class: 'fb' });
    box.append(h('p', { class: 'small muted' }, '가장 중요하게 볼 지표'));
    S.choice(box, Object.entries(METRIC).map(([v, t]) => ({ t, v })), { value: s.metric, label: '우선 지표', onPick: v => { s.metric = v; save(); upd(); } });
    box.append(h('p', { class: 'small muted' }, '모델'));
    S.choice(box, MODELS.map(m => ({ t: m.name, v: m.key })), { value: s.model, label: '모델', onPick: v => { s.model = v; save(); upd(); } });
    S.slider(box, { label: '임계값 t', min: 0, max: 1, step: 0.01, value: s.t, show: f2, onInput: v => { s.t = v; save(); upd(); } });
    const out = h('div', { class: 'info' }); box.append(out);
    const why = h('textarea', { rows: 2, maxlength: 80, placeholder: '근거 한 줄 (예: 재현율 100%이면서 헛경보가 가장 적다)', 'aria-label': `상황 ${c.id} 근거`, style: 'width:100%;margin-top:8px' });
    why.value = s.why; why.addEventListener('input', () => { s.why = why.value; save(); });
    box.append(why, fb);
    function upd() {
      const m = G.at(EV, s.model, s.t);
      out.innerHTML = `적중 ${m.TP} · 헛경보 ${m.FP} · 놓침 ${m.FN} · 조용히 맞힘 ${m.TN}<br>정밀도 <b>${pc(m.precision)}</b> · 재현율 <b>${pc(m.recall)}</b> · 정확도 ${pc(m.accuracy)}`;
      fb.className = 'fb ' + (s.metric ? (s.metric === c.best ? 'ok' : 'no') : '');
      fb.textContent = !s.metric ? '' : s.metric === c.best ? `좋습니다. 이 상황에서는 ${METRIC[c.best]}이 핵심입니다. 그 값을 높이면서 다른 지표가 너무 나빠지지 않는 모델과 임계값을 찾아보세요.`
        : `이 상황에서 가장 피하고 싶은 것이 '놓침'인지 '헛경보'인지 다시 생각해 보세요.`;
    }
    upd();
    grid.append(box);
  });
  save0();
  function save0() { S.store.set('s6:cards', cards); }
}

/* ---------- Step 6: 세 모델 합치기 ---------- */
const st6 = S.store.get('s6:mix', { keys: ['pLogistic', 'pTree', 'pBayes'], view: 'strip', day: 0 });
const save6 = () => S.store.set('s6:mix', st6);
const MIXNAME = '합친 모델';
{
  const W = 720, HH = 470, L = 170, R = 690, X = p => L + p * (R - L);
  const side = $('side6');
  side.append(h('p', { class: 'small muted' }, '합칠 모델 (확률을 평균)'));
  const tg = h('div', { class: 'btns', role: 'group', 'aria-label': '합칠 모델' });
  const tbs = MODELS.map(m => btn(m.name, () => {
    const on = st6.keys.includes(m.key);
    st6.keys = on ? st6.keys.filter(k => k !== m.key) : MODELS.map(x => x.key).filter(k => k === m.key || st6.keys.includes(k));
    save6(); draw();
  }, { 'aria-pressed': 'false' }));
  tg.append(...tbs); side.append(tg);
  side.append(h('p', { class: 'small muted' }, '보기'));
  S.choice(side, [{ t: '띠로 보기', v: 'strip' }, { t: 'ROC로 보기', v: 'roc' }], { value: st6.view, label: '보기', onPick: v => { st6.view = v; save6(); draw(); } });
  side.append(h('p', { class: 'small muted' }, '살펴볼 날'));
  S.choice(side, [{ t: '없음', v: 0 }, { t: '3일', v: 3 }, { t: '14일', v: 14 }, { t: '11일', v: 11 }], { value: st6.day, label: '살펴볼 날', onPick: v => { st6.day = v; save6(); draw(); } });
  const nums = S.numbers(side, [`AUC ${MIXNAME}`, '가장 좋은 하나', '바르게 줄 세운 쌍']);
  const info = h('div', { class: 'info' }); side.append(info);

  function strip(s, y, key, rows, label, sub, bold) {
    svg('line', { x1: L, x2: R, y1: y, y2: y, stroke: bold ? 'var(--ink)' : 'var(--muted)', 'stroke-width': bold ? 2.5 : 1.5 }, s);
    text(s, 12, y - 22, label, { class: 't-b', 'font-size': bold ? 18 : 16 });
    text(s, 12, y - 2, sub, { class: 't-muted', 'font-size': 14 });
    const placed = [], at = {};
    [...rows].sort((a, b) => a[key] - b[key] || b.bad - a.bad).forEach(r => {
      // 가까운 점은 5개까지 위로 쌓고, 더 많으면 좌우로 줄을 늘린다
      const x0 = X(r[key]); let k = 0; while (placed.some(q => Math.abs(q.x0 - x0) < 15 && q.k === k)) k++;
      placed.push({ x0, k });
      const col = Math.floor(k / 5), x = x0 + (col % 2 ? 1 : -1) * Math.ceil(col / 2) * 14, cy = y - 9 - (k % 5) * 15; at[r.day] = [x, cy];
      svg('circle', { cx: x, cy, r: 7, fill: badCol(r.bad), opacity: st6.day && st6.day !== r.day ? 0.35 : 1 }, s);
    });
    return at;
  }
  function draw() {
    tbs.forEach((b, i) => b.setAttribute('aria-pressed', String(st6.keys.includes(MODELS[i].key))));
    const rows = G.mixRows(EV, st6.keys), s = S.canvas('fig6', W, HH);
    const mixAuc = G.aucOf(rows, G.MIX), best = Math.max(...MODELS.map(m => G.aucOf(EV, m.key)));
    if (st6.view === 'strip') {
      const ys = [100, 200, 300, 420], spots = [];
      MODELS.forEach((m, i) => spots.push(strip(s, ys[i], m.key, EV, m.name, `AUC ${f(G.aucOf(EV, m.key), 3)}${st6.keys.includes(m.key) ? '' : ' · 빠짐'}`, false)));
      svg('rect', { x: 4, y: ys[3] - 92, width: W - 8, height: 110, rx: 10, fill: 'none', stroke: 'var(--area)', 'stroke-width': 2 }, s);
      spots.push(strip(s, ys[3], G.MIX, rows, MIXNAME, st6.keys.length ? `AUC ${f(mixAuc, 3)}` : '모델을 고르세요', true));
      [0, 0.5, 1].forEach(v => text(s, X(v), ys[3] + 22, String(v), { 'text-anchor': 'middle', class: 't-muted', 'font-size': 14 }));
      text(s, R, HH - 6, '가로: 나쁨 확률 · 주홍 = 실제 나쁨 · 파랑 = 실제 보통', { 'text-anchor': 'end', class: 't-muted', 'font-size': 14 });
      if (st6.day) {
        const pts = spots.map(a => a[st6.day]);
        svg('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, s);
        pts.forEach(([x, y]) => svg('circle', { cx: x, cy: y, r: 11, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.5 }, s));
        const [x, y] = pts[0]; text(s, Math.min(Math.max(x, L + 30), R - 30), y - 18, `${st6.day}일`, { 'text-anchor': 'middle', class: 't-b halo', 'font-size': 16 });
      }
    } else {
      const BOX = { l: 80, r: 660, t: 30, b: 400 };
      const P = S.plane(s, BOX, { x0: 0, x1: 1, y0: 0, y1: 1 });
      P.axes({ xt: [0, 0.5, 1], yt: [0, 0.5, 1], xl: '헛경보율 FPR', yl: '재현율 TPR' }); s.append(P.g);
      svg('line', { x1: P.X(0), y1: P.Y(0), x2: P.X(1), y2: P.Y(1), stroke: 'var(--line)', 'stroke-width': 2, 'stroke-dasharray': '6 6' }, s);
      const line = (pts, col, w, dash) => svg('polyline', { points: pts.map(p => `${P.X(p.fpr)},${P.Y(p.tpr)}`).join(' '), fill: 'none', stroke: col, 'stroke-width': w, 'stroke-dasharray': dash || '' }, s);
      MODELS.forEach((m, i) => { line(G.rocOf(EV, m.key), MCOL[m.key], 2.5, '6 4'); text(s, BOX.r - 6, BOX.b - 70 + i * 22, `${m.name} ${f(G.aucOf(EV, m.key), 3)}`, { 'text-anchor': 'end', class: 'halo', 'font-size': 15, style: `fill:${MCOL[m.key]}` }); });
      if (st6.keys.length) { line(G.rocOf(rows, G.MIX), 'var(--accent)', 4.5); text(s, BOX.r - 6, BOX.b - 92, `${MIXNAME} ${f(mixAuc, 3)}`, { 'text-anchor': 'end', class: 't-accent t-b halo', 'font-size': 17 }); }
    }
    nums.set(`AUC ${MIXNAME}`, st6.keys.length ? f(mixAuc, 3) : '–');
    nums.set('가장 좋은 하나', f(best, 3));
    nums.set('바르게 줄 세운 쌍', st6.keys.length ? `${G.pairScore(rows, G.MIX)} / ${nBad * (EV.length - nBad)}` : '–');
    const d = EV.find(r => r.day === st6.day);
    info.innerHTML = d ? `<b>${d.day}일</b> (실제 ${d.bad ? '나쁨' : '보통'}) · 풍속 ${f(d.wind, 1)} m/s, ${d.dir}, 비 ${d.rain}, 습도 ${d.humidLv}<br>로지스틱 ${f2(d.pLogistic)} · 질문 나무 ${f2(d.pTree)} · 증거 저울 ${f2(d.pBayes)} → 평균 ${st6.keys.length ? f(rows.find(r => r.day === d.day)[G.MIX], 3) : '–'}`
      : `합친 모델: ${st6.keys.map(k => NAME[k]).join(' + ') || '없음'}`;
    if (st6.keys.length === 3) S.markDone('s6');
  }
  draw();
  tex($('why6'), 'p_{\\text{합침}} = \\frac{p_{\\text{로지스틱}} + p_{\\text{질문 나무}} + p_{\\text{증거 저울}}}{3}');
  S.Check($('chk6'), { id: 6, step: 's6', q: '로지스틱과 증거 저울을 합치면 AUC가 0.965로 오르지만, 질문 나무와 증거 저울을 합치면 0.813 그대로입니다. 그 까닭으로 알맞은 것은?', choices: [
    { t: '질문 나무와 증거 저울은 같은 정보(바람 방향·비·습도)를 써서 같은 날에 틀리기 때문이다.', ok: true, fb: '맞습니다. 합쳐서 나아지려면 모델들이 서로 다른 날에 틀려야 합니다. 풍속을 쓰는 로지스틱이 그 역할을 합니다.' },
    { t: '모델을 셋 모두 합쳐야만 효과가 있기 때문이다.', fb: '로지스틱과 증거 저울 둘만 합쳐도 0.859 → 0.965로 오릅니다.' },
    { t: '증거 저울의 AUC가 세 모델 중 가장 작기 때문이다.', fb: 'AUC가 가장 작은 것은 질문 나무(0.758)입니다. 두 모델이 무엇을 보고 예측하는지 생각해 보세요.' },
  ] });
}

/* ---------- 쌍 맞히기: AUC = 바르게 줄 세운 쌍의 비율 ---------- */
const BADS = EV.filter(r => r.bad), OKS = EV.filter(r => !r.bad), NP = BADS.length * OKS.length;
const ORDER = G.pairOrder(NP);
const stP = S.store.get('s6:pairs', { m: 'pLogistic', i: 0, mine: {}, all: false });
const saveP = () => S.store.set('s6:pairs', stP);
{
  const W = 720, HH = 440, GX = 384, GY = 92, C = 28;
  const side = $('sideP');
  S.choice(side, [...MODELS.map(m => ({ t: m.name, v: m.key })), { t: MIXNAME, v: G.MIX }], { value: stP.m, label: '모델 고르기', onPick: v => { stP.m = v; saveP(); draw(); } });
  const pickA = btn('A가 나쁨', () => guess(true), { class: 'main' }), pickB = btn('B가 나쁨', () => guess(false), { class: 'main' });
  const nextB = btn('다음 쌍 →', () => { stP.i = (stP.i + 1) % NP; saveP(); draw(); });
  const allB = btn('99쌍 모두 세기', () => countAll());
  const resetB = btn('처음부터', () => { stP.i = 0; stP.mine = {}; stP.all = false; saveP(); draw(); });
  side.append(h('div', { class: 'btns' }, pickA, pickB), h('div', { class: 'btns' }, nextB, allB, resetB));
  const msg = h('div', { class: 'info', 'aria-live': 'polite' });
  const nums = S.numbers(side, ['내가 맞힌 쌍', '모델이 맞힌 쌍', 'AUC']);
  side.append(msg);
  let filling = -1;   // 모두 세기 애니메이션 중 채운 칸 수
  const rowsOf = key => (key === G.MIX ? G.mixRows(EV, MODELS.map(m => m.key)) : EV);
  const pairNow = () => { const o = ORDER[stP.i], b = BADS[Math.floor(o.k / OKS.length)], n = OKS[o.k % OKS.length]; return { o, b, n, A: o.badIsA ? b : n, B: o.badIsA ? n : b }; };
  function guess(aIsBad) { const { o } = pairNow(); if (stP.mine[o.k] != null) return; stP.mine[o.k] = aIsBad === o.badIsA ? 1 : 0; saveP(); draw(); if (Object.keys(stP.mine).length >= 5) S.markDone('pairs'); }
  async function countAll() {
    stP.all = false;
    await S.tween(1500, k => { const n = Math.round(k * NP); if (n !== filling) { filling = n; draw(); } });
    filling = -1; stP.all = true; saveP(); draw(); S.markDone('pairs');
  }
  function card(s, y, r, tag, shown, p) {
    svg('rect', { x: 16, y, width: 330, height: 150, rx: 12, fill: 'var(--panel)', stroke: shown ? badCol(r.bad) : 'var(--line)', 'stroke-width': shown ? 3 : 1.5 }, s);
    text(s, 32, y + 32, `카드 ${tag}`, { class: 't-b', 'font-size': 18 });
    text(s, 330, y + 32, `${r.day}일`, { 'text-anchor': 'end', class: 't-muted', 'font-size': 15 });
    text(s, 32, y + 66, `풍속 ${f(r.wind, 1)} m/s · ${r.dir}`, { 'font-size': 17 });
    text(s, 32, y + 94, `비 ${r.rain} · 습도 ${r.humidLv}`, { 'font-size': 17 });
    if (shown) {
      text(s, 32, y + 130, `실제 ${r.bad ? '나쁨' : '보통'}`, { class: `t-b ${r.bad ? 't-accent' : 't-blue'}`, 'font-size': 17 });
      text(s, 330, y + 130, `모델 확률 ${f(p, 2)}`, { 'text-anchor': 'end', class: 't-b', 'font-size': 17 });
    }
  }
  function draw() {
    const rows = rowsOf(stP.m), key = stP.m, PS = G.pairs(rows, key), { o, A, B } = pairNow();
    const pOf = r => rows.find(x => x.day === r.day)[key];
    const done = stP.mine[o.k] != null, s = S.canvas('figP', W, HH);
    text(s, 16, 30, `쌍 ${stP.i + 1}: 어느 날이 나쁨일까?`, { class: 't-b', 'font-size': 18 });
    card(s, 50, A, 'A', done, pOf(A)); card(s, 220, B, 'B', done, pOf(B));
    // 격자: 행 = 나쁨인 날, 열 = 보통인 날
    text(s, GX, GY - 50, `나쁨 ${BADS.length}일 × 보통 ${OKS.length}일 = ${NP}쌍`, { class: 't-b', 'font-size': 16 });
    OKS.forEach((n, j) => text(s, GX + j * C + C / 2, GY - 10, String(n.day), { 'text-anchor': 'middle', class: 't-blue', 'font-size': 13 }));
    BADS.forEach((b, i) => text(s, GX - 8, GY + i * C + C / 2 + 5, String(b.day), { 'text-anchor': 'end', class: 't-accent', 'font-size': 13 }));
    const playedSet = new Set(Object.keys(stP.mine).map(Number));
    let sum = 0, cnt = 0;
    PS.forEach((q, k) => {
      const show = stP.all || (filling >= 0 && k < filling) || playedSet.has(k);
      const x = GX + q.j * C, y = GY + q.i * C;
      svg('rect', { x: x + 1, y: y + 1, width: C - 2, height: C - 2, rx: 4, fill: !show ? 'var(--panel)' : q.s === 1 ? 'var(--area)' : q.s === 0.5 ? 'color-mix(in srgb, var(--area) 40%, var(--bg))' : 'var(--bg)', stroke: show && q.s === 0 ? 'var(--accent)' : 'var(--line)', 'stroke-width': show && q.s === 0 ? 2 : 1 }, s);
      if (show) { sum += q.s; cnt++; }
    });
    const ci = Math.floor(o.k / OKS.length), cj = o.k % OKS.length;
    svg('rect', { x: GX + cj * C - 1, y: GY + ci * C - 1, width: C + 2, height: C + 2, rx: 5, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3 }, s);
    const ly = GY + BADS.length * C + 26;
    svg('rect', { x: GX, y: ly - 13, width: 16, height: 16, rx: 3, fill: 'var(--area)' }, s); text(s, GX + 22, ly, '바르게', { 'font-size': 14 });
    svg('rect', { x: GX + 84, y: ly - 13, width: 16, height: 16, rx: 3, fill: 'color-mix(in srgb, var(--area) 40%, var(--bg))' }, s); text(s, GX + 106, ly, '같음(½)', { 'font-size': 14 });
    svg('rect', { x: GX + 180, y: ly - 13, width: 16, height: 16, rx: 3, fill: 'var(--bg)', stroke: 'var(--accent)', 'stroke-width': 2 }, s); text(s, GX + 202, ly, '거꾸로', { 'font-size': 14 });
    const total = G.pairScore(rows, key), aucV = G.aucOf(rows, key);
    if (stP.all) text(s, GX, ly + 34, `${total} ÷ ${NP} = ${f(total / NP, 3)} = AUC`, { class: 't-b t-accent', 'font-size': 18 });
    const mine = Object.values(stP.mine), mp = PS.filter((q, k) => stP.mine[k] != null);
    nums.set('내가 맞힌 쌍', mine.length ? `${mine.reduce((a, b) => a + b, 0)} / ${mine.length}` : '–');
    nums.set('모델이 맞힌 쌍', stP.all ? `${total} / ${NP}` : mp.length ? `${mp.reduce((a, q) => a + q.s, 0)} / ${mp.length}` : '–');
    nums.set('AUC', stP.all ? f(aucV, 3) : '?');
    if (done) {
      const q = PS[o.k], pa = pOf(A), pb = pOf(B);
      msg.innerHTML = `나: <b>${stP.mine[o.k] ? '맞힘' : '틀림'}</b> · 모델(${key === G.MIX ? MIXNAME : NAME[key]}): A ${f2(pa)} ${pa > pb ? '>' : pa < pb ? '<' : '='} B ${f2(pb)} → <b>${q.s === 1 ? '바르게 줄 세움' : q.s === 0.5 ? '같은 확률(반 쌍)' : '거꾸로'}</b>`;
    } else msg.textContent = stP.all ? `모델이 바르게 줄 세운 쌍의 비율이 Step 4의 AUC와 같습니다.` : '두 카드를 보고 어느 날이 나쁨인지 골라 보세요.';
    pickA.disabled = pickB.disabled = done;
  }
  draw();
  tex($('whyP'), '\\text{AUC} = \\frac{(\\text{바르게 줄 세운 쌍}) + \\tfrac{1}{2}(\\text{확률이 같은 쌍})}{(\\text{나쁨인 날 수}) \\times (\\text{보통인 날 수})} = \\frac{82 + \\tfrac{1}{2} \\times 6}{9 \\times 11} = \\frac{85}{99} \\approx 0.859 \\;(\\text{로지스틱})');
}

/* ---------- 정리 확인 문제 · 스프레드시트 · 결과 ---------- */
S.initPage({
  n: 6, prefix: 's6', frame: ['평가'], withEval: true,
  review: [
    { q: '20일을 모두 \'보통\'으로 예보하면 정확도는 0.55입니다. 이때 재현율은 얼마일까요?', answer: 0, fb: '맞습니다. 나쁨 9일을 하나도 잡지 못해 재현율 0/9 = 0. 정확도만 보면 쓸모없는 예보를 놓칩니다.', hint: '재현율 = 잡은 나쁨(TP) ÷ 실제 나쁨(9일)' },
    { q: '질문 나무 모델에서 재현율 100%를 지키는 가장 높은 임계값은 0.38입니다. 이때 헛경보(FP)는 며칠일까요?', answer: 6, unit: '일', fb: '맞습니다. 6일. 같은 조건에서 증거 저울은 5일(t = 0.46), 로지스틱은 11일(t = 0)입니다.', hint: 'Step 3에서 질문 나무를 고르고 t = 0.38에 놓아 보세요.' },
    { q: '질문 나무의 ROC 곡선은 꺾이는 점이 몇 개뿐입니다. 사다리꼴 넓이의 합으로 AUC를 구하면 얼마일까요? (소수 셋째 자리까지)', answer: 25 / 33, tol: 0.002, fb: '맞습니다. 25/33 ≈ 0.758. 나무의 확률 값이 3가지뿐이라 ROC 계단이 성깁니다.', hint: 'Step 4에서 질문 나무의 꺾이는 점 좌표를 읽고, 이웃한 두 점 사이 사다리꼴 넓이를 더해 보세요.' },
    { q: '"민감군 보호가 최우선" 상황이라면 어떤 지표를 가장 먼저 봐야 할까요?', choices: [
      { t: '재현율 — 실제 나쁨인 날을 놓치지 않는 것이 가장 중요하다.', ok: true, fb: '맞습니다. 헛경보가 조금 늘더라도 나쁨을 놓치지 않도록 임계값을 낮춥니다.' },
      { t: '정밀도 — 경보가 울렸을 때 틀리지 않는 것이 가장 중요하다.', fb: '정밀도는 "헛경보가 잦다는 민원" 상황에서 더 중요합니다.' },
      { t: '정확도 — 전체에서 맞힌 비율이 가장 중요하다.', fb: '정확도는 모두 \'보통\'으로 예보해도 0.55가 나옵니다. 놓친 나쁨을 따로 봐야 합니다.' },
    ] },
    { q: '세 모델의 확률을 평균한 모델은 나쁨 9일 × 보통 11일 = 99쌍 가운데 몇 쌍을 바르게 줄 세울까요? (확률이 같은 쌍은 0.5쌍)', answer: 97, unit: '쌍', fb: '맞습니다. 96쌍 + 같은 쌍 2개 × 0.5 = 97쌍, AUC = 97/99 ≈ 0.980입니다. 가장 좋은 로지스틱(85쌍)보다 12쌍 많습니다.', hint: '쌍 맞히기에서 [합친 모델]을 고르고 [99쌍 모두 세기]를 눌러 보세요.' },
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-eval.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'bad', label: '실제 나쁨' }, { key: 'pLogistic', label: '로지스틱', digits: 2 }, { key: 'pTree', label: '질문 나무', digits: 2 }, { key: 'pBayes', label: '증거 저울', digits: 2 }],
  rows: () => EV,
  formulas: ['H1 = 임계값 t (0.5)', 'TP: =COUNTIFS(C2:C21,">="&$H$1,B2:B21,1)', 'FP: =COUNTIFS(C2:C21,">="&$H$1,B2:B21,0)', 'FN: =COUNTIFS(C2:C21,"<"&$H$1,B2:B21,1)', 'TN: =COUNTIFS(C2:C21,"<"&$H$1,B2:B21,0)', '정밀도: =TP/(TP+FP)   재현율: =TP/(TP+FN)'],
});
S.ResultCode($('result'), { prefix: 'AIM6', payload: () => ({ review: S.reviewReport(), cards, mix: st6.keys, pairs: { mine: stP.mine, all: stP.all } }) });
