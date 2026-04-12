import { createNoise, fbm, generateField } from './perlin.js';
import { grayscale, terrain, heatmap, neon, applyPalette } from './color.js';
import { MESSAGES } from './i18n.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CANVAS_W = 800;
const CANVAS_H = 600;

const PALETTE_FNS = { grayscale, terrain, heatmap, neon };

/**
 * Preset configurations.
 * Each preset sets { scale, octaves, persistence, lacunarity, palette, warpX, warpY }
 * warpX/warpY are domain warp offsets for marble/wood/fire effects.
 */
const PRESETS = {
  terrain: {
    scale: 3,
    octaves: 6,
    persistence: 0.5,
    lacunarity: 2.0,
    palette: 'terrain',
    warpX: 0,
    warpY: 0,
  },
  cloud: {
    scale: 2,
    octaves: 5,
    persistence: 0.55,
    lacunarity: 2.0,
    palette: 'grayscale',
    warpX: 0,
    warpY: 0,
  },
  marble: {
    scale: 2.5,
    octaves: 4,
    persistence: 0.5,
    lacunarity: 2.2,
    palette: 'grayscale',
    warpX: 3.5,
    warpY: 3.5,
  },
  wood: {
    scale: 1.8,
    octaves: 3,
    persistence: 0.45,
    lacunarity: 2.5,
    palette: 'heatmap',
    warpX: 6.0,
    warpY: 0,
  },
  fire: {
    scale: 2.5,
    octaves: 5,
    persistence: 0.6,
    lacunarity: 2.0,
    palette: 'heatmap',
    warpX: 0,
    warpY: 4.0,
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
  lang: 'ja',
  scale: 3,
  octaves: 5,
  persistence: 0.5,
  lacunarity: 2.0,
  seed: 42,
  palette: 'terrain',
  animate: false,
  animOffset: 0,
  warpX: 0,
  warpY: 0,
  rafId: null,
  dirty: true,
};

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

let canvas, ctx, offscreen, offCtx;

function initCanvas() {
  canvas = document.getElementById('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  ctx = canvas.getContext('2d');

  offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_W;
  offscreen.height = CANVAS_H;
  offCtx = offscreen.getContext('2d');
}

function renderFrame() {
  const noiseFn = createNoise(state.seed);
  const scaleFactor = state.scale / Math.min(CANVAS_W, CANVAS_H);
  const offset = state.animOffset;

  const field = generateField(
    (x, y) => {
      // Domain warp: use separate noise to offset x/y for warped patterns.
      const wx = state.warpX > 0
        ? state.warpX * noiseFn(x + 1.7 + offset * 0.3, y + 9.2)
        : 0;
      const wy = state.warpY > 0
        ? state.warpY * noiseFn(x + 8.3, y + 2.8 + offset * 0.3)
        : 0;
      return fbm(
        noiseFn,
        x + wx + offset,
        y + wy,
        state.octaves,
        state.persistence,
        state.lacunarity,
      );
    },
    CANVAS_W,
    CANVAS_H,
    scaleFactor,
  );

  const paletteFn = PALETTE_FNS[state.palette] || grayscale;
  const pixels = applyPalette(field, CANVAS_W, CANVAS_H, paletteFn);

  const imageData = new ImageData(pixels, CANVAS_W, CANVAS_H);
  offCtx.putImageData(imageData, 0, 0);
  ctx.drawImage(offscreen, 0, 0);
}

// ---------------------------------------------------------------------------
// Animation loop
// ---------------------------------------------------------------------------

function tick() {
  if (state.animate) {
    state.animOffset += 0.002;
    renderFrame();
    state.rafId = requestAnimationFrame(tick);
  }
}

function startAnimation() {
  if (state.rafId) cancelAnimationFrame(state.rafId);
  state.rafId = requestAnimationFrame(tick);
}

function stopAnimation() {
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
}

// ---------------------------------------------------------------------------
// DOM helpers
// ---------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);

function applyMessages() {
  const m = MESSAGES[state.lang];
  document.title = m.title;
  document.documentElement.lang = state.lang;
  $('title').textContent = m.title;
  $('subtitle').textContent = m.subtitle;
  $('footer').textContent = m.footer;

  $('scale-label').textContent = m.scaleLabel;
  $('octaves-label').textContent = m.octavesLabel;
  $('persistence-label').textContent = m.persistenceLabel;
  $('lacunarity-label').textContent = m.lacunarityLabel;
  $('seed-label').textContent = m.seedLabel;
  $('palette-label').textContent = m.paletteLabel;
  $('animate-label').textContent = m.animateLabel;
  $('export-btn').textContent = m.exportLabel;
  $('presets-label').textContent = m.presetsLabel;
  $('lang-label').textContent = m.langLabel;
  $('theme-label').textContent = m.themeLabel;

  // Update animate button text.
  $('animate-btn').textContent = state.animate ? m.animateOff : m.animateOn;

  // Rebuild palette selector options.
  const palSel = $('palette-select');
  palSel.innerHTML = '';
  for (const [id, label] of Object.entries(m.palettes)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = label;
    if (id === state.palette) opt.selected = true;
    palSel.appendChild(opt);
  }

  // Rebuild preset buttons.
  const presetsRow = $('presets-row');
  presetsRow.innerHTML = '';
  for (const [id, label] of Object.entries(m.presets)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.preset = id;
    btn.textContent = label;
    presetsRow.appendChild(btn);
  }

  // Re-bind preset events since we just rebuilt the buttons.
  bindPresetEvents();
}

function updateSliderValues() {
  $('scale-val').textContent = state.scale.toFixed(1);
  $('octaves-val').textContent = String(state.octaves);
  $('persistence-val').textContent = state.persistence.toFixed(2);
  $('lacunarity-val').textContent = state.lacunarity.toFixed(2);
}

function syncInputsToState() {
  $('scale-input').value = state.scale;
  $('octaves-input').value = state.octaves;
  $('persistence-input').value = state.persistence;
  $('lacunarity-input').value = state.lacunarity;
  $('seed-input').value = state.seed;
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

function bindPresetEvents() {
  const presetsRow = $('presets-row');
  presetsRow.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    const preset = PRESETS[btn.dataset.preset];
    if (!preset) return;
    Object.assign(state, preset);
    syncInputsToState();
    updateSliderValues();
    // Re-select palette option.
    const palSel = $('palette-select');
    for (const opt of palSel.options) {
      opt.selected = opt.value === state.palette;
    }
    if (!state.animate) renderFrame();
  });
}

function wireEvents() {
  $('scale-input').addEventListener('input', (e) => {
    state.scale = Number(e.target.value);
    $('scale-val').textContent = state.scale.toFixed(1);
    if (!state.animate) renderFrame();
  });

  $('octaves-input').addEventListener('input', (e) => {
    state.octaves = Number(e.target.value);
    $('octaves-val').textContent = String(state.octaves);
    if (!state.animate) renderFrame();
  });

  $('persistence-input').addEventListener('input', (e) => {
    state.persistence = Number(e.target.value);
    $('persistence-val').textContent = state.persistence.toFixed(2);
    if (!state.animate) renderFrame();
  });

  $('lacunarity-input').addEventListener('input', (e) => {
    state.lacunarity = Number(e.target.value);
    $('lacunarity-val').textContent = state.lacunarity.toFixed(2);
    if (!state.animate) renderFrame();
  });

  $('seed-input').addEventListener('change', (e) => {
    state.seed = Math.max(0, Math.min(99999, Number(e.target.value)));
    e.target.value = state.seed;
    if (!state.animate) renderFrame();
  });

  $('palette-select').addEventListener('change', (e) => {
    state.palette = e.target.value;
    if (!state.animate) renderFrame();
  });

  $('animate-btn').addEventListener('click', () => {
    state.animate = !state.animate;
    const m = MESSAGES[state.lang];
    $('animate-btn').textContent = state.animate ? m.animateOff : m.animateOn;
    if (state.animate) {
      startAnimation();
    } else {
      stopAnimation();
      renderFrame();
    }
  });

  $('export-btn').addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = `perlin-noise-${state.seed}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  });

  $('lang-select').addEventListener('change', (e) => {
    state.lang = e.target.value;
    applyMessages();
  });

  $('theme-toggle').addEventListener('click', () => {
    document.body.classList.toggle('light');
    const isLight = document.body.classList.contains('light');
    $('theme-toggle').textContent = isLight ? '🌙' : '☀️';
  });
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

initCanvas();

// Build initial lang selector.
const langSel = $('lang-select');
for (const lang of ['ja', 'en']) {
  const opt = document.createElement('option');
  opt.value = lang;
  opt.textContent = lang.toUpperCase();
  if (lang === state.lang) opt.selected = true;
  langSel.appendChild(opt);
}

applyMessages();
syncInputsToState();
updateSliderValues();
wireEvents();
renderFrame();
