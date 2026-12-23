/* 5차시 「증거 저울」 계산 모듈 — 화면과 무관한 순수 함수만 둔다.
 * 브라우저(activity.js)와 node(tests/verify.mjs)가 같은 함수를 쓴다. 분류: 나쁨(1) / 보통(0). */
import { naiveBayes } from '../../assets/data.js';

export { naiveBayes };

export const ATTR = {
  dir: { name: '바람', vals: ['서풍', '동풍'] },
  rain: { name: '비', vals: ['없음', '있음'] },
  humidLv: { name: '습도', vals: ['높음', '낮음'] },
};
export const KEYS = Object.keys(ATTR);
export const label = (k, v) => (k === 'dir' ? v : `${ATTR[k].name} ${v}`);

/** 빈도표: { 나쁨 일수, 보통 일수, cells: { key: { 값: [나쁨 중 개수, 보통 중 개수] } } } */
export function freqTable(rows) {
  const bad = rows.filter(r => r.bad), ok = rows.filter(r => !r.bad);
  const cells = {};
  for (const k of KEYS) {
    cells[k] = {};
    for (const v of ATTR[k].vals) cells[k][v] = [bad.filter(r => r[k] === v).length, ok.filter(r => r[k] === v).length];
  }
  return { nBad: bad.length, nOk: ok.length, n: rows.length, cells };
}

/**
 * 증거를 순서대로 올릴 때 저울 두 접시의 값. order: [[key, 값], ...]
 * 반환: 단계별 [{ key, v, like: [나쁨, 보통], score: [나쁨, 보통], post }] (0단계 = 사전확률)
 */
export function weighSteps(rows, order, { laplace = false } = {}) {
  const T = freqTable(rows);
  let score = [T.nBad / T.n, T.nOk / T.n];
  const out = [{ key: null, v: null, like: [1, 1], score: score.slice(), post: score[0] / (score[0] + score[1]) }];
  for (const [k, v] of order) {
    const kinds = ATTR[k].vals.length;
    const [cb, co] = T.cells[k][v];
    const like = laplace ? [(cb + 1) / (T.nBad + kinds), (co + 1) / (T.nOk + kinds)] : [cb / T.nBad, co / T.nOk];
    score = [score[0] * like[0], score[1] * like[1]];
    const tot = score[0] + score[1];
    out.push({ key: k, v, like, score: score.slice(), post: tot ? score[0] / tot : NaN, count: [cb, co] });
  }
  return out;
}

/** 조건부 독립 점검: 한 분류 안에서 두 조건이 함께 일어난 비율과 독립 가정의 곱 */
export function independence(rows, cls, [k1, v1], [k2, v2]) {
  const g = rows.filter(r => r.bad === cls), n = g.length;
  const a = g.filter(r => r[k1] === v1).length, b = g.filter(r => r[k2] === v2).length;
  const ab = g.filter(r => r[k1] === v1 && r[k2] === v2).length;
  return { n, a, b, ab, joint: ab / n, product: (a / n) * (b / n) };
}

/* ---------- Step 5 나만의 예보 저울: 훈련 full 36일 → 시험 eval 20일 ----------
 * uses: { dir: 0|1|2, rain: …, humidLv: … } — 각 증거를 저울에 몇 번 올리는지(2 = 같은 증거 두 번).
 * full 36일에는 빈도 0인 칸이 없어 보정 없이 계산한다(eval의 pBayes와 같은 모델). */
export function scaleModel(train, uses) {
  const by = [1, 0].map(c => train.filter(r => r.bad === c));
  const prior = by.map(g => g.length / train.length);
  const like = (k, v) => by.map(g => g.filter(r => r[k] === v).length / g.length);
  return r => {
    let s = prior.slice();
    for (const k of KEYS) for (let i = 0; i < (uses[k] || 0); i++) { const l = like(k, r[k]); s = [s[0] * l[0], s[1] * l[1]]; }
    const tot = s[0] + s[1];
    return tot ? s[0] / tot : 0.5;
  };
}
/** 확률 0.5 이상이면 나쁨으로 예보할 때 맞힌 날 수 */
export const correctNB = (model, rows) => rows.filter(r => (model(r) >= 0.5 ? 1 : 0) === r.bad).length;

/* ---------- 예보 게임: 12일 빈도표로 조건 카드 8장의 사후확률 예상하기 ---------- */
export const CARDS = [
  { dir: '서풍', rain: '없음', humidLv: '높음' }, { dir: '서풍', rain: '있음', humidLv: '낮음' },
  { dir: '서풍', rain: '없음', humidLv: '낮음' }, { dir: '서풍', rain: '있음', humidLv: '높음' },
  { dir: '동풍', rain: '없음', humidLv: '높음' }, { dir: '동풍', rain: '있음', humidLv: '낮음' },
  { dir: '동풍', rain: '없음', humidLv: '낮음' }, { dir: '동풍', rain: '있음', humidLv: '높음' },
];
/** 카드 한 장의 답: 보정 없는 사후확률과 라플라스 보정한 사후확률 */
export const cardAnswer = (rows, card) => ({ post: naiveBayes(rows, card).post, lap: naiveBayes(rows, card, { laplace: true }).post });
/** 예상이 얼마나 가까웠나: 차이 0.05 이하 명중, 0.15 이하 근접 */
export const guessGrade = d => (d <= 0.05 ? '명중' : d <= 0.15 ? '근접' : '멀다');

/** 손계산 카드(옛 교재·검증용): hand12, 서풍 · 비 없음 · 습도 높음 */
export const HAND_EVIDENCE = { dir: '서풍', rain: '없음', humidLv: '높음' };
export function handCalc(rows) {
  const nb = naiveBayes(rows, HAND_EVIDENCE);
  return {
    priorBad: nb.prior[0], priorOk: nb.prior[1],
    likeBad: KEYS.map(k => nb.likes[k][0]), likeOk: KEYS.map(k => nb.likes[k][1]),
    scoreBad: nb.score[0], scoreOk: nb.score[1], post: nb.post,
  };
}
