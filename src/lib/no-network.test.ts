import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Code audit: nothing in src/lib may talk to the network or load audio files (Req 5.5, 3.1).
const libDir = dirname(fileURLToPath(import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');

const sources = walk(libDir).filter((p) => /\.(ts|js|svelte)$/.test(p) && !/\.test\.ts$/.test(p));

const forbidden: [string, RegExp][] = [
  ['fetch(', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['audio file reference', /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?[^'"`]*)?['"`]/i],
];

describe('no network calls or audio files in src/lib', () => {
  it('scans at least one source file', () => {
    expect(sources.length).toBeGreaterThan(0);
  });

  for (const [label, re] of forbidden) {
    it(`contains no ${label}`, () => {
      const offenders = sources.filter((p) => re.test(stripComments(readFileSync(p, 'utf8'))));
      expect(offenders).toEqual([]);
    });
  }
});
