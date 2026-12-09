/* 2차시 「안개 낀 산」 계산 모듈 — 화면과 무관한 순수 함수만 둔다.
 * 브라우저(activity.js)와 node(tests/verify.mjs)가 같은 함수를 쓴다.
 * 공통 계산(MSE, 기울기, 최소제곱법)은 assets/data.js에서 가져온다. 데이터는 data/air-log.json. */
import { mse, gradLinear, leastSquares, directional } from '../../assets/data.js';

export { mse, gradLinear, leastSquares, directional };
const sum = xs => xs.reduce((s, v) => s + v, 0);

/* ---------- 같은 씨앗이면 같은 산 ---------- */
/** 문자열 씨앗으로 0~1 난수를 내는 함수 (기존 fog-mountain.html과 같은 방식) */
export function rng(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const r1 = x => Math.round(x * 10) / 10;

/**
 * ① 1변수 산 E(a).
 * 레벨 1·2: 실제 날짜로 만든 직선 ŷ = ax + b₀의 손실. 절편 b₀는 고정(그 날짜들의 최소제곱법 절편을 반올림).
 *   E(a) = (1/n)Σ(axᵢ + b₀ − yᵢ)², E′(a) = (2/n)Σ(axᵢ + b₀ − yᵢ)xᵢ.
 *   완만한 산 = 바람 약한 날(levels2d 1), 가파른 산 = 바람 센 날(levels2d 3). Σx²가 클수록 가파르다.
 * 레벨 3: 골짜기가 둘인 산(기존 앱의 4차 함수). 직선 하나의 손실로는 이런 산이 생기지 않는다.
 * 반환: { lv, name, E, dE, start, lo, hi, view: [보이는 a 범위], best, bestLoss, local?, steps, days?, b0? }
 */
export const LEVELS_1D = { 1: '완만한 산', 2: '가파른 산', 3: '골짜기가 둘인 산' };
const LV1D_DAYS = { 1: '1', 2: '3' };   // 1변수 레벨 → levels2d 날짜 조건
export function mountain1D(seed, lv, full, levels) {
  const R = rng(seed + '#1d' + lv); R();
  const q = x => x ** 4 - 4 * x * x + x + 6, dq = x => 4 * x ** 3 - 8 * x + 1;
  if (lv === 3) {
    const s = r1(1 + R() * 2);
    return { lv, name: LEVELS_1D[3], shift: s, E: a => q(a - s), dE: a => dq(a - s), start: r1(s + 0.5),
      lo: r1(s - 4), hi: r1(s + 4), view: [r1(s - 3), r1(s + 2.6)], best: s - 1.473, bestLoss: q(-1.473), local: s + 1.347, steps: 5 };
  }
  const { days } = mountain2D(full, levels, seed, +LV1D_DAYS[lv]);
  const xs = days.map(r => r.wind), ys = days.map(r => r.pm), n = xs.length;
  const b0 = Math.round(leastSquares(xs, ys).b);
  const Sxx = sum(xs.map(x => x * x)), Sx = sum(xs), Sxy = sum(xs.map((x, i) => x * ys[i]));
  const E = a => mse(a, b0, xs, ys), dE = a => (2 / n) * (a * Sxx + b0 * Sx - Sxy);
  const best = (Sxy - b0 * Sx) / Sxx;
  // 출발: 바닥에서 3~6만큼 떨어진 곳(왼쪽/오른쪽은 씨앗이 정한다)
  const side = R() < 0.5 ? -1 : 1, off = 3 + R() * 3;
  const start = side > 0 ? Math.ceil(best + off) : Math.floor(best - off);
  const c = (start + best) / 2, hw = Math.abs(start - best) * 0.85 + 3;
  return { lv, name: LEVELS_1D[lv], E, dE, start, best, bestLoss: E(best), steps: 5, days, b0,
    view: [r1(c - hw), r1(c + hw)], lo: r1(c - hw - 10), hi: r1(c + hw + 10) };
}

/**
 * 식으로 미분해 보기(①·② 무대의 식 카드). 손실을 전개한 계수.
 * ① 레벨 1·2: E(a) = c2·a² + c1·a + c0  →  E′(a) = 2c2·a + c1
 *    c2 = Σx²/n, c1 = 2Σx(b₀ − y)/n, c0 = Σ(b₀ − y)²/n
 * ① 레벨 3: E(a) = u⁴ − 4u² + u + 6 (u = a − s)  →  E′(a) = 4u³ − 8u + 1
 */
export function expand1D(M) {
  if (!M.days) return { quartic: true, s: M.shift };
  const xs = M.days.map(r => r.wind), ys = M.days.map(r => r.pm), n = xs.length, b0 = M.b0;
  return { c2: sum(xs.map(x => x * x)) / n, c1: (2 * sum(xs.map((x, i) => x * (b0 - ys[i])))) / n, c0: sum(ys.map(y => (b0 - y) ** 2)) / n };
}
/**
 * ② L(a, b) = A·a² + B·ab + C·b² + D·a + E·b + F
 *    ∂L/∂a = 2A·a + B·b + D,  ∂L/∂b = B·a + 2C·b + E
 *    A = Σx²/n, B = 2Σx/n, C = 1, D = −2Σxy/n, E = −2Σy/n, F = Σy²/n
 */
export function expand2D(M) {
  const { n, x, y, xx, xy, yy } = M.S;
  return { A: xx / n, B: (2 * x) / n, C: 1, D: (-2 * xy) / n, E: (-2 * y) / n, F: yy / n };
}

/** 선형 회귀 손실을 합으로 미리 계산해 두는 산 (L, 기울기, 최소점) */
export function linearMountain(xs, ys) {
  const n = xs.length;
  const S = { n, x: sum(xs), y: sum(ys), xx: sum(xs.map(x => x * x)), xy: sum(xs.map((x, i) => x * ys[i])), yy: sum(ys.map(y => y * y)) };
  const L = (a, b) => (a * a * S.xx + n * b * b + 2 * a * b * S.x - 2 * a * S.xy - 2 * b * S.y + S.yy) / n;
  const grad = (a, b) => [(2 / n) * (a * S.xx + b * S.x - S.xy), (2 / n) * (a * S.x + n * b - S.y)];
  const best = leastSquares(xs, ys);
  // 헤세 행렬(맛보기)의 고윳값: 가파르기와 길쭉함
  const tr = (2 / n) * (S.xx + n), det = (4 / n / n) * (n * S.xx - S.x * S.x), d = Math.sqrt(tr * tr - 4 * det);
  return { xs, ys, S, L, grad, best, Lmin: L(best.a, best.b), lamMax: (tr + d) / 2, lamMin: (tr - d) / 2 };
}

/**
 * ② 2변수 산: full에서 레벨 조건에 맞는 날짜를 씨앗으로 골라 만든다.
 * levels: air-log.json의 levels2d
 */
export function mountain2D(full, levels, seed, lv) {
  const cfg = levels[String(lv)];
  const pool = full.filter(r => (cfg.windMax == null || r.wind <= cfg.windMax) && (cfg.windMin == null || r.wind >= cfg.windMin));
  const R = rng(seed + '#2d' + lv); R();
  const order = pool.map(r => [R(), r]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const days = order.slice(0, cfg.days).sort((p, q) => p.day - q.day);
  const M = linearMountain(days.map(r => r.wind), days.map(r => r.pm));
  // 출발점: a = 0(풍속을 무시하는 직선), b는 바닥보다 10~25 높게.
  // 바닥의 a는 음수라서 a = 0이면 예측이 높아지고, b도 높으면 두 어긋남이 같은 쪽으로 쌓여 골짜기 위에 서지 않는다.
  const start = { a: 0, b: Math.round(M.best.b + 10 + R() * 15) };
  return { lv, name: cfg.name, steps: cfg.steps, days, ...M, start };
}

/** ③ 연습 산: hand5로 만든 고정된 산. 손계산 출발점 (−5, 50), η = 0.05 */
export const HAND = { a: -5, b: 50, eta: 0.05 };
export function practiceMountain(hand5) {
  const M = linearMountain(hand5.map(r => r.wind), hand5.map(r => r.pm));
  return { ...M, lv: 0, name: '연습 산 (5일)', days: hand5, start: { a: HAND.a, b: HAND.b }, steps: 5 };
}

/** 손계산 카드의 모든 정답 (교재·웹앱·검증이 같은 값을 쓴다) */
export function handCalc(hand5, { a, b, eta } = HAND) {
  const xs = hand5.map(r => r.wind), ys = hand5.map(r => r.pm), n = xs.length;
  const yhat = xs.map(x => a * x + b), err = yhat.map((v, i) => v - ys[i]);
  const L = mse(a, b, xs, ys), [ga, gb] = gradLinear(a, b, xs, ys);
  return {
    a, b, eta, n, xs, ys, yhat, err,
    sumErr: sum(err), sumErr2: sum(err.map(e => e * e)), sumErrX: sum(err.map((e, i) => e * xs[i])),
    L, ga, gb, nextA: a - eta * ga, nextB: b - eta * gb,
  };
}

/* ---------- 걷기 ---------- */
/** 발밑 재기: 아주 조금(h) 움직였을 때 ΔL ÷ h. k = 0이면 a 방향, 1이면 b 방향 */
export function probe(M, a, b, k, h = 0.01) {
  return (k === 0 ? M.L(a + h, b) - M.L(a, b) : M.L(a, b + h) - M.L(a, b)) / h;
}
/** 가장 가파른 내리막 방향(도, 0~360): 기울기 벡터의 반대 방향 */
export const steepestDeg = g => ((Math.atan2(-g[1], -g[0]) * 180) / Math.PI + 360) % 360;
/** 두 방향(도) 사이의 각 (0~180) */
export function angleGap(d1, d2) { let d = Math.abs(d1 - d2) % 360; return d > 180 ? 360 - d : d; }
/** 경사하강법 한 걸음: 1변수 a ← a − η·E′(a), 2변수 (a, b) ← (a, b) − η·∇L */
export const gdStep1 = (M, a, eta) => a - eta * M.dE(a);
export function gdStep2(M, a, b, eta) { const [ga, gb] = M.grad(a, b); return [a - eta * ga, b - eta * gb]; }

/* ---------- 점수 ---------- */
/** 손실 감소율: 출발에서 바닥까지 거리 중 내려온 비율 (1 = 바닥 도착, 음수 = 출발보다 높아짐) */
export function reduction(L0, L, Lmin) {
  return (L0 - L) / (L0 - Lmin);
}
/** 바닥 도착 기준: 감소율 99% 이상이면 걸음이 남아도 도착으로 보고 안개를 걷는다 */
export const ARRIVE = 0.99;
/** 감소율 → 결과 이름 */
export function reductionLabel(r) {
  if (!Number.isFinite(r) || r < 0) return { tier: 1, label: '길을 잃음' };
  if (r >= 0.99) return { tier: 4, label: '바닥 도착' };
  if (r >= 0.9) return { tier: 3, label: '거의 도착' };
  return { tier: 2, label: '산 중턱' };
}

/** ④ 학습률 값 목록 (슬라이더) */
export const ETAS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1, 1.2, 1.5];
