import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Validates: Requirements 18.1, 18.3, 18.5, 18.6
const file = resolve(__dirname, '..', '.kiro', 'hooks', 'devpost-submission-sync.json');
const hook = JSON.parse(readFileSync(file, 'utf8')) as {
  version: string;
  hooks: Array<{
    name: string;
    trigger: string;
    description: string;
    matcher: string;
    action: { type: string; prompt: string };
  }>;
};

describe('devpost-submission-sync hook', () => {
  it('uses the same shape as the other hook files', () => {
    expect(hook.version).toBe('v1');
    expect(Array.isArray(hook.hooks)).toBe(true);
    for (const h of hook.hooks) {
      expect(typeof h.name).toBe('string');
      expect(typeof h.description).toBe('string');
      expect(typeof h.matcher).toBe('string');
    }
  });

  it('has exactly the three file triggers', () => {
    expect(hook.hooks.map((h) => h.trigger).sort()).toEqual(
      ['PostFileCreate', 'PostFileDelete', 'PostFileSave'],
    );
  });

  it('every entry is an agent action with the required prompt content', () => {
    for (const h of hook.hooks) {
      expect(h.action.type).toBe('agent');
      expect(h.action.prompt).toContain('get_submission_requirements');
      expect(h.action.prompt).toContain('docs/devpost-submission.md');
      expect(h.action.prompt).toContain('**USER MUST FILL**');
      expect(h.action.prompt).toContain('submit_project');
    }
  });

  it('matcher accepts project paths and rejects the draft itself', () => {
    for (const h of hook.hooks) {
      const re = new RegExp(h.matcher);
      for (const p of [
        'src/lib/x.ts',
        'data/tunings.json',
        'docs/future-work.md',
        '.kiro/specs/a/tasks.md',
      ]) {
        expect(re.test(p), p).toBe(true);
      }
      expect(re.test('docs/devpost-submission.md')).toBe(false);
      expect(re.test('docs\\devpost-submission.md')).toBe(false);
    }
  });
});
