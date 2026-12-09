/* 4차시 「질문 나무 키우기」 계산 모듈 — 화면과 무관한 순수 함수만 둔다.
 * 브라우저(activity.js)와 node(tests/verify.mjs)가 같은 함수를 쓴다. */
import { entropy, gini, proportions, infoGain, splitBy, buildTree, treePredict } from '../../assets/data.js';
import { rng } from '../02-linear/gd-math.js';

export { entropy, gini, proportions, infoGain, splitBy, buildTree, treePredict };
const sum = xs => xs.reduce((s, v) => s + v, 0);

/** 질문 세 가지와 두 갈래의 값 (왼쪽, 오른쪽 순서) */
export const QUESTIONS = {
  dir: { name: '바람 방향', ask: '서풍인가?', vals: ['서풍', '동풍'] },
  rain: { name: '비', ask: '비가 없나?', vals: ['없음', '있음'] },
  humidLv: { name: '습도', ask: '습도가 높나?', vals: ['높음', '낮음'] },
};
export const KEYS = Object.keys(QUESTIONS);
export const IMP = { entropy, gini };

/** 무더기 하나의 불순도 */
export const impOf = (rows, imp = entropy) => (rows.length ? imp(proportions(rows.map(r => r.bad))) : 0);

/** 한 질문으로 나눈 결과: 두 무더기, 나누기 전·후 불순도, 정보 이득 */
export function splitStats(rows, key, imp = entropy) {
  const n = rows.length;
  const groups = QUESTIONS[key].vals.map(v => {
    const g = rows.filter(r => r[key] === v);
    return { v, rows: g, n: g.length, bad: sum(g.map(r => r.bad)), imp: impOf(g, imp) };
  });
  const before = impOf(rows, imp);
  const after = sum(groups.map(g => (g.n / n) * g.imp));
  return { key, groups, before, after, gain: before - after };
}

/** 첫 질문 순위 (이득 큰 순) */
export function ranking(rows, imp = entropy) {
  return KEYS.map(k => splitStats(rows, k, imp)).sort((a, b) => b.gain - a.gain);
}

/**
 * 사람이 고른 질문으로 만든 나무. spec: { key, kids: { 값: spec } } (key가 없으면 잎)
 * 반환 노드: { rows, n, bad, p, key?, gain?, kids? }
 */
export function growTree(rows, spec = {}, imp = entropy) {
  const node = { rows, n: rows.length, bad: sum(rows.map(r => r.bad)), imp: impOf(rows, imp) };
  node.p = node.n ? node.bad / node.n : NaN;
  if (spec.key) {
    node.key = spec.key;
    node.gain = splitStats(rows, spec.key, imp).gain;
    node.kids = {};
    for (const v of QUESTIONS[spec.key].vals) node.kids[v] = growTree(rows.filter(r => r[spec.key] === v), spec.kids?.[v] || {}, imp);
  }
  return node;
}
/** 잎의 다수결로 맞힌 날 수 (동률이면 '나쁨'으로 예보) */
export function treeCorrect(node) {
  if (!node.kids) return node.n ? Math.max(node.bad, node.n - node.bad) : 0;
  return sum(Object.values(node.kids).map(treeCorrect));
}
export function leaves(node) { return node.kids ? Object.values(node.kids).flatMap(leaves) : [node]; }

/** 정보 이득이 가장 큰 질문을 깊이 2까지 고른 나무의 spec (data.js buildTree와 같은 규칙) */
export function autoSpec(rows, depth = 2, keys = KEYS, imp = entropy) {
  const t = buildTree(rows, keys, depth, { impurity: imp });
  const toSpec = nd => (nd.key ? { key: nd.key, kids: Object.fromEntries(Object.entries(nd.kids).map(([v, c]) => [v, toSpec(c)])) } : {});
  return toSpec(t);
}

/** 손계산 카드 정답: hand12를 바람 방향으로 나누기 */
export function handCalc(rows) {
  const e = splitStats(rows, 'dir', entropy), g = splitStats(rows, 'dir', gini);
  const [w, east] = e.groups;
  return {
    nW: w.n, badW: w.bad, nE: east.n, badE: east.bad, n: rows.length,
    Hparent: e.before, Hw: w.imp, He: east.imp, Hafter: e.after, gain: e.gain,
    Gparent: g.before, Gw: g.groups[0].imp, Ge: g.groups[1].imp, Gafter: g.after, ggain: g.gain,
  };
}

/** 랜덤 포레스트 맛보기: 씨앗으로 날짜를 복원 추출해 깊이 2 나무 3그루 */
export function forest(rows, seed = 'forest', count = 3) {
  const out = [];
  for (let t = 0; t < count; t++) {
    const R = rng(`${seed}-${t}`);
    const sample = rows.map(() => rows[Math.floor(R() * rows.length)]);
    // 질문 하나를 빼고 두 가지로만 키운다(나무마다 다른 질문)
    const drop = KEYS[t % KEYS.length];
    const keys = KEYS.filter(k => k !== drop);
    const tree = buildTree(sample, keys, 2);
    out.push({ sample: sample.map(r => r.day), keys, tree });
  }
  return out;
}
/** 새 날짜에 대한 나무 하나의 예보 (잎 비율 ≥ 0.5 → 나쁨) */
export const vote = (tree, day) => (treePredict(tree, day) >= 0.5 ? 1 : 0);
