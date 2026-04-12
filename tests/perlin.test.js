import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createNoise, fbm, fade, lerp, generateField } from '../src/perlin.js';
import {
  grayscale,
  terrain,
  heatmap,
  neon,
  normalize,
  applyPalette,
  sampleGradient,
  TERRAIN_STOPS,
} from '../src/color.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Assert value is in the closed interval [lo, hi]. */
function assertInRange(value, lo, hi, msg = '') {
  assert.ok(
    value >= lo && value <= hi,
    `${msg || 'value'} ${value} not in [${lo}, ${hi}]`,
  );
}

function validRgb({ r, g, b }) {
  assertInRange(r, 0, 255, 'r');
  assertInRange(g, 0, 255, 'g');
  assertInRange(b, 0, 255, 'b');
  assert.equal(Math.floor(r), r, 'r should be integer');
  assert.equal(Math.floor(g), g, 'g should be integer');
  assert.equal(Math.floor(b), b, 'b should be integer');
}

// ---------------------------------------------------------------------------
// fade
// ---------------------------------------------------------------------------

test('fade(0) === 0', () => {
  assert.equal(fade(0), 0);
});

test('fade(1) === 1', () => {
  assert.equal(fade(1), 1);
});

test('fade(0.5) === 0.5', () => {
  assert.equal(fade(0.5), 0.5);
});

test('fade is monotonically increasing on [0,1]', () => {
  let prev = 0;
  for (let i = 1; i <= 100; i++) {
    const t = i / 100;
    const f = fade(t);
    assert.ok(f >= prev, `fade not monotone at t=${t}`);
    prev = f;
  }
});

// ---------------------------------------------------------------------------
// lerp
// ---------------------------------------------------------------------------

test('lerp(a, b, 0) === a', () => {
  assert.equal(lerp(3, 7, 0), 3);
});

test('lerp(a, b, 1) === b', () => {
  assert.equal(lerp(3, 7, 1), 7);
});

test('lerp(a, b, 0.5) === midpoint', () => {
  assert.equal(lerp(0, 10, 0.5), 5);
});

// ---------------------------------------------------------------------------
// Perlin noise output range
// ---------------------------------------------------------------------------

test('noise values stay within [-1, 1] on a 50x50 sample', () => {
  const noise = createNoise(12345);
  for (let y = 0; y < 50; y++) {
    for (let x = 0; x < 50; x++) {
      const v = noise(x * 0.1, y * 0.1);
      assertInRange(v, -1, 1, `noise(${x * 0.1}, ${y * 0.1})`);
    }
  }
});

// ---------------------------------------------------------------------------
// Determinism
// ---------------------------------------------------------------------------

test('same seed produces identical output', () => {
  const a = createNoise(777);
  const b = createNoise(777);
  for (let i = 0; i < 20; i++) {
    assert.equal(a(i * 0.3, i * 0.17), b(i * 0.3, i * 0.17));
  }
});

test('different seeds produce different output', () => {
  const a = createNoise(1);
  const b = createNoise(2);
  let different = false;
  for (let i = 0; i < 20; i++) {
    if (a(i * 0.3, i * 0.17) !== b(i * 0.3, i * 0.17)) {
      different = true;
      break;
    }
  }
  assert.ok(different, 'Different seeds should produce different output');
});

// ---------------------------------------------------------------------------
// Smoothness
// ---------------------------------------------------------------------------

test('small input change causes small output change (smoothness)', () => {
  const noise = createNoise(42);
  const epsilon = 0.001;
  const maxDelta = 0.05; // empirical; well within smoothstep guarantees
  for (let i = 0; i < 100; i++) {
    const x = i * 0.2;
    const y = i * 0.15;
    const v1 = noise(x, y);
    const v2 = noise(x + epsilon, y + epsilon);
    assertInRange(Math.abs(v2 - v1), 0, maxDelta, `|Δnoise| at (${x}, ${y})`);
  }
});

// ---------------------------------------------------------------------------
// Integer inputs (Perlin lattice property)
// ---------------------------------------------------------------------------

test('integer lattice points produce values near 0', () => {
  const noise = createNoise(0);
  // At exact integer lattice points the grad dot product is 0,
  // so the output should be 0.
  for (let x = 0; x < 5; x++) {
    for (let y = 0; y < 5; y++) {
      const v = noise(x, y);
      assertInRange(Math.abs(v), 0, 1e-10, `|noise(${x}, ${y})|`);
    }
  }
});

// ---------------------------------------------------------------------------
// generateField
// ---------------------------------------------------------------------------

test('generateField returns Float32Array of correct size', () => {
  const noise = createNoise(0);
  const field = generateField(noise, 10, 8, 0.05);
  assert.ok(field instanceof Float32Array);
  assert.equal(field.length, 80);
});

test('generateField values are in [-1, 1]', () => {
  const noise = createNoise(99);
  const field = generateField(noise, 20, 20, 0.05);
  for (const v of field) {
    assertInRange(v, -1, 1, 'field value');
  }
});

// ---------------------------------------------------------------------------
// fbm
// ---------------------------------------------------------------------------

test('fbm output is in approximately [-1, 1]', () => {
  const noise = createNoise(7);
  for (let i = 0; i < 50; i++) {
    const v = fbm(noise, i * 0.1, i * 0.07, 5, 0.5, 2.0);
    // fbm normalises by maxAmplitude so it stays in [-1,1]
    assertInRange(v, -1, 1, `fbm value at i=${i}`);
  }
});

test('fbm with octaves=1 equals single noise value', () => {
  const noise = createNoise(5);
  const x = 1.23;
  const y = 4.56;
  const single = noise(x, y);
  const result = fbm(noise, x, y, 1, 0.5, 2.0);
  assert.ok(
    Math.abs(result - single) < 1e-9,
    `fbm(octaves=1) should equal noise(x,y). Got ${result}, expected ${single}`,
  );
});

// ---------------------------------------------------------------------------
// normalize
// ---------------------------------------------------------------------------

test('normalize maps -1 to 0', () => {
  assert.equal(normalize(-1), 0);
});

test('normalize maps 1 to 1', () => {
  assert.equal(normalize(1), 1);
});

test('normalize maps 0 to 0.5', () => {
  assert.equal(normalize(0), 0.5);
});

test('normalize clamps below min', () => {
  assert.equal(normalize(-2, -1, 1), 0);
});

test('normalize clamps above max', () => {
  assert.equal(normalize(2, -1, 1), 1);
});

test('normalize handles equal min/max', () => {
  assert.equal(normalize(5, 5, 5), 0);
});

// ---------------------------------------------------------------------------
// Colour palettes
// ---------------------------------------------------------------------------

test('grayscale returns valid RGB for v in [-1, 1]', () => {
  for (const v of [-1, -0.5, 0, 0.5, 1]) {
    validRgb(grayscale(v));
  }
});

test('grayscale(-1) is black', () => {
  const c = grayscale(-1);
  assert.equal(c.r, 0);
  assert.equal(c.g, 0);
  assert.equal(c.b, 0);
});

test('grayscale(1) is white', () => {
  const c = grayscale(1);
  assert.equal(c.r, 255);
  assert.equal(c.g, 255);
  assert.equal(c.b, 255);
});

test('terrain returns valid RGB for v in [-1, 1]', () => {
  for (const v of [-1, -0.5, 0, 0.3, 0.5, 0.8, 1]) {
    validRgb(terrain(v));
  }
});

test('heatmap returns valid RGB for v in [-1, 1]', () => {
  for (const v of [-1, -0.5, 0, 0.5, 1]) {
    validRgb(heatmap(v));
  }
});

test('neon returns valid RGB for v in [-1, 1]', () => {
  for (const v of [-1, -0.5, 0, 0.5, 1]) {
    validRgb(neon(v));
  }
});

// ---------------------------------------------------------------------------
// sampleGradient
// ---------------------------------------------------------------------------

test('sampleGradient with empty stops returns black', () => {
  const c = sampleGradient([], 0.5);
  assert.deepEqual(c, { r: 0, g: 0, b: 0 });
});

test('sampleGradient returns first stop at t=0', () => {
  const c = sampleGradient(TERRAIN_STOPS, 0);
  assert.equal(c.r, TERRAIN_STOPS[0].r);
});

test('sampleGradient returns last stop at t=1', () => {
  const c = sampleGradient(TERRAIN_STOPS, 1);
  const last = TERRAIN_STOPS[TERRAIN_STOPS.length - 1];
  assert.equal(c.r, last.r);
});

// ---------------------------------------------------------------------------
// applyPalette
// ---------------------------------------------------------------------------

test('applyPalette returns Uint8ClampedArray of correct size', () => {
  const field = new Float32Array([0, 0.5, -0.5, 1]);
  const pixels = applyPalette(field, 2, 2, grayscale);
  assert.ok(pixels instanceof Uint8ClampedArray);
  assert.equal(pixels.length, 16); // 4 pixels × 4 channels
});

test('applyPalette sets alpha=255 for all pixels', () => {
  const field = new Float32Array(9);
  const pixels = applyPalette(field, 3, 3, grayscale);
  for (let i = 3; i < pixels.length; i += 4) {
    assert.equal(pixels[i], 255, `alpha at pixel ${(i - 3) / 4}`);
  }
});
