/**
 * Color palettes and utilities for Perlin noise visualization.
 * All palette functions accept a value in [-1, 1] and return { r, g, b }.
 */

/**
 * Map a value from [-1,1] to [0,1].
 * @param {number} value
 * @param {number} [min=-1]
 * @param {number} [max=1]
 * @returns {number}
 */
export function normalize(value, min = -1, max = 1) {
  if (max === min) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/**
 * Grayscale palette.
 * @param {number} v  value in [-1, 1]
 * @returns {{ r: number, g: number, b: number }}
 */
export function grayscale(v) {
  const c = Math.round(normalize(v) * 255);
  return { r: c, g: c, b: c };
}

/**
 * Linear interpolation between two colours.
 * @param {{ r,g,b }} a
 * @param {{ r,g,b }} b
 * @param {number} t  [0,1]
 * @returns {{ r,g,b }}
 */
function lerpColor(a, b, t) {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

/**
 * Sample a gradient defined by colour stops at normalised positions.
 * @param {{ pos: number, r: number, g: number, b: number }[]} stops  sorted by pos
 * @param {number} t  [0,1]
 * @returns {{ r,g,b }}
 */
export function sampleGradient(stops, t) {
  if (stops.length === 0) return { r: 0, g: 0, b: 0 };
  if (t <= stops[0].pos) return { r: stops[0].r, g: stops[0].g, b: stops[0].b };
  if (t >= stops[stops.length - 1].pos) {
    const s = stops[stops.length - 1];
    return { r: s.r, g: s.g, b: s.b };
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const s0 = stops[i];
    const s1 = stops[i + 1];
    if (t >= s0.pos && t <= s1.pos) {
      const f = (t - s0.pos) / (s1.pos - s0.pos);
      return lerpColor(s0, s1, f);
    }
  }
  const s = stops[stops.length - 1];
  return { r: s.r, g: s.g, b: s.b };
}

/** Terrain colour stops (water → sand → grass → forest → rock → snow). */
export const TERRAIN_STOPS = [
  { pos: 0.00, r: 10,  g: 50,  b: 130 },  // deep water
  { pos: 0.40, r: 25,  g: 105, b: 210 },  // shallow water
  { pos: 0.48, r: 230, g: 210, b: 130 },  // sand
  { pos: 0.52, r: 100, g: 180, b: 60  },  // grass
  { pos: 0.62, r: 50,  g: 120, b: 30  },  // forest
  { pos: 0.75, r: 100, g: 90,  b: 75  },  // rock
  { pos: 0.88, r: 160, g: 155, b: 150 },  // mountain rock
  { pos: 1.00, r: 245, g: 245, b: 255 },  // snow
];

/**
 * Terrain palette.
 * @param {number} v  value in [-1, 1]
 * @returns {{ r,g,b }}
 */
export function terrain(v) {
  return sampleGradient(TERRAIN_STOPS, normalize(v));
}

/** Heatmap stops (cool → warm: blue → cyan → green → yellow → red). */
export const HEATMAP_STOPS = [
  { pos: 0.00, r: 0,   g: 0,   b: 180 },
  { pos: 0.25, r: 0,   g: 180, b: 220 },
  { pos: 0.50, r: 0,   g: 210, b: 80  },
  { pos: 0.75, r: 240, g: 220, b: 0   },
  { pos: 1.00, r: 220, g: 30,  b: 0   },
];

/**
 * Heatmap palette.
 * @param {number} v  value in [-1, 1]
 * @returns {{ r,g,b }}
 */
export function heatmap(v) {
  return sampleGradient(HEATMAP_STOPS, normalize(v));
}

/** Neon / synthwave custom palette — dark background, bright neon highlights. */
export const NEON_STOPS = [
  { pos: 0.00, r: 5,   g: 0,   b: 30  },
  { pos: 0.30, r: 80,  g: 0,   b: 120 },
  { pos: 0.55, r: 0,   g: 200, b: 200 },
  { pos: 0.75, r: 200, g: 0,   b: 200 },
  { pos: 1.00, r: 255, g: 240, b: 255 },
];

/**
 * Neon/custom gradient palette.
 * @param {number} v  value in [-1, 1]
 * @returns {{ r,g,b }}
 */
export function neon(v) {
  return sampleGradient(NEON_STOPS, normalize(v));
}

/**
 * Apply a palette function to a Float32Array field, returning RGBA pixel data.
 * @param {Float32Array} field
 * @param {number} width
 * @param {number} height
 * @param {(v: number) => { r:number, g:number, b:number }} paletteFn
 * @returns {Uint8ClampedArray}  RGBA bytes (4 per pixel)
 */
export function applyPalette(field, width, height, paletteFn) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const { r, g, b } = paletteFn(field[i]);
    const off = i * 4;
    pixels[off]     = r;
    pixels[off + 1] = g;
    pixels[off + 2] = b;
    pixels[off + 3] = 255;
  }
  return pixels;
}
