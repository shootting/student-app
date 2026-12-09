/* 4차시 「질문 나무 키우기」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 카드 나누기 → 2 불순도(엔트로피·지니) → 3 정보 이득 → 4 나무 키우기(깊이 2) → 정리 확인 문제 → 손계산.
 * 계산은 tree-math.js, 데이터는 data/air-log.json의 hand12(12일). */
import { loadData } from '../../assets/data.js';
import { SheetPanel } from '../../assets/common.js';
import * as S from '../../assets/steps.js';
import * as G from './tree-math.js';

const { f, h, btn, svg, text, tex, $, frac } = S;
let data;
try { data = await loadData('../../data/air-log.json'); }
catch (e) { $('boot').textContent = `데이터(data/air-log.json)를 읽지 못했습니다: ${e.message}`; throw e; }

const H12 = data.hand12, Q = G.QUESTIONS, KEYS = G.KEYS;
const IMPS = { entropy: { name: '엔트로피', fn: G.entropy, max: 1 }, gini: { name: '지니', fn: G.gini, max: 0.5 } };
const QN = { dir: '바람 방향', rain: '비', humidLv: '습도' };
const f3 = v => f(v, 3);
const word = (k, v) => (k === 'dir' ? v : k === 'rain' ? `비 ${v}` : `습도 ${v}`);
const badCol = b => (b ? 'var(--accent)' : 'var(--blue)');
const st = S.store.get('s4:state', { q1: null, imp: 'entropy', spec: { key: 'dir', kids: {} } });
const save = () => S.store.set('s4:state', st);

/* ---------- Step 1: 카드 나누기 ---------- */
{
  const W = 680, HH = 470, CW = 96, CH = 104;
  const s = S.canvas('fig1', W, HH);
  const heads = svg('g', {}, s);
  const cards = H12.map(r => {
    const g = svg('g', { class: 'mv' }, s);
    svg('rect', { width: CW, height: CH, rx: 10, fill: 'var(--bg)', stroke: 'var(--line)', 'stroke-width': 1.5 }, g);
    svg('rect', { width: CW, height: 12, rx: 6, fill: badCol(r.bad) }, g);
    text(g, 8, 32, `${r.day}일`, { class: 't-muted', 'font-size': 13 });
    const lines = KEYS.map((k, i) => text(g, 8, 52 + i * 18, word(k, r[k]), { 'font-size': 14.5, 'data-k': k }));
    text(g, CW - 8, 32, r.bad ? '나쁨' : '보통', { 'text-anchor': 'end', 'font-size': 14, class: `t-b ${r.bad ? 't-accent' : 't-blue'}` });
    return { r, g, lines };
  });
  const side = $('side1');
  const pick = S.choice(side, [{ t: '모두 모으기', v: null }, ...KEYS.map(k => ({ t: Q[k].ask, v: k }))], { value: st.q1, label: '질문 고르기', onPick: v => { st.q1 = v; save(); draw(); } });
  const info = h('div', { class: 'info' }); side.append(info);
  const at = (c, x, y) => { c.g.style.transform = `translate(${x}px, ${y}px)`; };
  function draw() {
    heads.replaceChildren();
    cards.forEach(c => c.lines.forEach(t => t.classList.toggle('t-b', t.dataset.k === st.q1)));
    if (!st.q1) {
      cards.forEach((c, i) => at(c, 22 + (i % 6) * 108, 110 + Math.floor(i / 6) * 120));
      text(heads, W / 2, 70, '12일 · 나쁨 6 · 보통 6', { 'text-anchor': 'middle', class: 't-b', 'font-size': 19 });
      info.innerHTML = '질문을 하나 골라 보세요. 카드가 두 무더기로 나뉩니다.';
      return;
    }
    const sp = G.splitStats(H12, st.q1);
    sp.groups.forEach((g, side2) => {
      const x0 = side2 ? 352 : 16;
      svg('rect', { x: x0 - 6, y: 16, width: 324, height: HH - 26, rx: 12, fill: 'var(--panel)' }, heads);
      text(heads, x0 + 6, 48, `${side2 ? '아니요' : '예'}: ${word(st.q1, g.v)} (${g.n}일)`, { class: 't-b', 'font-size': 18 });
      text(heads, x0 + 6, 74, `나쁨 ${g.bad} · 보통 ${g.n - g.bad}`, { class: 't-muted', 'font-size': 16 });
      const inG = cards.filter(c => c.r[st.q1] === g.v).sort((a, b) => b.r.bad - a.r.bad || a.r.day - b.r.day);
      inG.forEach((c, i) => at(c, x0 + (i % 3) * 104, 92 + Math.floor(i / 3) * 112));
    });
    const clean = sp.groups.filter(g => g.bad === 0 || g.bad === g.n).length;
    info.innerHTML = `<b>${Q[st.q1].ask}</b> → ${sp.groups.map(g => `${word(st.q1, g.v)} ${g.n}일(나쁨 ${g.bad})`).join(', ')}.<br>${clean ? '한쪽 무더기는 <b>한 가지 색</b>만 남았습니다.' : '두 무더기 모두 아직 섞여 있습니다.'}`;
  }
  draw();
  S.Check($('chk1'), { id: 1, step: 's1', q: '나쁨과 보통을 가장 깨끗하게 가른 질문은 무엇일까요?', choices: [
    { t: '서풍인가? (바람 방향)', ok: true, fb: '맞습니다. 동풍 4일은 모두 보통이고, 서풍 8일 중 6일이 나쁨입니다.' },
    { t: '비가 없나? (비)', fb: '비가 없는 8일은 나쁨 5 · 보통 3으로 꽤 섞여 있습니다.' },
    { t: '습도가 높나? (습도)', fb: '습도가 높은 6일은 나쁨 4 · 보통 2, 낮은 6일은 나쁨 2 · 보통 4로 둘 다 섞여 있습니다.' },
  ] });
}

/* ---------- Step 2: 섞인 정도를 숫자로 ---------- */
{
  const W = 560, HH = 400, BOX = { l: 64, r: 536, t: 110, b: 340 };
  let k = 6;
  const side = $('side2'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  S.choice(side, [{ t: '엔트로피', v: 'entropy' }, { t: '지니', v: 'gini' }], { value: st.imp, label: '불순도 고르기', onPick: v => { st.imp = v; save(); draw(); draw3(); } });
  S.slider(side, { label: '8장 중 나쁨 카드', min: 0, max: 8, step: 1, value: k, show: v => `${v}장`, onInput: v => { k = v; draw(); } });
  const nums = S.numbers(side, ['나쁨 비율 p', '엔트로피', '지니']);
  info.append(eq); side.append(info);
  function draw() {
    const s = S.canvas('fig2', W, HH), I = IMPS[st.imp];
    for (let i = 0; i < 8; i++) svg('rect', { x: W / 2 - 4 * 46 + i * 46 + 4, y: 18, width: 38, height: 46, rx: 6, fill: i < k ? 'var(--accent)' : 'var(--blue)' }, s);
    text(s, W / 2, 88, `나쁨 ${k}장 · 보통 ${8 - k}장`, { 'text-anchor': 'middle', class: 't-b', 'font-size': 17 });
    const P = S.plane(s, BOX, { x0: 0, x1: 1, y0: 0, y1: 1.05 });
    P.axes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.5, 1], xl: '나쁨 비율 p', yl: '', xf: v => frac(v * 4, 4), yf: v => f(v, 1).replace(/\.0$/, '') });
    s.append(P.g);
    for (const key of ['entropy', 'gini']) {
      const on = key === st.imp, fn = p => IMPS[key].fn([p, 1 - p]);
      svg('path', { d: S.curveD(fn, P.X, P.Y, 0, 1, 120), fill: 'none', stroke: on ? 'var(--area)' : 'var(--muted)', 'stroke-width': on ? 4 : 2, 'stroke-dasharray': on ? null : '5 5' }, s);
      text(s, P.X(0.5), P.Y(fn(0.5)) - 10, IMPS[key].name, { 'text-anchor': 'middle', class: on ? 't-area t-b halo' : 't-muted halo', 'font-size': 15 });
    }
    const p = k / 8, v = I.fn([p, 1 - p]);
    svg('circle', { cx: P.X(p), cy: P.Y(v), r: 9, fill: 'var(--accent)' }, s);
    text(s, P.X(p) + (p > 0.8 ? -60 : 12), P.Y(v) - 14, f3(v), { class: 't-accent t-b halo', 'font-size': 18 });
    nums.set('나쁨 비율 p', frac(k, 8)); nums.set('엔트로피', f3(G.entropy([p, 1 - p]))); nums.set('지니', f3(G.gini([p, 1 - p])));
    const a = frac(k, 8), b = frac(8 - k, 8);
    tex(eq, st.imp === 'entropy'
      ? (k === 0 || k === 8 ? `H = -1 \\cdot \\log_2 1 = 0` : `H = -\\tfrac{${a.replace('/', '}{')}}\\log_2\\tfrac{${a.replace('/', '}{')}} - \\tfrac{${b.replace('/', '}{')}}\\log_2\\tfrac{${b.replace('/', '}{')}} \\approx ${f3(v)}`)
      : `G = 1 - \\left(${a.includes('/') ? `\\tfrac{${a.replace('/', '}{')}}` : a}\\right)^2 - \\left(${b.includes('/') ? `\\tfrac{${b.replace('/', '}{')}}` : b}\\right)^2 = ${f3(v)}`);
  }
  draw();
  tex($('why2'), '\\text{엔트로피 } H = -p\\log_2 p - (1-p)\\log_2(1-p), \\qquad \\text{지니 } G = 1 - p^2 - (1-p)^2');
  S.Check($('chk2'), { id: 2, step: 's2', q: '나쁨 4장, 보통 4장인 무더기의 엔트로피는 얼마일까요?', answer: 1, fb: '맞습니다. 반반이면 가장 섞인 상태라 엔트로피는 최댓값 1입니다.', hint: 'p = 1/2, log₂(1/2) = −1을 식에 넣어 보세요.' });
}

/* ---------- Step 3: 정보 이득 ---------- */
let draw3;
{
  const W = 560, HH = 360;
  let key = 'dir';
  const side = $('side3'), info = h('div', { class: 'info' }), eq = h('div', { class: 'tex' });
  const pick = S.choice(side, KEYS.map(k => ({ t: QN[k], v: k })), { value: key, label: '질문 고르기', onPick: v => { key = v; draw3(); } });
  const rank = h('div', { class: 'table-wrap' }); side.append(rank);
  info.append(eq); side.append(info);
  draw3 = () => {
    const I = IMPS[st.imp], sp = G.splitStats(H12, key, I.fn), s = S.canvas('fig3', W, HH);
    const L = 190, R = 530, X = v => L + (v / I.max) * (R - L);
    const rows = [
      { t: '나누기 전 (12일)', v: sp.before, c: 'var(--muted)' },
      { t: `${word(key, sp.groups[0].v)} (${sp.groups[0].n}일)`, v: sp.groups[0].imp, c: 'var(--blue)', w: sp.groups[0].n / 12 },
      { t: `${word(key, sp.groups[1].v)} (${sp.groups[1].n}일)`, v: sp.groups[1].imp, c: 'var(--blue)', w: sp.groups[1].n / 12 },
      { t: '나눈 뒤 (가중 평균)', v: sp.after, c: 'var(--area)' },
    ];
    text(s, 20, 30, `${I.name} · 질문: ${Q[key].ask}`, { class: 't-b', 'font-size': 17 });
    rows.forEach((r, i) => {
      const y = 60 + i * 66;
      text(s, 20, y + 27, r.t, { 'font-size': 16 });
      svg('rect', { x: L, y, width: R - L, height: 38, rx: 6, fill: 'var(--panel)' }, s);
      svg('rect', { x: L, y, width: Math.max(0, X(r.v) - L), height: 38, rx: 6, fill: r.c }, s);
      text(s, Math.min(X(r.v) + 8, R - 60), y + 26, f3(r.v), { class: 't-b halo', 'font-size': 17 });
      if (r.w != null) text(s, L - 8, y + 54, `무게 ${frac(Math.round(r.w * 12), 12)}`, { 'text-anchor': 'end', class: 't-muted', 'font-size': 13 });
    });
    const y4 = 60 + 3 * 66;
    svg('rect', { x: X(sp.after), y: y4 + 46, width: Math.max(0, X(sp.before) - X(sp.after)), height: 14, fill: 'var(--accent)' }, s);
    text(s, X(sp.after), y4 + 82, `정보 이득 = ${f3(sp.gain)}`, { class: 't-accent t-b', 'font-size': 18 });
    const [g1, g2] = sp.groups;
    tex(eq, `\\begin{aligned}\\text{나눈 뒤} &= \\tfrac{${g1.n}}{12}\\times ${f3(g1.imp)} + \\tfrac{${g2.n}}{12}\\times ${f3(g2.imp)} = ${f3(sp.after)} \\\\ \\text{이득} &= ${f3(sp.before)} - ${f3(sp.after)} = ${f3(sp.gain)}\\end{aligned}`);
    const rk = G.ranking(H12, I.fn);
    rank.replaceChildren(h('table', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '질문'), h('th', { class: 'n' }, `이득 (${I.name})`)),
      rk.map((r, i) => h('tr', { style: r.key === key ? 'font-weight:700' : '' }, h('td', {}, String(i + 1)), h('td', {}, QN[r.key]), h('td', { class: 'n' }, f3(r.gain))))));
  };
  draw3();
  tex($('why3'), '\\text{정보 이득} = \\underbrace{I(\\text{전체})}_{\\text{나누기 전}} - \\underbrace{\\left(\\tfrac{n_1}{n} I_1 + \\tfrac{n_2}{n} I_2\\right)}_{\\text{나눈 뒤}}');
  S.Check($('chk3'), { id: 3, step: 's3', q: '엔트로피로 쟀을 때 정보 이득이 가장 큰 첫 질문은 무엇일까요?', choices: [
    { t: '바람 방향 (이득 0.459)', ok: true, fb: '맞습니다. 지니로 재도 바람 방향(0.25)이 1등입니다. 컴퓨터는 이 질문을 첫 질문으로 고릅니다.' },
    { t: '비 (이득 0.093)', fb: '순위표에서 비는 2등입니다.' },
    { t: '습도 (이득 0.082)', fb: '순위표에서 습도는 3등입니다.' },
  ] });
}

/* ---------- Step 4: 나무 키우기 ---------- */
let tree;
{
  const W = 960, HH = 440;
  const side = $('side4');
  const row = h('div', { class: 'btns' }); side.append(row);
  const ctl = h('div', { style: 'display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))' }); side.append(ctl);
  row.append(btn('정보 이득으로 자동', () => { st.spec = G.autoSpec(H12); save(); build(); }, { class: 'main' }), btn('처음 질문만', () => { st.spec = { key: st.spec.key, kids: {} }; save(); build(); }));
  const res = h('div', { class: 'info' }); side.append(res);
  function build() {
    ctl.replaceChildren();
    const g1 = h('div', {}, h('p', { class: 'small muted' }, '첫 질문'));
    S.choice(g1, KEYS.map(k => ({ t: QN[k], v: k })), { value: st.spec.key, label: '첫 질문', onPick: v => { st.spec = { key: v, kids: {} }; save(); build(); } });
    ctl.append(g1);
    Q[st.spec.key].vals.forEach(v => {
      const g = h('div', {}, h('p', { class: 'small muted' }, `'${word(st.spec.key, v)}' 무더기의 다음 질문`));
      const cur = st.spec.kids?.[v]?.key ?? null;
      S.choice(g, [{ t: '멈춤(잎)', v: null }, ...KEYS.filter(k => k !== st.spec.key).map(k => ({ t: QN[k], v: k }))], { value: cur, label: `${v} 무더기 다음 질문`, onPick: k => { st.spec.kids = st.spec.kids || {}; st.spec.kids[v] = k ? { key: k } : {}; save(); draw(); } });
      ctl.append(g);
    });
    draw();
  }
  function node(s, x, y, nd, w = 200) {
    const g = svg('g', {}, s), hh = nd.kids ? 70 : 92;
    svg('rect', { x: x - w / 2, y, width: w, height: hh, rx: 12, fill: 'var(--bg)', stroke: nd.kids ? 'var(--ink)' : 'var(--area)', 'stroke-width': nd.kids ? 1.5 : 2.5 }, g);
    text(g, x, y + 26, `${nd.n}일 · 나쁨 ${nd.bad}`, { 'text-anchor': 'middle', class: 't-b', 'font-size': 16 });
    const bw = w - 30;
    svg('rect', { x: x - bw / 2, y: y + 36, width: bw, height: 10, fill: 'var(--blue)', rx: 3 }, g);
    if (nd.n) svg('rect', { x: x - bw / 2, y: y + 36, width: bw * nd.p, height: 10, fill: 'var(--accent)', rx: 3 }, g);
    if (nd.kids) text(g, x, y + 64, Q[nd.key].ask, { 'text-anchor': 'middle', class: 't-area t-b', 'font-size': 15 });
    else {
      text(g, x, y + 66, nd.n ? `나쁨 비율 ${frac(nd.bad, nd.n)}` : '날이 없음', { 'text-anchor': 'middle', 'font-size': 15 });
      if (nd.n) text(g, x, y + 85, `→ ${nd.p >= 0.5 ? '나쁨' : '보통'} 예보`, { 'text-anchor': 'middle', class: `t-b ${nd.p >= 0.5 ? 't-accent' : 't-blue'}`, 'font-size': 15 });
    }
    return hh;
  }
  const edge = (s, x1, y1, x2, y2, lab) => {
    svg('line', { x1, y1, x2, y2, stroke: 'var(--muted)', 'stroke-width': 2 }, s);
    text(s, (x1 + x2) / 2 + (x2 < x1 ? -10 : 10), (y1 + y2) / 2, lab, { 'text-anchor': x2 < x1 ? 'end' : 'start', class: 't-b halo', 'font-size': 15 });
  };
  function draw() {
    tree = G.growTree(H12, st.spec);
    const s = S.canvas('fig4', W, HH);
    const vals = Q[tree.key].vals, X1 = [240, 720], Y1 = 160, Y2 = 320;
    vals.forEach((v, i) => {
      const kid = tree.kids[v];
      edge(s, 480, 82, X1[i], Y1, word(tree.key, v));
      if (kid.kids) Q[kid.key].vals.forEach((v2, j) => edge(s, X1[i], Y1 + 70, X1[i] + (j ? 120 : -120), Y2, word(kid.key, v2)));
    });
    node(s, 480, 12, tree);
    vals.forEach((v, i) => {
      const kid = tree.kids[v]; node(s, X1[i], Y1, kid);
      if (kid.kids) Q[kid.key].vals.forEach((v2, j) => node(s, X1[i] + (j ? 120 : -120), Y2, kid.kids[v2], 210));
    });
    const ok = G.treeCorrect(tree);
    res.innerHTML = `잎 ${G.leaves(tree).length}개 · 12일 중 <span class="big">${ok}</span>일 맞힘 (잎마다 다수결로 예보, 동률이면 '나쁨')`;
  }
  build();
  // 한 걸음 더: 과대적합과 숲 맞보기
  const newDay = { dir: '서풍', rain: '있음', humidLv: '높음' };
  const trees = G.forest(H12, 'forest', 3);
  const votes = trees.map(t => G.vote(t.tree, newDay));
  const nBad = votes.filter(Boolean).length;
  $('more4').append(
    h('p', { html: '질문을 계속 늘리면 잎마다 하루씩만 남게 만들 수 있고, 그러면 12일을 <b>모두</b> 맞힙니다. 하지만 그 나무는 이 12일의 우연한 예외까지 외운 것이라 새로운 날에는 잘 틀립니다. 이것을 <b>과대적합</b>이라 합니다. 그래서 깊이를 2 정도로 제한합니다.' }),
    h('p', { html: `<b>랜덤 포레스트(맛보기)</b>: 12일에서 날짜를 무작위로 다시 뽑아 나무를 여러 그루 만들고, 새 날에 대해 <b>투표</b>합니다. 예를 들어 "서풍 · 비 있음 · 습도 높음"인 날에 나무 3그루가 ${votes.map((v, i) => `나무 ${i + 1}은 '${v ? '나쁨' : '보통'}'`).join(', ')}이라 답하면, 다수결로 '${nBad >= 2 ? '나쁨' : '보통'}'으로 예보합니다. 나무 한 그루의 실수를 여러 그루가 덮어 줍니다.` }));
  S.Check($('chk4'), { id: 4, step: 's4', q: '나무를 아주 깊게 키워 12일을 모두 맞혔습니다. 내일 날씨도 잘 맞힐까요?', choices: [
    { t: '꼭 그렇지는 않다. 12일의 예외까지 외웠을 수 있다(과대적합).', ok: true, fb: '맞습니다. 훈련 자료를 다 맞히는 것과 새 자료를 잘 맞히는 것은 다릅니다. 6차시의 평가가 그래서 필요합니다.' },
    { t: '그렇다. 훈련 자료를 다 맞혔으니 가장 좋은 나무다.', fb: '훈련한 12일을 외운 것일 수도 있습니다. \'한 걸음 더\'를 펼쳐 보세요.' },
  ] });
}

/* ---------- 손계산 ---------- */
const HC = G.handCalc(H12);
const calc = S.CalcFields('s4:hand', { onChange: () => calcAfter() });
{
  const rowOf = (name, id, n, bad, H, Gi) => h('tr', {}, h('td', { class: 'lab' }, name),
    h('td', {}, calc.field(`${id}n`, n, `${name} 날 수`)), h('td', {}, calc.field(`${id}b`, bad, `${name} 나쁨 수`)),
    h('td', {}, calc.field(`${id}p`, n ? bad / n : 0, `${name} 나쁨 비율`)), h('td', {}, calc.field(`${id}H`, H, `${name} 엔트로피`)), h('td', {}, calc.field(`${id}G`, Gi, `${name} 지니`)));
  $('calcTable').append(h('table', { class: 'calc' },
    h('thead', {}, h('tr', {}, ['무더기', '날 수', '나쁨', '나쁨 비율 p', '엔트로피', '지니'].map(t => h('th', {}, t)))),
    h('tbody', {}, h('tr', {}, h('td', { class: 'lab' }, '전체 (예시)'), ...['12', '6', '1/2', '1', '0.5'].map(t => h('td', {}, t))),
      rowOf('서풍', 'w', HC.nW, HC.badW, HC.Hw, HC.Gw), rowOf('동풍', 'e', HC.nE, HC.badE, HC.He, HC.Ge))));
  $('calcEqs').append(
    h('label', {}, '나눈 뒤 엔트로피 = 8/12 × (서풍) + 4/12 × (동풍) =', calc.field('Ha', HC.Hafter, '나눈 뒤 엔트로피')),
    h('label', {}, '정보 이득(엔트로피) = 1 − (나눈 뒤) =', calc.field('gain', HC.gain, '정보 이득')),
    h('label', {}, '정보 이득(지니) = 0.5 − (8/12 × 서풍 지니 + 4/12 × 동풍 지니) =', calc.field('ggain', HC.ggain, '지니 정보 이득')));
}
function calcAfter() {
  if (calc.allOk()) { $('calcMsg').textContent = '모두 맞았습니다! 동풍 무더기는 섞임이 0이라, 이득은 서풍 무더기가 얼마나 깨끗한지로 정해집니다.'; S.markDone('hand'); }
  else $('calcMsg').textContent = '';
}
calcAfter();

/* ---------- 정리 확인 문제 · 스프레드시트 · 결과 ---------- */
S.initPage({
  n: 4, prefix: 's4', frame: ['모델', '손실'],
  review: [
    { q: '엔트로피와 지니로 각각 첫 질문의 정보 이득 순위를 매기면 어떻게 될까요?', choices: [
      { t: '둘 다 바람 > 비 > 습도로 순서가 같다.', ok: true, fb: '맞습니다. 엔트로피 이득 0.459 > 0.093 > 0.082, 지니 이득 0.25 > 0.063 > 0.056. 이 자료에서는 어느 잣대로 재도 같은 질문을 먼저 고릅니다.' },
      { t: '엔트로피는 바람, 지니는 비를 1위로 고른다.', fb: 'Step 3에서 엔트로피/지니를 바꿔 가며 순위표를 비교해 보세요.' },
      { t: '둘 다 습도를 1위로 고른다.', fb: '습도는 두 잣대 모두에서 이득이 가장 작습니다.' },
    ] },
    { q: '카드 8장인 무더기의 엔트로피가 0입니다. 나쁨 카드가 0장이 아니라면 몇 장일까요?', answer: 8, unit: '장', fb: '맞습니다. 모두 나쁨(8장)이거나 모두 보통(0장)이면 섞이지 않아 엔트로피 0. 반반(4장)이면 최댓값 1입니다.', hint: '엔트로피 0 = 한 가지 색만 있는 무더기' },
    { q: '"비가 없나?"로 12일을 나눴을 때 엔트로피로 잰 정보 이득은 얼마일까요? (소수 셋째 자리까지)', answer: 0.093, tol: 0.002, fb: '맞습니다. 1 − 0.907 ≈ 0.093. 바람(0.459)보다 훨씬 작아서 첫 질문으로는 바람이 낫습니다.', hint: 'Step 3에서 [비]를 골라 나눈 뒤의 엔트로피를 1에서 빼 보세요.' },
    { q: '"며칠째인가?"(날짜 번호)로 나누면 카드가 한 장씩 갈려 정보 이득이 최댓값 1이 됩니다. 그래도 좋은 질문이 아닌 까닭은?', choices: [
      { t: '훈련한 12일을 외울 뿐, 처음 보는 날짜에는 쓸 수 없기 때문이다.', ok: true, fb: '맞습니다. 이득이 크다고 늘 좋은 질문은 아닙니다. 나무를 너무 깊게 키울 때(과대적합)와 같은 문제입니다.' },
      { t: '정보 이득은 1을 넘을 수 없어 계산이 틀렸기 때문이다.', fb: '두 갈래 엔트로피의 최댓값은 1이므로 1은 가능한 값입니다. 새 날짜에 쓸 수 있는지 생각해 보세요.' },
      { t: '무더기마다 카드가 한 장이라 엔트로피를 계산할 수 없기 때문이다.', fb: '한 장짜리 무더기의 엔트로피는 0으로 계산됩니다. 새 날짜를 떠올려 보세요.' },
    ] },
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-hand12.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'dir', label: '바람' }, { key: 'rain', label: '비' }, { key: 'humidLv', label: '습도' }, { key: 'bad', label: '나쁨' }],
  rows: () => H12,
  formulas: ['서풍 날 수:     =COUNTIF(B2:B13,"서풍")', '서풍 중 나쁨:   =COUNTIFS(B2:B13,"서풍",E2:E13,1)', '나쁨 비율 p:    =H3/H2', '엔트로피:       =-(p*LOG(p,2)+(1-p)*LOG(1-p,2))   (p가 0이나 1이면 0)', '지니:           =1-p^2-(1-p)^2'],
});
S.ResultCode($('result'), { prefix: 'AIM4', payload: () => ({ review: S.reviewReport(), first: st.q1 ?? st.spec.key, tree: st.spec, correct: tree ? G.treeCorrect(tree) : null, hand: calc.report() }) });
