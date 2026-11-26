import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseLesson } from './lesson-engine';
import { loadTargets, tunings } from '../instruments';

const dir = join(process.cwd(), 'data', 'lessons');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('shipped lessons (Req 4.1, 4.2)', () => {
  it('ships at least one lesson for every Core_Instrument', () => {
    const ids = files
      .map((f) => {
        const r = parseLesson(f, JSON.parse(readFileSync(join(dir, f), 'utf8')));
        return r.ok ? r.lesson.instrumentId : '';
      })
      .sort();
    expect([...new Set(ids)]).toEqual(['adungu', 'akogo', 'drum', 'endingidi', 'ensaasi', 'enkwanzi', 'flute', 'xylophone'].sort());
  });

  it('all parse, are TBC, and reference existing targets', () => {
    const result = loadTargets(tunings);
    const targetIds = new Set(result.targets.map((t) => t.id));
    for (const f of files) {
      const r = parseLesson(f, JSON.parse(readFileSync(join(dir, f), 'utf8')));
      expect(r.ok, f).toBe(true);
      if (!r.ok) continue;
      expect(r.lesson.status, f).toBe('TBC');
      for (const e of r.lesson.events) {
        expect(targetIds.has(e.targetId), `${f}: ${e.targetId}`).toBe(true);
      }
    }
  });
});
