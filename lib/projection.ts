import type { Point } from "./types";
// Solve the inverse projective map directly, avoiding a perspective divide per vertex.
export function homography(q: Point[]) {
  if (q.length !== 4) throw Error("Set four perspective corners");
  const a = q.flatMap(([x, y], i) => {
    const u = +(i === 1 || i === 2),
      v = +(i >= 2);
    return [
      [x, y, 1, 0, 0, 0, -x * u, -y * u, u],
      [0, 0, 0, x, y, 1, -x * v, -y * v, v],
    ];
  });
  for (let j = 0; j < 8; j++) {
    let k = j;
    for (let i = j + 1; i < 8; i++)
      if (Math.abs(a[i][j]) > Math.abs(a[k][j])) k = i;
    [a[j], a[k]] = [a[k], a[j]];
    const d = a[j][j];
    if (Math.abs(d) < 1e-9)
      throw Error("Perspective corners must form a rectangle in perspective");
    a[j] = a[j].map((x) => x / d);
    for (let i = 0; i < 8; i++)
      if (i !== j) {
        const f = a[i][j];
        a[i] = a[i].map((x, l) => x - f * a[j][l]);
      }
  }
  return [...a.map((r) => r[8]), 1];
}
export function project(m: number[], [x, y]: Point): Point {
  const d = m[6] * x + m[7] * y + 1;
  return [(m[0] * x + m[1] * y + m[2]) / d, (m[3] * x + m[4] * y + m[5]) / d];
}
