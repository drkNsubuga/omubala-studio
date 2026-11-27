import { describe, it, expect } from 'vitest';
import { fileTimestamp, stampedFileName } from './recorder';
describe('recording file names', () => {
  it('uses local date and time as YYYYMMDD-HHMMSS', () => {
    expect(fileTimestamp(new Date(2026, 11, 4, 9, 5, 7))).toBe('20261204-090507');
    expect(fileTimestamp(new Date(2027, 0, 1, 0, 0, 0))).toBe('20270101-000000');
  });
  it('an invalid date falls back to a valid stamp', () => {
    expect(fileTimestamp(new Date(Number.NaN))).toMatch(/^\d{8}-\d{6}$/);
  });
  it('adds the stamp before the extension of the blob type', () => {
    const d = new Date(2026, 11, 4, 9, 5, 7);
    expect(stampedFileName('omubala-take', new Blob(['x'], { type: 'audio/webm' }), d)).toBe('omubala-take-20261204-090507.webm');
    expect(stampedFileName('omubala-loop', new Blob(['x'], { type: 'audio/ogg' }), d)).toBe('omubala-loop-20261204-090507.ogg');
    expect(stampedFileName('a', new Blob(['x'], { type: 'audio/mp4' }), d)).toBe('a-20261204-090507.m4a');
  });
});
