// A pass's output can come from more than one run: a rerun of some pages, then the run it patches.
// Later passes and the join take such a list as comma-separated run IDs, newest first ("a3,a2"),
// and for each page use the first run in the list that attempted it. A page a run attempted and
// failed has no record from the list, even if an older run coded it: the older record was coded
// on another prompt, and falling back to it would hide the failure.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The run IDs in a list, newest first. */
export const runIdsOf = (list: string): string[] => list.split(',').map((id) => id.trim()).filter(Boolean);

/** The pages a run attempted, from its log, kept until the log grows. */
const logs = new Map<string, { size: number; ids: Set<string> }>();
function attempted(dataDir: string, runId: string): Set<string> {
  const log = join(dataDir, 'llm-raw', runId, 'log.jsonl');
  if (!existsSync(log)) return new Set();
  const { size } = statSync(log);
  const held = logs.get(log);
  if (held?.size === size) return held.ids;
  const ids = new Set(readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { accountId: string }).accountId));
  logs.set(log, { size, ids });
  return ids;
}

export interface Manifest { pass: string; passVersion: string; tool?: string; model: string; effort: string; inputs?: Record<string, string>; accounts: string[] }

export function manifestOf(dataDir: string, runId: string): Manifest {
  const file = join(dataDir, 'llm-raw', runId, 'run.json');
  if (!existsSync(file)) throw new Error(`no run ${runId} in ${dataDir}`);
  return JSON.parse(readFileSync(file, 'utf8')) as Manifest;
}

/** The coder a run belongs to, named by its tool. Runs from before Codex was added don't say. */
export const coderOf = (manifest: Pick<Manifest, 'tool'>): string => manifest.tool ?? 'claude-code';

/** Refuses runs that belong to another coder: each coder works only from its own earlier passes
 *  (DECISIONS.md, "Two coders"). Run IDs that agree with one another don't show this. */
export function requireSameCoder(dataDir: string, lists: readonly string[], coder: string): void {
  for (const runId of lists.flatMap(runIdsOf)) {
    const other = coderOf(manifestOf(dataDir, runId));
    if (other !== coder) throw new Error(`run ${runId} is ${other}'s work, and ${coder} must not see or be joined with it`);
  }
}

/** The run in a list that answers for a page: the first that attempted it. Null when none did. */
export function answeringRun(dataDir: string, list: string, accountId: string): string | null {
  return runIdsOf(list).find((runId) => attempted(dataDir, runId).has(accountId)) ?? null;
}

/** Why a page's record from a later pass can't be used with the earlier runs now given, or null when it
 *  can. What counts is the run that answers for this page, then and now: a rerun of other pages doesn't
 *  touch it, and a rerun of this one makes the later pass's record stale. */
export function staleInput(dataDir: string, usedList: string | undefined, givenList: string, accountId: string, what: string): string | null {
  const used = usedList === undefined ? null : answeringRun(dataDir, usedList, accountId);
  const given = answeringRun(dataDir, givenList, accountId);
  return used !== null && used === given ? null : `it took its ${what} from ${used ?? usedList ?? 'nowhere'}, and this page's now come from ${given ?? 'nowhere'}`;
}

/** The run in a list that answers for a page, and its coded record (null when that run attempted
 *  the page and failed), or null when no run in the list attempted it. */
export function codedFrom(dataDir: string, list: string, accountId: string): { runId: string; coded: unknown } | null {
  for (const runId of runIdsOf(list)) {
    const file = join(dataDir, 'llm-raw', runId, `${accountId}.coded.json`);
    if (existsSync(file)) return { runId, coded: JSON.parse(readFileSync(file, 'utf8')) };
    if (attempted(dataDir, runId).has(accountId)) return { runId, coded: null };
  }
  return null;
}
