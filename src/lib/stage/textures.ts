import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Procedural canvas textures (Requirement 14.2). No image or model files.
// TODO(cultural-review): colours and patterns are generic placeholders, not claims about any tradition.

export const TEXTURE_SIZE = 128; // px, within the 128..256 budget

export type TextureName = 'wood' | 'hide' | 'bamboo' | 'string';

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

export function textureByName(name: TextureName): CanvasTexture | null {
  switch (name) {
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
