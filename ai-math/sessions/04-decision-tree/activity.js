/* 4차시 「질문 나무 키우기」 — 단계 카드 페이지(assets/steps.js).
 * Step 1 카드 나누기 → 2 불순도(엔트로피·지니) → 3 정보 이득 → 4 나무 키우기(깊이 2) → 5 나만의 나무(풍속 질문, 새 날로 시험) → 정리 확인 문제.
 * 계산은 tree-math.js, 데이터는 data/air-log.json의 hand12(Step 1~4), full 36일·eval 20일(Step 5). */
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
  const W = 800, HH = 420;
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
  function node(s, x, y, nd, w = 190) {
    const g = svg('g', {}, s), hh = nd.kids ? 76 : 102;
    svg('rect', { x: x - w / 2, y, width: w, height: hh, rx: 12, fill: 'var(--bg)', stroke: nd.kids ? 'var(--ink)' : 'var(--area)', 'stroke-width': nd.kids ? 1.5 : 2.5 }, g);
    text(g, x, y + 28, `${nd.n}일 · 나쁨 ${nd.bad}`, { 'text-anchor': 'middle', class: 't-b', 'font-size': 19 });
    const bw = w - 30;
    svg('rect', { x: x - bw / 2, y: y + 40, width: bw, height: 10, fill: 'var(--blue)', rx: 3 }, g);
    if (nd.n) svg('rect', { x: x - bw / 2, y: y + 40, width: bw * nd.p, height: 10, fill: 'var(--accent)', rx: 3 }, g);
    if (nd.kids) text(g, x, y + 69, Q[nd.key].ask, { 'text-anchor': 'middle', class: 't-area t-b', 'font-size': 18 });
    else {
      text(g, x, y + 72, nd.n ? `나쁨 비율 ${frac(nd.bad, nd.n)}` : '날이 없음', { 'text-anchor': 'middle', 'font-size': 17 });
      if (nd.n) text(g, x, y + 94, `→ ${nd.p >= 0.5 ? '나쁨' : '보통'} 예보`, { 'text-anchor': 'middle', class: `t-b ${nd.p >= 0.5 ? 't-accent' : 't-blue'}`, 'font-size': 17 });
    }
    return hh;
  }
  const edge = (s, x1, y1, x2, y2, lab) => {
    svg('line', { x1, y1, x2, y2, stroke: 'var(--muted)', 'stroke-width': 2 }, s);
    text(s, (x1 + x2) / 2 + (x2 < x1 ? -10 : 10), (y1 + y2) / 2, lab, { 'text-anchor': x2 < x1 ? 'end' : 'start', class: 't-b halo', 'font-size': 17 });
  };
  function draw() {
    tree = G.growTree(H12, st.spec);
    const s = S.canvas('fig4', W, HH);
    const vals = Q[tree.key].vals, X1 = [200, 600], Y1 = 150, Y2 = 312;
    vals.forEach((v, i) => {
      const kid = tree.kids[v];
      edge(s, 400, 88, X1[i], Y1, word(tree.key, v));
      if (kid.kids) Q[kid.key].vals.forEach((v2, j) => edge(s, X1[i], Y1 + 76, X1[i] + (j ? 98 : -98), Y2, word(kid.key, v2)));
    });
    node(s, 400, 12, tree);
    vals.forEach((v, i) => {
      const kid = tree.kids[v]; node(s, X1[i], Y1, kid);
      if (kid.kids) Q[kid.key].vals.forEach((v2, j) => node(s, X1[i] + (j ? 98 : -98), Y2, kid.kids[v2], 184));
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
    { t: '꼭 그렇지는 않다. 12일의 예외까지 외웠을 수 있다(과대적합).', ok: true, fb: '맞습니다. 훈련 자료를 다 맞히는 것과 새 자료를 잘 맞히는 것은 다릅니다. 5차시의 평가가 그래서 필요합니다.' },
    { t: '그렇다. 훈련 자료를 다 맞혔으니 가장 좋은 나무다.', fb: '훈련한 12일을 외운 것일 수도 있습니다. \'한 걸음 더\'를 펼쳐 보세요.' },
  ] });
}

/* ---------- Step 5: 나만의 나무 만들기 (훈련 full 36일 → 시험 eval 20일) ---------- */
const TRAIN = data.full, TEST = data.eval, MAX_DEPTH = 5, MAX_LEAVES = 8;
const st5 = S.store.get('s4:mytree', { spec: {}, sel: '', t: 4, log: [] });
const save5 = () => S.store.set('s4:mytree', st5);
let my;
{
  const W = 720, HH = 500, NH = 62;
  const side = $('side5');
  const qName = q => (q.key === 'wind' ? `풍속 ≤ ${f(q.t, 2)}?` : Q[q.key].ask);
  const specAt = path => [...path].reduce((s, c) => (s[c === 'y' ? 'yes' : 'no'] ??= {}), st5.spec);
  const nodeAt = path => [...path].reduce((n, c) => n?.[c === 'y' ? 'yes' : 'no'], my);
  let tested = null;   // 시험을 누른 뒤의 결과(나무를 바꾸면 지움)
  const changed = () => { tested = null; save5(); draw(); };

  // 조작: 선택한 무더기 · 질문 버튼 · 풍속 기준값 · 이득 곡선 · 되돌리기
  const selInfo = h('div', { class: 'info' });
  const qBox = h('div', { class: 'btns', role: 'group', 'aria-label': '선택한 무더기에 붙일 질문' });
  const tSl = S.slider(side, { label: '풍속 기준값 t', min: 0.25, max: 7.45, step: 0.05, value: st5.t, show: v => `${f(v, 2)} m/s`, onInput: v => {
    st5.t = v; const sp = specAt(st5.sel);
    if (sp.q?.key === 'wind') { sp.q = { key: 'wind', t: v }; sp.yes = {}; sp.no = {}; changed(); } else { save5(); draw(); }
  } });
  const curve = h('div', { style: 'border:1px solid var(--line);border-radius:12px' }), curveSvg = svg('svg', { role: 'img', 'aria-label': '풍속 기준값에 따른 정보 이득', style: 'display:block;width:100%;height:auto' });
  curve.append(curveSvg);
  const undo = btn('이 무더기를 잎으로 되돌리기', () => { const sp = specAt(st5.sel); delete sp.q; delete sp.yes; delete sp.no; changed(); });
  const presets = h('div', { class: 'btns' },
    btn('처음부터', () => { st5.spec = {}; st5.sel = ''; changed(); }),
    btn('바람·비·습도만 (깊이 2)', () => { st5.spec = G.autoGrowSpec(TRAIN, 2, KEYS); st5.sel = ''; changed(); }),
    btn('정보 이득으로 자동 (깊이 2)', () => { st5.spec = G.autoGrowSpec(TRAIN, 2); st5.sel = ''; changed(); }),
    btn('끝까지 자동', () => { st5.spec = G.autoGrowSpec(TRAIN, 99); st5.sel = ''; changed(); }));
  const score = S.numbers(h('div'), ['훈련 36일 맞힘', '새 20일 맞힘', '잎 · 깊이']);
  const testBtn = btn('새 20일로 시험하기', () => runTest(), { class: 'main' });
  const logBox = h('div', { class: 'table-wrap' });
  side.prepend(score.box, h('div', { class: 'btns' }, testBtn, ...presets.children), selInfo, qBox);
  side.append(curve, undo, logBox);

  function drawCurve(rows) {
    const s = curveSvg; s.replaceChildren(); S.setA(s, { viewBox: '0 0 340 120' });
    const P = S.plane(s, { l: 40, r: 326, t: 20, b: 92 }, { x0: 0, x1: 8, y0: 0, y1: 1 });
    P.axes({ xt: [0, 2, 4, 6, 8], yt: [0, 0.5, 1], xl: 't', yl: '', xf: v => String(v), yf: v => f(v, 1).replace(/\.0$/, '') });
    s.append(P.g);
    const g = t => G.gainQ(rows, { key: 'wind', t });
    svg('path', { d: S.curveD(g, P.X, P.Y, 0.1, 7.9, 400), fill: 'none', stroke: 'var(--area)', 'stroke-width': 3 }, s);
    const v = g(st5.t);
    svg('circle', { cx: P.X(st5.t), cy: P.Y(v), r: 6, fill: 'var(--accent)' }, s);
    text(s, Math.min(P.X(st5.t) + 8, 270), Math.max(P.Y(v) - 8, 30), `이득 ${f3(v)}`, { class: 't-accent t-b halo', 'font-size': 15 });
    text(s, 40, 14, '풍속 ≤ t의 정보 이득', { class: 't-muted', 'font-size': 13 });
  }

  function controls() {
    const nd = nodeAt(st5.sel), sp = specAt(st5.sel), path = st5.sel;
    const where = path ? [...path].map((c, i) => `${qName(nodeAt(path.slice(0, i)).q)} ${c === 'y' ? '예' : '아니요'}`).join(' → ') : '전체';
    selInfo.innerHTML = `고른 무더기: <b>${where}</b><br>${nd.n}일 · 나쁨 ${nd.bad} · 보통 ${nd.n - nd.bad}${nd.q ? ` · 지금 질문: ${qName(nd.q)}` : ''}`;
    const leafCount = G.leavesQ(my).length, full = !nd.q && leafCount >= MAX_LEAVES, deep = path.length >= MAX_DEPTH;
    const cands = [...KEYS.map(key => ({ key })), { key: 'wind', t: st5.t }];
    qBox.replaceChildren(...cands.map(q => {
      const [a, b] = G.splitQ(nd.rows, q), on = nd.q && nd.q.key === q.key && (q.key !== 'wind' || nd.q.t === q.t);
      const b1 = btn(`${qName(q)} (${f3(G.gainQ(nd.rows, q))})`, () => {
        if (q.key === 'wind') st5.t = q.t;
        sp.q = q; sp.yes = {}; sp.no = {}; changed();
      }, { 'aria-pressed': String(!!on) });
      b1.disabled = !a.length || !b.length || full || deep;
      if (!a.length || !b.length) b1.title = '한쪽 무더기가 비어 나눌 수 없습니다';
      return b1;
    }));
    if (full) qBox.append(h('p', { class: 'small muted' }, `잎은 ${MAX_LEAVES}개까지 만들 수 있습니다.`));
    else if (deep) qBox.append(h('p', { class: 'small muted' }, `깊이는 ${MAX_DEPTH}까지입니다.`));
    else if (nd.bad === 0 || nd.bad === nd.n) qBox.append(h('p', { class: 'small muted' }, '한 가지 색만 남은 무더기라 더 나눌 필요가 없습니다.'));
    undo.disabled = !nd.q;
    drawCurve(nd.rows);
  }

  // 나무 그림: 잎을 왼쪽부터 늘어놓고, 질문 상자는 두 자식의 가운데에 둔다
  function layout(nd, d, acc) {
    nd.d = d;
    if (!nd.q) { nd.x = acc.i++; nd.span = 1; return nd.x; }
    nd.x = (layout(nd.yes, d + 1, acc) + layout(nd.no, d + 1, acc)) / 2; nd.span = nd.yes.span + nd.no.span; return nd.x;
  }
  function draw() {
    my = G.grow(TRAIN, st5.spec);
    if (!nodeAt(st5.sel)) st5.sel = '';
    const L = G.leavesQ(my).length, D = G.depthQ(my);
    layout(my, 0, { i: 0 });
    const colW = W / L, rowH = D ? Math.min(140, (HH - 16 - NH - (tested ? 22 : 0)) / D) : 0;
    const X = nd => (nd.x + 0.5) * colW, Y = nd => 10 + nd.d * rowH;
    const s = S.canvas('fig5', W, HH), edges = svg('g', {}, s);
    const walk = (nd, path) => {
      if (nd.q) for (const [c, kid] of [['y', nd.yes], ['n', nd.no]]) {
        svg('line', { x1: X(nd), y1: Y(nd) + NH, x2: X(kid), y2: Y(kid), stroke: 'var(--muted)', 'stroke-width': 2 }, edges);
        text(edges, (X(nd) + X(kid)) / 2 + (c === 'y' ? -6 : 6), (Y(nd) + NH + Y(kid)) / 2 + 5, c === 'y' ? '예' : '아니요', { 'text-anchor': c === 'y' ? 'end' : 'start', class: 't-b halo', 'font-size': 16 });
        walk(kid, path + c);
      }
      box(nd, path);
    };
    const box = (nd, path) => {
      const bw = Math.min(170, nd.span * colW - 8), x = X(nd), y = Y(nd), sel = path === st5.sel, leaf = !nd.q, pred = nd.p >= 0.5;
      const t = tested?.get(path), hh = NH + (leaf && t ? 22 : 0), fs = bw < 112 ? 15 : 17;
      const g = svg('g', { tabindex: 0, role: 'button', 'aria-label': `${nd.n}일 중 나쁨 ${nd.bad} ${leaf ? '잎' : qName(nd.q)}${sel ? ' (선택됨)' : ''}`, style: 'cursor:pointer' }, s);
      const pick = () => { st5.sel = path; save5(); draw(); };
      g.addEventListener('click', pick);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); requestAnimationFrame(() => document.querySelector(`#fig5 [data-path="${path}"]`)?.focus()); } });
      g.dataset.path = path;
      svg('rect', { x: x - bw / 2, y, width: bw, height: hh, rx: 10, fill: 'var(--bg)', stroke: sel ? 'var(--accent)' : leaf ? 'var(--area)' : 'var(--ink)', 'stroke-width': sel ? 4 : leaf ? 2.5 : 1.5 }, g);
      text(g, x, y + 21, `나쁨 ${nd.bad}/${nd.n}`, { 'text-anchor': 'middle', class: 't-b', 'font-size': 17 });
      const w = bw - 20;
      svg('rect', { x: x - w / 2, y: y + 29, width: w, height: 9, fill: 'var(--blue)', rx: 3 }, g);
      svg('rect', { x: x - w / 2, y: y + 29, width: w * nd.p, height: 9, fill: 'var(--accent)', rx: 3 }, g);
      if (!leaf) text(g, x, y + 55, qName(nd.q), { 'text-anchor': 'middle', class: 't-area t-b', 'font-size': fs });
      else {
        text(g, x, y + 55, `→ ${pred ? '나쁨' : '보통'}`, { 'text-anchor': 'middle', class: `t-b ${pred ? 't-accent' : 't-blue'}`, 'font-size': fs });
        if (t) text(g, x, y + 78, `새 날 ✓${t.ok}/${t.n}`, { 'text-anchor': 'middle', class: 't-b', 'font-size': fs });
      }
    };
    walk(my, '');
    const train = G.correctQ(my, TRAIN);
    score.set('훈련 36일 맞힘', `${train}일`); score.set('새 20일 맞힘', tested ? `${tested.ok}일` : '?'); score.set('잎 · 깊이', `${L} · ${D}`);
    controls();
    logBox.replaceChildren(st5.log.length ? h('table', {}, h('tr', {}, h('th', {}, '시험'), h('th', { class: 'n' }, '잎'), h('th', { class: 'n' }, '깊이'), h('th', { class: 'n' }, '훈련 36일'), h('th', { class: 'n' }, '새 20일')),
      st5.log.map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), ...[r.leaves, r.depth, r.train, r.test].map(v => h('td', { class: 'n' }, String(v)))))) : '');
  }
  async function runTest() {
    const m = new Map();
    const leafOf = (nd, r, path = '') => (nd.q ? (G.askYes(nd.q, r) ? leafOf(nd.yes, r, path + 'y') : leafOf(nd.no, r, path + 'n')) : [nd, path]);
    tested = m; tested.ok = 0;
    let k = 0;
    await S.tween(1200, p => {
      for (; k < Math.round(p * TEST.length); k++) {
        const r = TEST[k], [lf, lp] = leafOf(my, r), ok = (lf.p >= 0.5 ? 1 : 0) === r.bad;
        if (!m.has(lp)) m.set(lp, { n: 0, ok: 0 });
        const c = m.get(lp);
        c.n++; if (ok) { c.ok++; tested.ok++; }
      }
      draw();
    });
    const row = { leaves: G.leavesQ(my).length, depth: G.depthQ(my), train: G.correctQ(my, TRAIN), test: tested.ok, spec: structuredClone(st5.spec) };
    st5.log = [...st5.log, row].slice(-8); save5(); draw();
  }
  draw();
  S.Check($('chk5'), { id: 5, step: 's5', q: '[끝까지 자동]으로 키운 나무는 훈련 36일을 모두 맞힙니다. 새 20일에서는 풍속 질문 하나짜리 나무(16일)와 비교해 어떨까요?', choices: [
    { t: '새 20일 점수는 16일로 같다. 질문을 늘려도 새 날은 더 맞히지 못했다.', ok: true, fb: '맞습니다. 훈련 점수는 34일 → 36일로 올랐지만 새 날 점수는 그대로입니다. 늘린 질문은 36일의 예외를 외운 것입니다(과대적합).' },
    { t: '훈련을 다 맞혔으니 새 20일도 모두 맞힌다.', fb: '[끝까지 자동]을 누르고 [새 20일로 시험하기]를 눌러 보세요.' },
    { t: '질문이 많을수록 새 날 점수도 늘 올라간다.', fb: '기록표에서 잎 수와 새 20일 점수를 비교해 보세요.' },
  ] });
}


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
    { q: '36일 전체에서 "풍속 ≤ t인가?"의 정보 이득이 가장 큰 기준값 t는 얼마일까요? (m/s, 소수 둘째 자리까지)', answer: 2.55, tol: 0.006, unit: 'm/s', fb: '맞습니다. 2.3 m/s와 2.8 m/s의 가운데인 2.55에서 이득이 약 0.722로, 바람 방향(약 0.041)보다 훨씬 큽니다.', hint: 'Step 5에서 전체 무더기를 고르고 t를 움직이며 이득 곡선이 가장 높은 곳을 찾아보세요. 이웃한 두 풍속의 가운데 값입니다.' },
  ],
});
SheetPanel($('sheet'), {
  filename: 'air-hand12.csv',
  columns: [{ key: 'day', label: '날' }, { key: 'dir', label: '바람' }, { key: 'rain', label: '비' }, { key: 'humidLv', label: '습도' }, { key: 'bad', label: '나쁨' }],
  rows: () => H12,
  formulas: ['서풍 날 수:     =COUNTIF(B2:B13,"서풍")', '서풍 중 나쁨:   =COUNTIFS(B2:B13,"서풍",E2:E13,1)', '나쁨 비율 p:    =H3/H2', '엔트로피:       =-(p*LOG(p,2)+(1-p)*LOG(1-p,2))   (p가 0이나 1이면 0)', '지니:           =1-p^2-(1-p)^2'],
});
S.ResultCode($('result'), { prefix: 'AIM4', payload: () => ({ review: S.reviewReport(), first: st.q1 ?? st.spec.key, tree: st.spec, correct: tree ? G.treeCorrect(tree) : null, mytree: st5.spec, mytrain: G.correctQ(my, TRAIN), tests: st5.log.map(({ spec, ...r }) => r) }) });
