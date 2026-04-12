/**
 * Classic Perlin Noise (Ken Perlin's improved algorithm, 2002).
 * 2D implementation with deterministic seeding via mulberry32 PRNG.
 */

/**
 * Fade function: 6t^5 - 15t^4 + 10t^3
 * Perlin's improved smoothstep for zero second derivative at integer grid points.
 * @param {number} t
 * @returns {number}
 */
export function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Linear interpolation.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + t * (b - a);
}

/**
 * Mulberry32 PRNG — fast, seedable, high quality for 32-bit state.
 * @param {number} seed  32-bit unsigned integer
 * @returns {() => number}  returns floats in [0, 1)
 */
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s += 0x6d2b79f5;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    z = (z ^ (z >>> 14)) >>> 0;
    return z / 0x100000000;
  };
}

/**
 * Build a permutation table of length 512 (doubled for wrap-around).
 * @param {number} seed
 * @returns {Uint8Array}
 */
function buildPermTable(seed) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  // Fisher-Yates shuffle.
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  return perm;
}

/**
 * 2D gradient from hash value — 8 equally-spaced unit vectors.
 * Returns dot product of gradient with (dx, dy).
 * @param {number} hash
 * @param {number} dx
 * @param {number} dy
 * @returns {number}
 */
function grad2(hash, dx, dy) {
  // 8 gradient directions.
  const h = hash & 7;
  const gx = h < 4 ? 1 : -1;
  const gy = h < 2 || h === 6 || h === 7 ? 1 : -1;
  // Two of the 8 cases use axis-aligned gradients.
  if (h === 4 || h === 5) return gx * dx;
  if (h === 6 || h === 7) return gy * dy;
  return gx * dx + gy * dy;
}

/**
 * Create a 2D Perlin noise function.
 * @param {number} [seed=0]
 * @returns {(x: number, y: number) => number}  output in approximately [-1, 1]
 */
export function createNoise(seed = 0) {
  const perm = buildPermTable(seed >>> 0);

  return function noise(x, y) {
    // Grid cell coordinates.
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    // Relative position within cell.
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    // Fade curves.
    const u = fade(fx);
    const v = fade(fy);

    // Hash the four corners.
    const aa = perm[perm[xi] + yi];
    const ab = perm[perm[xi] + yi + 1];
    const ba = perm[perm[xi + 1] + yi];
    const bb = perm[perm[xi + 1] + yi + 1];

    // Dot products at each corner, then interpolate.
    const n00 = grad2(aa, fx, fy);
    const n10 = grad2(ba, fx - 1, fy);
    const n01 = grad2(ab, fx, fy - 1);
    const n11 = grad2(bb, fx - 1, fy - 1);

    const x1 = lerp(n00, n10, u);
    const x2 = lerp(n01, n11, u);
    return lerp(x1, x2, v);
  };
}

/**
 * Fractal Brownian Motion — sum of noise octaves.
 * @param {(x: number, y: number) => number} noiseFn
 * @param {number} x
 * @param {number} y
 * @param {number} [octaves=4]
 * @param {number} [persistence=0.5]
 * @param {number} [lacunarity=2.0]
 * @returns {number}  sum of weighted octaves (not normalised to [-1,1])
 */
export function fbm(noiseFn, x, y, octaves = 4, persistence = 0.5, lacunarity = 2.0) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxAmplitude = 0;

  for (let i = 0; i < octaves; i++) {
    value += noiseFn(x * frequency, y * frequency) * amplitude;
    maxAmplitude += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  // Normalise so the output is approximately in [-1, 1].
  return value / maxAmplitude;
}

/**
 * Generate a flat Float32Array of noise values for a grid.
 * @param {(x: number, y: number) => number} noiseFn
 * @param {number} width
 * @param {number} height
 * @param {number} [scale=0.01]  spatial scale (smaller = zoomed out)
 * @returns {Float32Array}  values in approximately [-1, 1]
 */
export function generateField(noiseFn, width, height, scale = 0.01) {
  const field = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      field[y * width + x] = noiseFn(x * scale, y * scale);
    }
  }
  return field;
}
