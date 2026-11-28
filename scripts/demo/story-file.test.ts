import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lintStoryScript } from './script-linter';
import {
  checkAllBeatsPresent,
  checkBeatOrder,
  checkTargetDurationSum,
  checkVerticalEligibleSum,
  loadStoryScript,
} from './story-schema';

const raw: unknown = JSON.parse(readFileSync(resolve(__dirname, '../../docs/demo-story.json'), 'utf8'));

describe('docs/demo-story.json', () => {
  const story = loadStoryScript(raw);
  const { scenes } = story;

  it('passes schema checks', () => {
    expect(checkBeatOrder(scenes).ok).toBe(true);
    expect(checkAllBeatsPresent(scenes).ok).toBe(true);
    expect(checkTargetDurationSum(scenes).ok).toBe(true);
    expect(checkVerticalEligibleSum(scenes).ok).toBe(true);
  });

  it('starts with the hook (thumbnail timestamp inside it) and ends with the cta', () => {
    expect(scenes[0]!.beat).toBe('hook');
    expect(scenes[0]!.thumbnailTimestampMs).toBeGreaterThanOrEqual(0);
    expect(scenes[0]!.thumbnailTimestampMs!).toBeLessThan(scenes[0]!.targetDurationMs);
    const last = scenes[scenes.length - 1]!;
    expect(last.beat).toBe('cta');
    expect(last.voiceover).toContain('Play your heritage.');
    expect(scenes.filter((s) => s.verticalEligible)[0]).toBe(scenes[0]);
    expect(scenes.filter((s) => s.verticalEligible).at(-1)).toBe(last);
  });

  it('has non-empty URLs', () => {
    expect(story.urls.repo).toMatch(/^https:\/\//);
    expect(story.urls.live).toMatch(/^https:\/\//);
  });

  it('has no linter violations', () => {
    expect(lintStoryScript(story)).toEqual([]);
  });
});
