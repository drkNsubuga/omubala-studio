// Cost_Report: aggregates recorded TTS usage per provider (Requirement 15.5).
// `aggregateCosts` and `formatCostReport` are pure; `writeCostReport` is the
// only function that touches the file system.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface TtsUsageEvent {
  provider: string;
  characters: number;
  /** Free-tier providers cost 0 regardless of characters. Defaults to true. */
  freeTier?: boolean;
  /** USD per character for paid providers. Ignored for free-tier. */
  costPerCharUsd?: number;
}

export interface CostReportEntry {
  provider: string;
  characters: number;
  costUsd: number;
}

export const COST_REPORT_PATH = 'dist-media/cost-report.json';

/** Sums characters per provider; cost is 0 for free-tier providers. Order is first appearance. */
export function aggregateCosts(events: readonly TtsUsageEvent[]): CostReportEntry[] {
  const byProvider = new Map<string, CostReportEntry>();
  for (const e of events) {
    let entry = byProvider.get(e.provider);
    if (!entry) {
      entry = { provider: e.provider, characters: 0, costUsd: 0 };
      byProvider.set(e.provider, entry);
    }
    entry.characters += e.characters;
    if (e.freeTier === false) {
      entry.costUsd += e.characters * (e.costPerCharUsd ?? 0);
    }
  }
  return [...byProvider.values()];
}

export function formatCostReport(entries: readonly CostReportEntry[]): string {
  if (entries.length === 0) return 'Cost report: no TTS usage recorded. Total cost: $0.00';
  const lines = ['Provider | Characters | Cost (USD)'];
  let total = 0;
  for (const e of entries) {
    lines.push(`${e.provider} | ${e.characters} | ${e.costUsd.toFixed(2)}`);
    total += e.costUsd;
  }
  lines.push(`Total cost: $${total.toFixed(2)}`);
  return lines.join('\n');
}

/** Thin file-system wrapper. */
export function writeCostReport(entries: readonly CostReportEntry[], path: string = COST_REPORT_PATH): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
}

/** Aggregates, prints and writes the report. */
export function reportCosts(events: readonly TtsUsageEvent[], path: string = COST_REPORT_PATH): CostReportEntry[] {
  const entries = aggregateCosts(events);
  console.log(formatCostReport(entries));
  writeCostReport(entries, path);
  return entries;
}
