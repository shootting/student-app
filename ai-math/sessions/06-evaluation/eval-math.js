/* 6차시 「예보 성적표」 계산 모듈 — 화면과 무관한 순수 함수만 둔다.
 * 브라우저(activity.js)와 node(tests/verify.mjs)가 같은 함수를 쓴다. 경보 규칙: 나쁨 확률 p ≥ 임계값 t 이면 경보(1). */
import { confusion, metrics, roc, auc } from '../../assets/data.js';

export { confusion, metrics, roc, auc };

/** 세 모델: eval 묶음의 열 이름과 화면 이름 */
export const MODELS = [
  { key: 'pLogistic', name: '로지스틱', from: '2차시 S자 곡선' },
  { key: 'pTree', name: '질문 나무', from: '3차시 질문 나무' },
  { key: 'pBayes', name: '증거 저울', from: '4차시 증거 저울' },
];
export const T_NONE = 1.01;    // 이 임계값이면 경보가 하나도 울리지 않는다(모두 '보통')

export function scoresOf(rows, key) {
  return { ys: rows.map(r => r.bad), ps: rows.map(r => r[key]) };
}
/** 임계값 t에서의 혼동행렬과 지표 */
export function at(rows, key, t) {
  const { ys, ps } = scoresOf(rows, key);
  const m = confusion(ys, ps, t);
  return { ...m, ...metrics(m) };
}
export function rocOf(rows, key) { const { ys, ps } = scoresOf(rows, key); return roc(ys, ps); }
export function aucOf(rows, key) { return auc(rocOf(rows, key)); }
/** 서로 다른 확률 값의 개수(ROC 계단의 수) */
export const levels = (rows, key) => new Set(rows.map(r => r[key])).size;
/** 재현율이 100%인 가장 높은 임계값 = 나쁨인 날 중 가장 낮은 확률 */
export const recall100 = (rows, key) => Math.min(...rows.filter(r => r.bad).map(r => r[key]));

/* ---------- Step 6 세 모델 합치기 (2026-12-24) ---------- */
/** 고른 모델들의 확률 평균을 pMix 열로 더한다. 같은 평균이 부동소수 오차로 갈리지 않게 1e-9로 반올림 */
export const MIX = 'pMix';
export function mixRows(rows, keys) {
  return rows.map(r => ({ ...r, [MIX]: keys.length ? Math.round(keys.reduce((a, k) => a + r[k], 0) / keys.length * 1e9) / 1e9 : 0.5 }));
}

/* ---------- 쌍 맞히기: AUC = 바르게 줄 세운 (나쁨, 보통) 쌍의 비율 ---------- */
/** 나쁨인 날 × 보통인 날의 모든 쌍. s = 1(나쁨 쪽 확률이 더 큼), 0.5(같음), 0(거꾸로) */
export function pairs(rows, key) {
  const P = rows.filter(r => r.bad), N = rows.filter(r => !r.bad);
  return P.flatMap((p, i) => N.map((n, j) => ({ i, j, bad: p, ok: n, s: p[key] > n[key] ? 1 : p[key] === n[key] ? 0.5 : 0 })));
}
export const pairScore = (rows, key) => pairs(rows, key).reduce((a, q) => a + q.s, 0);
/** 쌍을 내놓는 순서(씨앗으로 고정)와 쌍마다 나쁨인 날을 A, B 중 어디에 둘지 */
export function pairOrder(n, seed = 2026) {
  let x = seed >>> 0;
  const rnd = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 2 ** 32; };
  const idx = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx.map(k => ({ k, badIsA: rnd() < 0.5 }));
}

/** 손계산 카드(옛 교재·검증용): 로지스틱, 임계값 0.5 + 질문 나무 AUC(사다리꼴 넓이의 합) */
export const HAND = { key: 'pLogistic', t: 0.5, treeKey: 'pTree' };
export function handCalc(rows) {
  const m = at(rows, HAND.key, HAND.t);
  const pts = rocOf(rows, HAND.treeKey);
  return { ...m, treePts: pts, treeAuc: auc(pts) };
}
