/* 3차시 「S자 곡선 맞추기」 계산 모듈 — 화면과 무관한 순수 함수만 둔다.
 * 브라우저(activity.js)와 node(tests/verify.mjs)가 같은 함수를 쓴다. 기호: z = ax + b, p = σ(z). */
import { sigmoid, odds, logOdds, logLoss, gradLogistic, gdStep } from '../../assets/data.js';

export { sigmoid, odds, logOdds, logLoss, gradLogistic };

/** 손계산 카드: hand8, a = −2, b = 6 (z가 모두 정수, 경계 x = 3) */
export const HAND = { a: -2, b: 6, eta: 0.5 };
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;

/** e^(−z) 표 (손계산에 주는 값, 소수 셋째 자리) */
export function expTable(zs) {
  return [...new Set(zs)].sort((p, q) => p - q).map(z => ({ z, e: r3(Math.exp(-z)) }));
}

/**
 * hand8 손계산 정답. 표에서 주는 e^(−z)(소수 셋째 자리)로 계산한 p를 소수 둘째 자리에서 반올림한다.
 * 반환: { a, b, xs, ys, z[], p[], pick(오즈·로그 오즈를 묻는 날의 번호), oddsPick, logOddsPick, boundary, table }
 */
export function handCalc(rows, { a = HAND.a, b = HAND.b } = {}) {
  const xs = rows.map(r => r.wind), ys = rows.map(r => r.bad);
  const z = xs.map(x => a * x + b);
  const table = expTable(z);
  const eOf = zz => table.find(t => t.z === zz).e;
  const p = z.map(zz => r2(1 / (1 + eOf(zz))));
  const pick = xs.indexOf(2);                       // x = 2 → z = 2
  return {
    a, b, xs, ys, z, p, table, pick,
    oddsPick: r2(Math.exp(z[pick])),                // 오즈 = p/(1−p) = e^z
    logOddsPick: z[pick],                           // 로그 오즈 = z
    boundary: -b / a,
    correct: p.filter((v, i) => (v >= 0.5 ? 1 : 0) === ys[i]).length,
  };
}

/** 정확도(경계 0.5) */
export function accuracy(a, b, xs, ys) {
  return xs.filter((x, i) => (sigmoid(a * x + b) >= 0.5 ? 1 : 0) === ys[i]).length / xs.length;
}

/** 제곱 오차와 로그 손실 비교 (한 날짜: 실제 y, 예측 p) */
export const sqErr = (y, p) => (p - y) ** 2;
export const logErr = (y, p) => -(y * Math.log(p) + (1 - y) * Math.log(1 - p));

/** 로지스틱 손실의 산: L(a, b), 기울기, 최소점(충분히 걸어 찾은 값) */
export function logisticMountain(rows) {
  const xs = rows.map(r => r.wind), ys = rows.map(r => r.bad);
  const L = (a, b) => logLoss(a, b, xs, ys);
  const grad = (a, b) => gradLogistic(a, b, xs, ys);
  let p = [0, 0];
  for (let i = 0; i < 40000; i++) p = gdStep(p[0], p[1], 0.5, grad);
  return { xs, ys, L, grad, best: { a: p[0], b: p[1] }, Lmin: L(p[0], p[1]), start: { a: 0, b: 0 } };
}

/**
 * 활성화 함수 갈아끼우기(Step 4): z = ax + b 다음에 끼우는 함수 g(z).
 * fn: 출력, d: 도함수(학습에서 기울기에 곱해지는 값), lo·hi: 출력 범위, prob: 확률로 읽을 수 있는가
 */
export const ACTS = {
  identity: { name: '항등 함수', fn: z => z, d: () => 1, lo: -Infinity, hi: Infinity, prob: false },
  step:     { name: '계단 함수', fn: z => (z >= 0 ? 1 : 0), d: () => 0, lo: 0, hi: 1, prob: false },
  sigmoid:  { name: '시그모이드', fn: z => sigmoid(z), d: z => sigmoid(z) * (1 - sigmoid(z)), lo: 0, hi: 1, prob: true },
  tanh:     { name: 'tanh', fn: z => Math.tanh(z), d: z => 1 - Math.tanh(z) ** 2, lo: -1, hi: 1, prob: false },
  relu:     { name: 'ReLU', fn: z => Math.max(0, z), d: z => (z > 0 ? 1 : 0), lo: 0, hi: Infinity, prob: false },
};

/** hand8을 HAND(a = −2, b = 6)로 넣었을 때 각 활성화 함수의 출력(소수 둘째 자리)과 0~1 안의 날 수 */
export function actTable(xs, a = HAND.a, b = HAND.b) {
  const z = xs.map(x => a * x + b);
  const out = {};
  for (const [k, A] of Object.entries(ACTS)) {
    const g = z.map(v => r2(A.fn(v)));
    out[k] = { g, inUnit: g.filter(v => v >= 0 && v <= 1).length };
  }
  return { z, out };
}

/** 경사하강법 한 걸음 */
export const gdStepLogi = (M, a, b, eta) => gdStep(a, b, eta, M.grad);
