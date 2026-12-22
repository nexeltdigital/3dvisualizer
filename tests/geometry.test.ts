import { test } from "node:test";
import assert from "node:assert/strict";
import { homography, project } from "../lib/projection";
import type { Point } from "../lib/types";
test("four corners map to exact UV and farther tiles are foreshortened", () => {
  const q: Point[] = [
    [0.3, 0.5],
    [0.7, 0.5],
    [1, 1],
    [0, 1],
  ];
  const m = homography(q);
  q.forEach((p, i) =>
    assert.ok(
      project(m, p).every(
        (v, j) =>
          Math.abs(
            v -
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ][i][j],
          ) < 1e-6,
      ),
    ),
  );
  assert.ok(project(m, [0.5, 0.75])[1] > 0.6);
});
test("rejects degenerate planes", () =>
  assert.throws(() =>
    homography([
      [0, 0],
      [0, 0],
      [1, 1],
      [0, 1],
    ]),
  ));
