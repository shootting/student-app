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

/** 손계산 카드: 로지스틱, 임계값 0.5 + 질문 나무 AUC(사다리꼴 넓이의 합) */
export const HAND = { key: 'pLogistic', t: 0.5, treeKey: 'pTree' };
export function handCalc(rows) {
  const m = at(rows, HAND.key, HAND.t);
  const pts = rocOf(rows, HAND.treeKey);
  return { ...m, treePts: pts, treeAuc: auc(pts) };
}
