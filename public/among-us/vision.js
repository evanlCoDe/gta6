"use strict";

(() => {
  const cache = new WeakMap();
  const angleStep = Math.PI / 90;
  const angleOffset = 0.0001;

  function buildSegments(grid, tileSize) {
    const horizontal = new Map();
    const vertical = new Map();
    const add = (collection, line, start, end) => {
      const intervals = collection.get(line) ?? [];
      intervals.push([start, end]);
      collection.set(line, intervals);
    };

    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        if (!grid[y][x]) continue;
        if (!grid[y - 1]?.[x]) add(horizontal, y * tileSize, x * tileSize, (x + 1) * tileSize);
        if (!grid[y + 1]?.[x]) add(horizontal, (y + 1) * tileSize, x * tileSize, (x + 1) * tileSize);
        if (!grid[y][x - 1]) add(vertical, x * tileSize, y * tileSize, (y + 1) * tileSize);
        if (!grid[y][x + 1]) add(vertical, (x + 1) * tileSize, y * tileSize, (y + 1) * tileSize);
      }
    }

    const segments = [];
    for (const [line, intervals] of horizontal) {
      intervals.sort((a, b) => a[0] - b[0]);
      let [start, end] = intervals[0];
      for (const interval of intervals.slice(1)) {
        if (interval[0] <= end) {
          end = Math.max(end, interval[1]);
          continue;
        }
        segments.push({ x1: start, y1: line, x2: end, y2: line });
        [start, end] = interval;
      }
      segments.push({ x1: start, y1: line, x2: end, y2: line });
    }
    for (const [line, intervals] of vertical) {
      intervals.sort((a, b) => a[0] - b[0]);
      let [start, end] = intervals[0];
      for (const interval of intervals.slice(1)) {
        if (interval[0] <= end) {
          end = Math.max(end, interval[1]);
          continue;
        }
        segments.push({ x1: line, y1: start, x2: line, y2: end });
        [start, end] = interval;
      }
      segments.push({ x1: line, y1: start, x2: line, y2: end });
    }
    return segments;
  }

  function create(grid, tileSize, radius) {
    const segments = buildSegments(grid, tileSize);

    function polygon(x, y) {
      const radiusSquared = radius * radius;
      const nearby = segments.filter((segment) => {
        const dx = Math.max(segment.x1 - x, 0, x - segment.x2);
        const dy = Math.max(segment.y1 - y, 0, y - segment.y2);
        return dx * dx + dy * dy <= radiusSquared;
      });
      const angles = [];
      for (let angle = 0; angle < Math.PI * 2; angle += angleStep) angles.push(angle);
      for (const segment of nearby) {
        for (const [px, py] of [[segment.x1, segment.y1], [segment.x2, segment.y2]]) {
          const angle = Math.atan2(py - y, px - x);
          for (const offset of [-angleOffset, 0, angleOffset]) {
            angles.push((angle + offset + Math.PI * 2) % (Math.PI * 2));
          }
        }
      }

      const points = [];
      for (const angle of angles) {
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        let distance = radius;
        for (const segment of nearby) {
          const sx = segment.x2 - segment.x1;
          const sy = segment.y2 - segment.y1;
          const denominator = dx * sy - dy * sx;
          if (Math.abs(denominator) < 1e-8) continue;
          const qx = segment.x1 - x;
          const qy = segment.y1 - y;
          const rayDistance = (qx * sy - qy * sx) / denominator;
          const segmentPosition = (qx * dy - qy * dx) / denominator;
          if (
            rayDistance >= 0 &&
            rayDistance < distance &&
            segmentPosition >= 0 &&
            segmentPosition <= 1
          ) {
            distance = rayDistance;
          }
        }
        points.push({ angle, x: x + dx * distance, y: y + dy * distance });
      }
      points.sort((a, b) => a.angle - b.angle);
      return points;
    }

    function contains(points, x, y) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i];
        const b = points[j];
        const cross = (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x);
        if (
          Math.abs(cross) < 1e-6 &&
          x >= Math.min(a.x, b.x) &&
          x <= Math.max(a.x, b.x) &&
          y >= Math.min(a.y, b.y) &&
          y <= Math.max(a.y, b.y)
        ) {
          return true;
        }
        if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
          inside = !inside;
        }
      }
      return inside;
    }

    return { polygon, contains };
  }

  window.createAmongVision = (grid, tileSize, radius) => {
    const cached = cache.get(grid);
    if (cached?.tileSize === tileSize && cached.radius === radius) return cached.vision;
    const vision = create(grid, tileSize, radius);
    cache.set(grid, { tileSize, radius, vision });
    return vision;
  };
})();
