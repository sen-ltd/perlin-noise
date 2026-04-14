# Perlin Noise

Perlin noise generator and visualizer — vanilla JS, zero dependencies, no build step.

**Live demo**: https://sen.ltd/portfolio/perlin-noise/

---

## Features

- **Classic Perlin noise** — Ken Perlin's 2002 improved algorithm, 2D
- **fBm (fractal Brownian Motion)** — stacked octaves with persistence + lacunarity
- **4 color palettes** — Grayscale, Terrain, Heatmap, Neon
- **5 presets** — Terrain, Cloud, Marble, Wood (domain warp), Fire
- **Live parameter controls** — Scale, Octaves, Persistence, Lacunarity, Seed
- **Animation** — time-offset scroll
- **Export PNG** — one-click download
- **Japanese / English UI**
- **Dark / Light theme**

## Quick start

```sh
npm run serve
# open http://localhost:8080
```

No build step. No dependencies.

## Testing

```sh
npm test
```

Uses Node.js built-in test runner (`node:test`). Node 18+.

## File structure

```
perlin-noise/
├── index.html
├── style.css
├── src/
│   ├── main.js        # DOM, Canvas, animation loop
│   ├── perlin.js      # Perlin noise + fBm + generateField
│   ├── color.js       # Color palettes + applyPalette
│   └── i18n.js        # ja/en translations
├── tests/
│   └── perlin.test.js # 40+ unit tests
├── package.json
└── LICENSE
```

## Algorithm notes

`createNoise(seed)` builds a 256-entry permutation table (Fisher-Yates shuffle with
mulberry32 PRNG) and returns a closure that evaluates classic 2D Perlin noise:

1. Locate grid cell and fractional position
2. Hash all four corners through the permutation table
3. Compute dot product of corner gradient × distance vector
4. Smooth-interpolate with **fade** = 6t⁵ − 15t⁴ + 10t³

`fbm()` sums noise at increasing frequencies, halving amplitude each octave, then
divides by the total amplitude so the result stays in [−1, 1].

## License

MIT — © 2026 SEN LLC (SEN 合同会社)

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/perlin-noise/
- 📝 dev.to: https://dev.to/sendotltd/implementing-ken-perlins-1983-noise-algorithm-with-terrain-and-marble-presets-4k93
<!-- /sen-publish:links -->
