import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const source = await readFile(new URL("../public/among-us/vision.js", import.meta.url), "utf8");
const context = { window: {} };
runInNewContext(source, context);

function createVision(grid, radius) {
  return context.window.createAmongVision(grid, 10, radius);
}

test("visibility is limited to the configured circular radius", () => {
  const grid = Array.from({ length: 12 }, () => Array(12).fill(true));
  const vision = createVision(grid, 20);
  const polygon = vision.polygon(60, 60);

  assert.equal(vision.contains(polygon, 75, 60), true);
  assert.equal(vision.contains(polygon, 60, 75), true);
  assert.equal(vision.contains(polygon, 45, 60), true);
  assert.equal(vision.contains(polygon, 60, 45), true);
  assert.equal(vision.contains(polygon, 83, 60), false);
});

test("wall edges occlude players while an open doorway preserves line of sight", () => {
  const grid = Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 12 }, (_, x) => x < 4 || x > 5 || (y >= 5 && y <= 6)),
  );
  const vision = createVision(grid, 100);
  const polygon = vision.polygon(35, 60);

  assert.equal(vision.contains(polygon, 85, 40), false);
  assert.equal(vision.contains(polygon, 85, 60), true);
});
