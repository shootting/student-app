// 데이터 불러오기와 계산 함수 (순수 함수). 브라우저와 node(tests/verify.mjs)가 같은 함수를 쓴다.
// 기호는 CLAUDE.md §2와 통일: 모델 ŷ = ax + b, 손실 L(a, b), 학습률 η, 시그모이드 σ.

/* ---------- 데이터 ---------- */
/** 브라우저: fetch로 data/air-log.json을 읽는다. url은 페이지 기준 상대 경로. */
export async function loadData(url = '../../data/air-log.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error('데이터를 불러오지 못했습니다: ' + res.status);
  return res.json();
}

const sum = xs => xs.reduce((s, v) => s + v, 0);
const mean = xs => sum(xs) / xs.length;

/* ---------- 2차시: 선형 회귀 (입력 x 하나, 매개변수 a, b) ---------- */
export const predictLinear = (a, b, x) => a * x + b;

/** L(a, b) = (1/n) Σ (a xᵢ + b − yᵢ)² */
export function mse(a, b, xs, ys) {
  return mean(xs.map((x, i) => (a * x + b - ys[i]) ** 2));
}

/** [∂L/∂a, ∂L/∂b] = [(2/n) Σ (ŷᵢ − yᵢ) xᵢ, (2/n) Σ (ŷᵢ − yᵢ)] */
export function gradLinear(a, b, xs, ys) {
  const e = xs.map((x, i) => a * x + b - ys[i]);
  return [2 * mean(e.map((v, i) => v * xs[i])), 2 * mean(e)];
}

/** 방향 θ(라디안)로의 변화율 = ∂L/∂a·cosθ + ∂L/∂b·sinθ */
export function directional(grad, theta) {
  return grad[0] * Math.cos(theta) + grad[1] * Math.sin(theta);
}

/** 한 걸음: a ← a − η·∂L/∂a, b ← b − η·∂L/∂b */
export function gdStep(a, b, eta, gradFn) {
  const [ga, gb] = gradFn(a, b);
  return [a - eta * ga, b - eta * gb];
}

/** 최소제곱법: a = Σ(x−x̄)(y−ȳ)/Σ(x−x̄)², b = ȳ − a·x̄ */
export function leastSquares(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  const sxy = sum(xs.map((x, i) => (x - mx) * (ys[i] - my)));
  const sxx = sum(xs.map(x => (x - mx) ** 2));
  const a = sxy / sxx;
  return { a, b: my - a * mx };
}

// 2차시 전용 계산(산 만들기, 감소율, 손계산 정답)은 sessions/02-linear/gd-math.js에 있다.

/* ---------- 3차시: 로지스틱 회귀 (z = ax + b) ---------- */
export const sigmoid = z => 1 / (1 + Math.exp(-z));
export const odds = p => p / (1 - p);
export const logOdds = p => Math.log(p / (1 - p));

/** 로그 손실 (1/n) Σ −[y ln p + (1−y) ln(1−p)] */
export function logLoss(a, b, xs, ys) {
  return mean(xs.map((x, i) => {
    const p = sigmoid(a * x + b);
    return -(ys[i] * Math.log(p) + (1 - ys[i]) * Math.log(1 - p));
  }));
}

/** [∂L/∂a, ∂L/∂b] = [(1/n) Σ (pᵢ − yᵢ) xᵢ, (1/n) Σ (pᵢ − yᵢ)] */
export function gradLogistic(a, b, xs, ys) {
  const e = xs.map((x, i) => sigmoid(a * x + b) - ys[i]);
  return [mean(e.map((v, i) => v * xs[i])), mean(e)];
}

/** 경사하강법으로 로지스틱 회귀 학습 (eval의 pLogistic 계산에 사용) */
export function trainLogistic(xs, ys, { a = 0, b = 0, eta = 0.1, steps = 5000 } = {}) {
  for (let t = 0; t < steps; t++) [a, b] = gdStep(a, b, eta, (p, q) => gradLogistic(p, q, xs, ys));
  return { a, b };
}

/* ---------- 4차시: 의사결정나무 ---------- */
/** 엔트로피 −Σ p log₂ p (p = 0 항은 0) */
export const entropy = ps => -sum(ps.filter(p => p > 0).map(p => p * Math.log2(p)));
/** 지니 불순도 1 − Σ p² */
export const gini = ps => 1 - sum(ps.map(p => p * p));

/** labels(0/1 배열)의 비율 [나쁨, 보통] */
export function proportions(labels) {
  const n = labels.length, k = sum(labels);
  return n ? [k / n, (n - k) / n] : [0, 0];
}

/** 정보 이득: 부모 불순도 − 자식 불순도의 가중 평균. groups: [[0/1...], ...] */
export function infoGain(parent, groups, impurity = entropy) {
  const n = parent.length;
  const after = sum(groups.map(g => (g.length / n) * impurity(proportions(g))));
  return impurity(proportions(parent)) - after;
}

/** 속성 key 값으로 rows를 나눈다 → { 값: rows[] } */
export function splitBy(rows, key) {
  const out = {};
  for (const r of rows) (out[r[key]] ??= []).push(r);
  return out;
}

/**
 * 정보 이득이 가장 큰 질문부터 고르는 나무 (깊이 maxDepth까지). 같은 이득이면 keys 순서가 앞인 질문.
 * 노드: { n, bad, p(나쁨 비율), key?, gain?, kids?: { 값: 노드 } }. 잎의 p가 6차시의 pTree.
 */
export function buildTree(rows, keys, maxDepth = 2, { impurity = entropy, label = 'bad' } = {}) {
  const ys = rows.map(r => r[label]);
  const node = { n: rows.length, bad: sum(ys), p: rows.length ? sum(ys) / rows.length : NaN };
  if (maxDepth === 0 || node.bad === 0 || node.bad === node.n) return node;
  let best = null;
  for (const key of keys) {
    const parts = splitBy(rows, key);
    if (Object.keys(parts).length < 2) continue;
    const gain = infoGain(ys, Object.values(parts).map(g => g.map(r => r[label])), impurity);
    if (gain > 1e-12 && (!best || gain > best.gain + 1e-12)) best = { key, gain, parts };
  }
  if (!best) return node;
  node.key = best.key; node.gain = best.gain; node.kids = {};
  const rest = keys.filter(k => k !== best.key);
  for (const [v, g] of Object.entries(best.parts)) node.kids[v] = buildTree(g, rest, maxDepth - 1, { impurity, label });
  return node;
}

/** 나무로 한 날짜의 나쁨 확률(잎의 나쁨 비율). 훈련에 없던 값이면 그 노드의 비율 */
export function treePredict(tree, row) {
  let t = tree;
  while (t.kids && t.kids[row[t.key]]) t = t.kids[row[t.key]];
  return t.p;
}

/* ---------- 5차시: 나이브 베이즈 ---------- */
/**
 * P(나쁨 | 증거)를 계산한다. evidence: { dir: '서풍', rain: '없음', ... }
 * laplace = true 이면 각 조건 빈도에 +1, 분모에 +(그 속성의 값 개수).
 * 반환: { prior: [P(1), P(0)], likes: { key: [P(v|1), P(v|0)] }, score: [s1, s0], post: P(1|증거) }
 */
export function naiveBayes(rows, evidence, { laplace = false, label = 'bad' } = {}) {
  const cls = [1, 0];
  const byC = cls.map(c => rows.filter(r => r[label] === c));
  const prior = byC.map(g => g.length / rows.length);
  const likes = {};
  for (const [key, v] of Object.entries(evidence)) {
    const kinds = new Set(rows.map(r => r[key])).size;
    likes[key] = byC.map(g => {
      const k = g.filter(r => r[key] === v).length;
      return laplace ? (k + 1) / (g.length + kinds) : k / g.length;
    });
  }
  const score = cls.map((_, j) => prior[j] * Object.values(likes).reduce((p, l) => p * l[j], 1));
  const total = score[0] + score[1];
  return { prior, likes, score, post: total ? score[0] / total : NaN };
}

/* ---------- 6차시: 평가 지표 ---------- */
/** 임계값 t 이상이면 경보(1). 반환 { TP, FP, FN, TN } */
export function confusion(ys, ps, t) {
  const m = { TP: 0, FP: 0, FN: 0, TN: 0 };
  ys.forEach((y, i) => {
    const hat = ps[i] >= t ? 1 : 0;
    m[hat ? (y ? 'TP' : 'FP') : (y ? 'FN' : 'TN')]++;
  });
  return m;
}

const div = (a, b) => (b ? a / b : NaN);
export function metrics({ TP, FP, FN, TN }) {
  const precision = div(TP, TP + FP), recall = div(TP, TP + FN);
  return {
    accuracy: div(TP + TN, TP + FP + FN + TN),
    precision,
    recall, // = TPR
    f1: div(2 * precision * recall, precision + recall),
    fpr: div(FP, FP + TN),
  };
}

/** ROC 점들: 서로 다른 확률 값마다 임계값을 두고 (FPR, TPR). (0,0)~(1,1) 포함, FPR 오름차순 */
export function roc(ys, ps) {
  const ts = [Infinity, ...[...new Set(ps)].sort((a, b) => b - a)];
  return ts.map(t => {
    const m = metrics(confusion(ys, ps, t));
    return { t, fpr: m.fpr, tpr: m.recall };
  });
}

/** AUC: ROC 점 사이 사다리꼴 넓이의 합 */
export function auc(points) {
  let s = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1], q = points[i];
    s += (q.fpr - p.fpr) * (p.tpr + q.tpr) / 2;
  }
  return s;
}
