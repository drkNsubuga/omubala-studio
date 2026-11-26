import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Procedural canvas textures (Requirement 14.2). No image or model files.
// TODO(cultural-review): colours and patterns are generic placeholders, not claims about any tradition.

export const TEXTURE_SIZE = 128; // px, within the 128..256 budget

export type TextureName = 'wood' | 'hide' | 'bamboo' | 'string' | 'cowhide' | 'reptile' | 'banana' | 'hardwood' | 'weave' | 'stripe' | 'skin';

const cache = new Map<TextureName, CanvasTexture | null>();

/** Small deterministic PRNG so textures are identical across runs. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paint(
  name: TextureName,
  draw: (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void,
  seed: number,
  repeat: [number, number] = [1, 1],
): CanvasTexture | null {
  if (cache.has(name)) return cache.get(name) ?? null;
  let tex: CanvasTexture | null = null;
  // Absent in Node/tests and very old browsers: callers fall back to a flat colour.
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TEXTURE_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx, TEXTURE_SIZE, rng(seed));
      tex = new CanvasTexture(canvas);
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = tex.wrapT = RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
    }
  }
  cache.set(name, tex);
  return tex;
}

/** Vertical sine-warped stripes in brown tones. */
export function woodTexture(): CanvasTexture | null {
  return paint(
    'wood',
    (ctx, n, rand) => {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 40; i++) {
        const x0 = rand() * n;
        const amp = 2 + rand() * 6;
        const freq = 0.02 + rand() * 0.05;
        ctx.strokeStyle = `hsla(${22 + rand() * 10}, ${40 + rand() * 20}%, ${18 + rand() * 18}%, ${0.4 + rand() * 0.4})`;
        ctx.lineWidth = 1 + rand() * 2;
        ctx.beginPath();
        for (let y = 0; y <= n; y += 4) {
          const x = x0 + Math.sin(y * freq + i) * amp;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    11,
    [1, 2],
  );
}

/** Mottled warm grey/tan with a few speckles. */
export function hideTexture(): CanvasTexture | null {
  return paint(
    'hide',
    (ctx, n, rand) => {
      ctx.fillStyle = '#b9a58a';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = `hsla(${30 + rand() * 12}, ${10 + rand() * 20}%, ${50 + rand() * 25}%, 0.25)`;
        ctx.beginPath();
        ctx.arc(rand() * n, rand() * n, 6 + rand() * 18, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 25; i++) {
        ctx.fillStyle = 'rgba(60,40,30,0.5)';
        ctx.fillRect(rand() * n, rand() * n, 1.5, 1.5);
      }
    },
    23,
  );
}

/** Pale cane with darker nodes at intervals (varies along the tube length, v axis). */
export function bambooTexture(): CanvasTexture | null {
  return paint(
    'bamboo',
    (ctx, n, rand) => {
      ctx.fillStyle = '#c9b46a';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = `rgba(120,95,40,${0.1 + rand() * 0.2})`;
        ctx.fillRect(rand() * n, 0, 1 + rand() * 2, n);
      }
      ctx.fillStyle = 'rgba(90,70,30,0.7)';
      ctx.fillRect(0, n * 0.48, n, 4); // node
    },
    37,
  );
}

/** Fine twisted-fibre look for strings. */
export function stringTexture(): CanvasTexture | null {
  return paint(
    'string',
    (ctx, n, rand) => {
      ctx.fillStyle = '#d8d0bf';
      ctx.fillRect(0, 0, n, n);
      ctx.strokeStyle = 'rgba(90,80,60,0.6)';
      ctx.lineWidth = 2;
      for (let y = -n; y < n * 2; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y + rand());
        ctx.lineTo(n, y + n * 0.5);
        ctx.stroke();
      }
    },
    41,
  );
}

/** Cowhide: cream base with soft brown and dark patches and fine hair speckle. */
export function cowhideTexture(): CanvasTexture | null {
  return paint(
    'cowhide',
    (ctx, n, rand) => {
      ctx.fillStyle = '#e4d6bb';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 7; i++) {
        const dark = rand() < 0.45;
        ctx.fillStyle = dark ? 'rgba(52,34,24,0.85)' : 'rgba(140,92,56,0.7)';
        ctx.beginPath();
        const cx = rand() * n;
        const cy = rand() * n;
        const r = 12 + rand() * 22;
        for (let a = 0; a < Math.PI * 2; a += 0.5) {
          const rr = r * (0.7 + rand() * 0.6);
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = `rgba(80,60,40,${0.05 + rand() * 0.12})`;
        ctx.fillRect(rand() * n, rand() * n, 1, 2);
      }
    },
    53,
  );
}
/** Reptile skin: tan base with a grid of small scales (drawn as rounded diamonds). */
export function reptileTexture(): CanvasTexture | null {
  return paint(
    'reptile',
    (ctx, n, rand) => {
      ctx.fillStyle = '#7a6a48';
      ctx.fillRect(0, 0, n, n);
      const step = 12;
      for (let row = 0; row * step * 0.8 < n + step; row++) {
        for (let col = -1; col * step < n + step; col++) {
          const x = col * step + (row % 2 ? step / 2 : 0);
          const y = row * step * 0.8;
          ctx.fillStyle = `hsl(${36 + rand() * 8}, ${22 + rand() * 12}%, ${34 + rand() * 16}%)`;
          ctx.beginPath();
          ctx.ellipse(x, y, step * 0.46, step * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(30,22,12,0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    },
    59,
  );
}
/** Dried banana-stem fibre: pale green-brown with long, uneven vertical strands. */
export function bananaTexture(): CanvasTexture | null {
  return paint(
    'banana',
    (ctx, n, rand) => {
      ctx.fillStyle = '#9b9460';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 90; i++) {
        ctx.strokeStyle = `hsla(${48 + rand() * 18}, ${18 + rand() * 20}%, ${32 + rand() * 30}%, ${0.4 + rand() * 0.4})`;
        ctx.lineWidth = 1 + rand() * 2;
        const x = rand() * n;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (rand() - 0.5) * 6, n);
        ctx.stroke();
      }
    },
    61,
    [3, 1],
  );
}
/** Dense, warm hardwood for log bars: tighter grain than the generic wood. */
export function hardwoodTexture(): CanvasTexture | null {
  return paint(
    'hardwood',
    (ctx, n, rand) => {
      ctx.fillStyle = '#8a5a34';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 70; i++) {
        ctx.strokeStyle = `hsla(${24 + rand() * 8}, ${45 + rand() * 20}%, ${24 + rand() * 22}%, ${0.25 + rand() * 0.4})`;
        ctx.lineWidth = 0.6 + rand() * 1.4;
        const y0 = rand() * n;
        ctx.beginPath();
        for (let x = 0; x <= n; x += 4) {
          const y = y0 + Math.sin(x * 0.04 + i) * 1.5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    67,
    [2, 1],
  );
}
/** Fine woven cloth in light greys, so the garment colour shows through when tinted. */
export function weaveTexture(): CanvasTexture | null {
  return paint(
    'weave',
    (ctx, n) => {
      ctx.fillStyle = '#e8e8e8';
      ctx.fillRect(0, 0, n, n);
      const cell = 4;
      for (let y = 0; y < n; y += cell) {
        for (let x = 0; x < n; x += cell) {
          const over = ((x / cell) + (y / cell)) % 2 === 0;
          ctx.fillStyle = over ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.12)';
          ctx.fillRect(x, y, cell, cell);
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i += cell * 4) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, n);
        ctx.moveTo(0, i);
        ctx.lineTo(n, i);
        ctx.stroke();
      }
    },
    71,
    [3, 3],
  );
}
/** Plain cloth bands in light greys, tinted by the garment colour. No emblems or symbols. */
export function stripeTexture(): CanvasTexture | null {
  return paint(
    'stripe',
    (ctx, n) => {
      ctx.fillStyle = '#f0f0f0';
      ctx.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y += 32) {
        ctx.fillStyle = 'rgba(0,0,0,0.20)';
        ctx.fillRect(0, y, n, 6);
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y + 10, n, 3);
      }
      for (let x = 0; x < n; x += 3) {
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        ctx.fillRect(x, 0, 1, n);
      }
    },
    73,
    [4, 2],
  );
}
/** Fine skin grain (pores and tiny unevenness) as a bump map, so skin is not a flat, plastic surface. */
export function skinBumpTexture(): CanvasTexture | null {
  return paint(
    'skin',
    (ctx, n, rand) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 900; i++) {
        const g = 90 + Math.floor(rand() * 90);
        ctx.fillStyle = `rgba(${g},${g},${g},${0.25 + rand() * 0.4})`;
        ctx.fillRect(rand() * n, rand() * n, 1 + rand() * 1.5, 1 + rand() * 1.5);
      }
      for (let i = 0; i < 40; i++) {
        ctx.strokeStyle = `rgba(100,100,100,${0.1 + rand() * 0.15})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = rand() * n;
        const y = rand() * n;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 20, y + (rand() - 0.5) * 20);
        ctx.stroke();
      }
    },
    79,
    [6, 6],
  );
}
export function textureByName(name: TextureName): CanvasTexture | null {
  switch (name) {
    case 'skin':
      return skinBumpTexture();
    case 'weave':
      return weaveTexture();
    case 'stripe':
      return stripeTexture();
    case 'cowhide':
      return cowhideTexture();
    case 'reptile':
      return reptileTexture();
    case 'banana':
      return bananaTexture();
    case 'hardwood':
      return hardwoodTexture();
    case 'wood':
      return woodTexture();
    case 'hide':
      return hideTexture();
    case 'bamboo':
      return bambooTexture();
    case 'string':
      return stringTexture();
  }
}

/** Frees GPU copies and empties the cache (called from Stage dispose). */
export function disposeTextures(): void {
  for (const t of cache.values()) t?.dispose();
  cache.clear();
}
