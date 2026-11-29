// Procedural watercolour painter for <canvas>.
//
// Technique (after Tyler Hobbs' "How to hack a painting"): start from a rough
// polygon, recursively push every edge's midpoint outwards by a random amount
// to get a ragged blot, then paint dozens of slightly different, very
// transparent variations of that blot on top of each other. Each layer has
// random holes punched out of it, which gives the uneven, granulated pigment
// you see in real washes, and a faint stroke along its edge that darkens the
// rim the way a drying wash does.

export type Wash = {
  /** Centre, as a fraction of canvas width / height. */
  x: number;
  y: number;
  /** Radius, as a fraction of sqrt(width * height). */
  r: number;
  color: string;
  seed: number;
  /** Horizontal stretch. 1 = round. */
  stretch?: number;
  /** How ragged the outline is. ~0.3–0.6. */
  rough?: number;
  layers?: number;
  /** Opacity of each layer. Many layers add up. */
  alpha?: number;
};

type Point = { x: number; y: number; v: number };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

function deform(
  points: Point[],
  depth: number,
  rand: () => number,
): Point[] {
  let current = points;
  for (let d = 0; d < depth; d++) {
    const next: Point[] = [];
    for (let i = 0; i < current.length; i++) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const v = (a.v + b.v) / 2;
      const angle = rand() * Math.PI * 2;
      const push = gaussian(rand) * length * v;
      next.push(a, {
        x: (a.x + b.x) / 2 + Math.cos(angle) * push,
        y: (a.y + b.y) / 2 + Math.sin(angle) * push,
        // Each new vertex gets its own roughness so some edges stay smooth
        // and others feather out, as in a real wash.
        v: Math.max(0.05, v * (0.75 + gaussian(rand) * 0.25)),
      });
    }
    current = next;
  }
  return current;
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

export function paintWatercolor(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  washes: Wash[],
) {
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Size relative to the area, but never wider than the canvas: on a tall,
  // narrow phone section the washes would otherwise swallow the layout.
  const scale = Math.min(
    Math.sqrt(canvas.width * canvas.height),
    canvas.width * 0.95,
  );
  const layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  const lctx = layer.getContext('2d');
  if (!lctx) return;

  for (const wash of washes) {
    const rand = mulberry32(wash.seed);
    const cx = wash.x * canvas.width;
    const cy = wash.y * canvas.height;
    const radius = wash.r * scale;
    const stretch = wash.stretch ?? 1;
    const rough = wash.rough ?? 0.42;
    const layers = wash.layers ?? 34;
    const alpha = wash.alpha ?? 0.02;

    const sides = 10;
    const start: Point[] = Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      const rr = radius * (0.85 + rand() * 0.3);
      return {
        x: cx + Math.cos(angle) * rr * stretch,
        y: cy + Math.sin(angle) * rr,
        v: rough * (0.7 + rand() * 0.6),
      };
    });
    const base = deform(start, 4, rand);

    for (let i = 0; i < layers; i++) {
      // Every few layers re-roughen the base a little so the stack drifts.
      const shape = deform(base, i % 3 === 0 ? 3 : 2, rand);
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, layer.width, layer.height);
      lctx.fillStyle = wash.color;
      lctx.globalAlpha = 1;
      trace(lctx, shape);
      lctx.fill();

      // Granulation: punch soft holes into this layer.
      lctx.globalCompositeOperation = 'destination-out';
      const holes = 40;
      for (let h = 0; h < holes; h++) {
        const hx = cx + gaussian(rand) * radius * stretch * 0.9;
        const hy = cy + gaussian(rand) * radius * 0.9;
        const hr = radius * (0.03 + rand() * 0.1);
        lctx.globalAlpha = 0.15 + rand() * 0.45;
        lctx.beginPath();
        lctx.arc(hx, hy, hr, 0, Math.PI * 2);
        lctx.fill();
      }

      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = alpha;
      ctx.drawImage(layer, 0, 0);

      // Pigment collects along the drying edge.
      ctx.globalAlpha = alpha * 0.35;
      ctx.strokeStyle = wash.color;
      ctx.lineWidth = Math.max(1, scale / 900);
      trace(ctx, shape);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/* ------------------------------------------------------------------ *
 * Painted landscape: rolling ridges, a winding path and a few birds,
 * all laid down with the same layered-wash technique as above.
 * ------------------------------------------------------------------ */

export type Ridge = {
  /** Average height of the ridge line, as a fraction of canvas height. */
  base: number;
  /** How tall the hills rise above the base, as a fraction of height. */
  amplitude: number;
  color: string;
  seed: number;
  alpha?: number;
  layers?: number;
  /** Number of hills across the width. */
  hills?: number;
};

export type Landscape = {
  ridges: Ridge[];
  /** Optional winding path through the nearest ridge. */
  path?: { color: string; seed: number; from: number; to: number };
  sun?: { x: number; y: number; r: number; color: string };
  birds?: { color: string; seed: number; count: number };
};

function ridgeShape(
  ridge: Ridge,
  width: number,
  height: number,
  rand: () => number,
): Point[] {
  const hills = ridge.hills ?? 3;
  const phases = [rand(), rand(), rand()].map((p) => p * Math.PI * 2);
  const steps = 14;
  const top: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const wave =
      Math.sin(t * Math.PI * hills + phases[0]) * 0.6 +
      Math.sin(t * Math.PI * hills * 2.3 + phases[1]) * 0.28 +
      Math.sin(t * Math.PI * hills * 5.1 + phases[2]) * 0.12;
    top.push({
      x: -0.06 * width + t * width * 1.12,
      y: (ridge.base - wave * ridge.amplitude) * height,
      v: 0.22,
    });
  }
  // Close well below the canvas so only the ridge line ever shows an edge.
  return [
    ...top,
    { x: width * 1.08, y: height * 1.3, v: 0 },
    { x: -width * 0.08, y: height * 1.3, v: 0 },
  ];
}

function layeredWash(
  ctx: CanvasRenderingContext2D,
  layer: HTMLCanvasElement,
  lctx: CanvasRenderingContext2D,
  base: Point[],
  opts: {
    color: string;
    alpha: number;
    layers: number;
    rand: () => number;
    grainArea: { x: number; y: number; w: number; h: number };
    grainSize: number;
    mode?: GlobalCompositeOperation;
    edge?: boolean;
  },
) {
  const { rand } = opts;
  for (let i = 0; i < opts.layers; i++) {
    const shape = deform(base, 2, rand);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.globalAlpha = 1;
    lctx.fillStyle = opts.color;
    trace(lctx, shape);
    lctx.fill();
    lctx.globalCompositeOperation = 'destination-out';
    for (let h = 0; h < 36; h++) {
      lctx.globalAlpha = 0.15 + rand() * 0.45;
      lctx.beginPath();
      lctx.arc(
        opts.grainArea.x + rand() * opts.grainArea.w,
        opts.grainArea.y + rand() * opts.grainArea.h,
        opts.grainSize * (0.3 + rand()),
        0,
        Math.PI * 2,
      );
      lctx.fill();
    }
    ctx.globalCompositeOperation = opts.mode ?? 'multiply';
    ctx.globalAlpha = opts.alpha;
    ctx.drawImage(layer, 0, 0);
    if (opts.edge !== false) {
      ctx.globalAlpha = opts.alpha * 0.5;
      ctx.strokeStyle = opts.color;
      ctx.lineWidth = 1;
      trace(ctx, shape);
      ctx.stroke();
    }
  }
}

export function paintLandscape(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  scene: Landscape,
) {
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const lctx = layer.getContext('2d');
  if (!lctx) return;
  const grainSize = Math.max(6, Math.min(w, h * 2) * 0.03);

  if (scene.sun) {
    const rand = mulberry32(7);
    const r = scene.sun.r * Math.min(w, h * 1.6);
    const start: Point[] = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return {
        x: scene.sun!.x * w + Math.cos(a) * r,
        y: scene.sun!.y * h + Math.sin(a) * r,
        v: 0.18,
      };
    });
    layeredWash(ctx, layer, lctx, deform(start, 3, rand), {
      color: scene.sun.color,
      alpha: 0.03,
      layers: 20,
      rand,
      grainArea: { x: scene.sun.x * w - r, y: scene.sun.y * h - r, w: r * 2, h: r * 2 },
      grainSize: r * 0.12,
    });
  }

  if (scene.birds) {
    const rand = mulberry32(scene.birds.seed);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = scene.birds.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, w / 900);
    for (let i = 0; i < scene.birds.count; i++) {
      const bx = w * (0.38 + rand() * 0.22);
      const by = h * (0.08 + rand() * 0.2);
      const s = Math.max(3, w / 220) * (0.6 + rand() * 0.6);
      ctx.beginPath();
      ctx.moveTo(bx - s, by - s * 0.5);
      ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.55, bx, by);
      ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.55, bx + s, by - s * 0.5);
      ctx.stroke();
    }
  }

  scene.ridges.forEach((ridge, index) => {
    const rand = mulberry32(ridge.seed);
    const base = deform(ridgeShape(ridge, w, h, rand), 4, rand);
    const top = (ridge.base - ridge.amplitude) * h;
    layeredWash(ctx, layer, lctx, base, {
      color: ridge.color,
      alpha: ridge.alpha ?? 0.05,
      layers: ridge.layers ?? 22,
      rand,
      grainArea: { x: 0, y: top, w, h: h - top },
      grainSize,
    });

    // The path is painted after the ridge it runs through, lifting the
    // pigment back towards the paper colour.
    if (scene.path && index === scene.ridges.length - 1) {
      const prand = mulberry32(scene.path.seed);
      const yTop = (ridge.base - ridge.amplitude * 0.2) * h;
      const left: Point[] = [];
      const right: Point[] = [];
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x =
          w * (scene.path.from + (scene.path.to - scene.path.from) * t) +
          Math.sin(t * Math.PI * 1.6) * w * 0.07 * (1 - t);
        const y = h * 1.02 - (h * 1.02 - yTop) * Math.pow(t, 0.8);
        const half = w * 0.085 * Math.pow(1 - t, 1.6) + w * 0.002;
        left.push({ x: x - half, y, v: 0.1 });
        right.unshift({ x: x + half, y, v: 0.1 });
      }
      layeredWash(ctx, layer, lctx, deform([...left, ...right], 2, prand), {
        color: scene.path.color,
        alpha: 0.09,
        layers: 14,
        rand: prand,
        grainArea: { x: 0, y: yTop, w, h: h - yTop },
        grainSize: grainSize * 0.6,
        mode: 'source-over',
        edge: false,
      });
    }
  });

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
