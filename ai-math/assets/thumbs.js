// 허브(index.html) 차시 카드 그림. 300×190 SVG 문자열을 만든다.
// 색은 common.css 변수(--area, --accent, --blue, --ink, --muted, --bg)를 style로 써서 다크 모드에서 바로 바뀐다.
// 3·4·5차시 그림은 승인된 hand8·hand12 값, 6차시 ROC는 eval로 계산한 실제 곡선이다.
import { sigmoid, roc } from './data.js';

const W = 300, H = 190;
const c = v => `var(--${v})`;
const svg = (body, label) =>
  `<svg class="thumb-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" style="fill:var(--thumb)"/>${body}</svg>`;
const txt = (x, y, s, { size = 13, fill = 'muted', anchor = 'middle', weight = 500 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" style="fill:${c(fill)};font:${weight} ${size}px var(--font)">${s}</text>`;

/* 2차시 안개 낀 산: 기울어진 등고선, 안개, 발자국 */
function linear() {
  const cx = 172, cy = 104;
  let rings = '';
  for (let i = 7; i >= 1; i--) {
    const rx = i * 19, ry = rx * 0.42;
    rings += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(-24 ${cx} ${cy})" style="fill:none;stroke:${c('area')};stroke-width:2;opacity:${(0.25 + (8 - i) * 0.09).toFixed(2)}"/>`;
  }
  const steps = [[34, 34], [66, 58], [92, 68], [116, 86], [140, 92]];
  const [hx, hy] = steps.at(-1);
  return svg(`
  <defs><mask id="fogHole"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${hx}" cy="${hy}" r="40" fill="#000"/></mask></defs>
  ${rings}
  <path d="M${cx - 6} ${cy - 6}l12 12M${cx + 6} ${cy - 6}l-12 12" style="stroke:${c('ink')};stroke-width:2.5;opacity:.45"/>
  <rect width="${W}" height="${H}" mask="url(#fogHole)" style="fill:${c('bg')};opacity:.62"/>
  <polyline points="${steps.map(p => p.join(',')).join(' ')}" style="fill:none;stroke:${c('accent')};stroke-width:2.5;stroke-dasharray:2 6;stroke-linecap:round"/>
  ${steps.slice(0, -1).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" style="fill:${c('accent')}"/>`).join('')}
  <line x1="${hx}" y1="${hy}" x2="${hx + 26}" y2="${hy + 9}" style="stroke:${c('blue')};stroke-width:3;stroke-linecap:round"/>
  <path d="M${hx + 26} ${hy + 9}l-9 -7 1 11z" style="fill:${c('blue')}"/>
  <circle cx="${hx}" cy="${hy}" r="8" style="fill:${c('accent')};stroke:${c('bg')};stroke-width:3"/>
  ${txt(286, 178, 'L(a, b)', { anchor: 'end', fill: 'ink', weight: 700 })}`, '안개 속 등고선 위를 걸어 내려가는 발자국');
}

/* 3차시 S자 곡선: hand8의 0/1 점과 σ(−2x + 6) */
function logistic(data) {
  const pts = data?.hand8?.map(r => [r.wind, r.bad]) ??
    [[1, 1], [1.5, 1], [2, 1], [2.5, 0], [3.5, 1], [4, 0], [5, 0], [6, 0]];
  const X = x => 34 + x * 37, Y = p => 158 - p * 120;
  let d = '';
  for (let i = 0; i <= 60; i++) { const x = 0.2 + i * 6.6 / 60; d += `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(sigmoid(-2 * x + 6)).toFixed(1)}`; }
  return svg(`
  <line x1="${X(0)}" y1="${Y(0)}" x2="${X(7)}" y2="${Y(0)}" style="stroke:${c('muted')};stroke-width:1.2"/>
  <line x1="${X(0)}" y1="${Y(1)}" x2="${X(7)}" y2="${Y(1)}" style="stroke:${c('muted')};stroke-width:1;stroke-dasharray:3 4;opacity:.6"/>
  <line x1="${X(0)}" y1="${Y(0.5)}" x2="${X(7)}" y2="${Y(0.5)}" style="stroke:${c('muted')};stroke-width:1;stroke-dasharray:3 4;opacity:.6"/>
  <line x1="${X(3)}" y1="${Y(1) - 8}" x2="${X(3)}" y2="${Y(0)}" style="stroke:${c('ink')};stroke-width:1.5;stroke-dasharray:5 4;opacity:.55"/>
  <path d="${d}" style="fill:none;stroke:${c('area')};stroke-width:4;stroke-linecap:round"/>
  ${pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="7" style="fill:${c(y ? 'accent' : 'blue')};stroke:${c('bg')};stroke-width:2"/>`).join('')}
  ${txt(X(0) - 6, Y(1) + 4, '1', { anchor: 'end' })}${txt(X(0) - 6, Y(0.5) + 4, '½', { anchor: 'end' })}${txt(X(0) - 6, Y(0) + 4, '0', { anchor: 'end' })}
  ${txt(X(3), 180, '경계 3 m/s', { fill: 'ink' })}
  ${txt(286, 78, 'σ(z)', { anchor: 'end', fill: 'area', weight: 700, size: 15 })}`, '나쁨과 보통 점 위에 맞춘 S자 곡선');
}

/* 4차시 질문 나무: hand12를 바람 → 비로 나눈 깊이 2 나무와 카드 무더기 */
function tree() {
  const box = (x, y, w, s) =>
    `<rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="9" style="fill:${c('bg')};stroke:${c('area')};stroke-width:2"/>${txt(x, y + 5, s, { fill: 'ink', weight: 700, size: 13.5 })}`;
  const pile = (x, y, cols) => cols.map((k, i) =>
    `<rect x="${x - cols.length * 4.5 + i * 9 - 7}" y="${y}" width="14" height="20" rx="3" style="fill:${c(k)};stroke:${c('bg')};stroke-width:1.5"/>`).join('');
  const edge = (x1, y1, x2, y2, s, sx, sy, anchor) =>
    `<path d="M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}" style="fill:none;stroke:${c('muted')};stroke-width:2"/>${txt(sx, sy, s, { size: 12.5, anchor })}`;
  const A = 'accent', B = 'blue';
  return svg(`
  ${edge(150, 43, 92, 82, '서풍', 114, 60, 'end')}${edge(150, 43, 232, 128, '동풍', 208, 76, 'start')}
  ${edge(92, 112, 50, 136, '비 없음', 64, 120, 'end')}${edge(92, 112, 140, 136, '있음', 122, 120, 'start')}
  ${box(150, 30, 104, '바람 방향?')}${box(92, 98, 64, '비?')}
  ${pile(50, 140, [A, A, A, A, A])}${pile(140, 140, [A, B, B])}${pile(232, 132, [B, B, B, B])}
  ${txt(50, 178, '나쁨 5/5', { size: 12.5 })}${txt(140, 178, '나쁨 1/3', { size: 12.5 })}${txt(232, 170, '나쁨 0/4', { size: 12.5 })}`, '바람 방향과 비로 카드를 나누는 질문 나무');
}

/* 5차시 증거 저울: 나쁨 쪽으로 기운 저울 (점수 10 : 1) */
function bayes() {
  const px = 150, py = 50, L = 96, t = 13 * Math.PI / 180;
  const lx = px - L * Math.cos(t), ly = py + L * Math.sin(t), rx = px + L * Math.cos(t), ry = py - L * Math.sin(t);
  const pan = (x, y, k, n, s) => {
    const dy = 46, blocks = Array.from({ length: n }, (_, i) =>
      `<rect x="${x - 21 + (i % 3) * 14}" y="${y + dy - 14 - Math.floor(i / 3) * 12}" width="12" height="10" rx="2" style="fill:${c(k)}"/>`).join('');
    return `<path d="M${x} ${y}L${x - 28} ${y + dy}M${x} ${y}L${x + 28} ${y + dy}" style="stroke:${c('muted')};stroke-width:1.5"/>
    <path d="M${x - 34} ${y + dy}Q${x} ${y + dy + 18} ${x + 34} ${y + dy}z" style="fill:${c('bg')};stroke:${c('ink')};stroke-width:2"/>${blocks}
    ${txt(x, y + dy + 34, s, { fill: k, weight: 700, size: 14 })}`;
  };
  return svg(`
  <path d="M${px} ${py}L${px} 160M${px - 34} 168h68l-12 -10h-44z" style="fill:${c('muted')};stroke:${c('muted')};stroke-width:4;stroke-linejoin:round"/>
  <line x1="${lx}" y1="${ly}" x2="${rx}" y2="${ry}" style="stroke:${c('ink')};stroke-width:5;stroke-linecap:round"/>
  <circle cx="${px}" cy="${py}" r="6" style="fill:${c('area')}"/>
  ${pan(lx, ly, 'accent', 9, '나쁨')}${pan(rx, ry, 'blue', 1, '보통')}
  ${txt(px, 26, '10 : 1', { fill: 'ink', weight: 700, size: 15 })}`, '나쁨 쪽으로 기운 증거 저울');
}

/* 6차시 예보 성적표: eval 20일로 그린 세 모델의 ROC 곡선 */
function evaluation(data) {
  const x0 = 66, y0 = 168, S = 148, X = f => x0 + f * S, Y = t => y0 - t * S;
  const curve = k => {
    if (!data?.eval) return null;
    return roc(data.eval.map(r => r.bad), data.eval.map(r => r[k])).map(p => `${X(p.fpr).toFixed(1)},${Y(p.tpr).toFixed(1)}`);
  };
  const lg = curve('pLogistic'), nb = curve('pBayes'), tr = curve('pTree');
  const line = (pts, col, w = 3) => pts ? `<polyline points="${pts.join(' ')}" style="fill:none;stroke:${c(col)};stroke-width:${w};stroke-linejoin:round"/>` : '';
  return svg(`
  ${lg ? `<polygon points="${X(0)},${Y(0)} ${lg.join(' ')} ${X(1)},${Y(0)}" style="fill:${c('area')};opacity:.18"/>` : ''}
  <rect x="${X(0)}" y="${Y(1)}" width="${S}" height="${S}" style="fill:none;stroke:${c('muted')};stroke-width:1.2"/>
  <line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" style="stroke:${c('muted')};stroke-width:1.2;stroke-dasharray:4 4"/>
  ${line(tr, 'blue', 2.5)}${line(nb, 'accent', 2.5)}${line(lg, 'area', 3.5)}
  ${txt(X(0) - 8, Y(1) + 10, '재현율', { anchor: 'end', size: 12 })}${txt(X(1), y0 + 16, '헛경보율', { anchor: 'end', size: 12 })}
  ${txt(X(1) + 10, Y(0.9), '로지스틱', { anchor: 'start', fill: 'area', weight: 700, size: 12.5 })}
  ${txt(X(1) + 10, Y(0.72), '증거 저울', { anchor: 'start', fill: 'accent', weight: 700, size: 12.5 })}
  ${txt(X(1) + 10, Y(0.54), '질문 나무', { anchor: 'start', fill: 'blue', weight: 700, size: 12.5 })}
  ${txt(X(0.62), Y(0.3), 'AUC', { fill: 'area', weight: 700, size: 15 })}`, '세 모델의 ROC 곡선과 곡선 아래 넓이');
}

export const THUMBS = { 2: linear, 3: logistic, 4: tree, 5: bayes, 6: evaluation };
