// Joins one coder's passes A, B, and C into one first-run record per page (DECISIONS.md, How
// the coding runs): each pass's fields side by side, with a header saying what coded each, every
// link between them checked. Each coder's passes are joined on their own: runs by two different tools are
// refused, even when their run IDs agree.
//
// A page is left out, and listed for a rerun, when a pass has no coded record for it or the
// joined record fails its checks. The list says why, in the run's own words, and marks the pages the
// model declined, so a refusal is never just a missing page. What a coder says it left out
// (`withheld`) is joined with the record and listed too. A page where a later pass found something an earlier pass left
// out (an experience, a being, a Jesus claim) is joined, flagged, and listed for a rerun of the
// earlier pass; every pass after it reruns too, since its links point into the earlier pass.
//
// Each pass can be a list of runs, newest first (a rerun of some pages, then the run it patches;
// runs.ts): each page takes its record from the first run in the list that attempted it, and its
// header names that run. Whether a later pass's record still fits is judged page by page: pages the rerun
// didn't touch keep theirs, and a page it did touch is listed until the later passes are rerun too.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FirstRunRecord, mentionsWithoutJesusClaim, type PassCoding } from '../schema/first-run.ts';
import type { LogLine } from './run-pass.ts';
import { coderOf, type Manifest, manifestOf, requireSameCoder, runIdsOf, staleInput } from './runs.ts';

type PassId = 'pass-a' | 'pass-b' | 'pass-c';

/** Why a page is listed: `declined` (the model wouldn't code it), `uncoded` (no record for any
 *  other reason), `stale` (a later pass's record was made from an earlier pass's since rerun),
 *  `failed_checks` (the passes don't fit together), or `missed` (a later pass found something an
 *  earlier one left out). */
export interface Rerun { accountId: string; pass: PassId; kind: 'declined' | 'uncoded' | 'stale' | 'failed_checks' | 'missed'; reason: string }

/** A page where a pass says it left something out, and how many things. */
export interface WithheldPage { accountId: string; pass: PassId; entries: number }

interface Run {
  id: string;
  manifest: Manifest;
  log: Map<string, LogLine>;
  dir: string;
}

function readRun(dataDir: string, runId: string): Run {
  const dir = join(dataDir, 'llm-raw', runId);
  const logFile = join(dir, 'log.jsonl');
  const lines = existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as LogLine) : [];
  return { id: runId, manifest: manifestOf(dataDir, runId), log: new Map(lines.map((l) => [l.accountId, l])), dir };
}

/** The runs in a list, newest first, all of one pass. */
function readRuns(dataDir: string, list: string, pass: keyof typeof PASS_NAME): Run[] {
  const runs = runIdsOf(list).map((id) => readRun(dataDir, id));
  if (runs.length === 0) throw new Error(`no ${PASS_NAME[pass]} run given`);
  for (const r of runs) if (r.manifest.pass !== pass) throw new Error(`${r.id} is a ${r.manifest.pass} run, not ${PASS_NAME[pass]}`);
  return runs;
}

/** The run in a list that answers for a page: the first that attempted it. */
const runFor = (runs: Run[], accountId: string): Run | null => runs.find((r) => r.log.has(accountId)) ?? null;

function coding(run: Run, accountId: string): PassCoding {
  const line = run.log.get(accountId)!;
  return {
    runId: run.id, passVersion: run.manifest.passVersion, model: run.manifest.model, effort: run.manifest.effort,
    toolVersion: line.toolVersion ?? (line as { claudeCodeVersion?: string }).claudeCodeVersion ?? 'not recorded', truncated: line.truncated ?? [],
    declined: line.declined ?? null,
  };
}

const coded = (run: Run, accountId: string): Record<string, unknown> | null => {
  const file = join(run.dir, `${accountId}.coded.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};

const PASS_NAME = { 'pass-a': 'pass A', 'pass-b': 'pass B', 'pass-c': 'pass C' } as const;

/** Why a pass has no record for a page, from its log. */
function whyAbsent(run: Run | null, accountId: string, pass: PassId): Pick<Rerun, 'kind' | 'reason'> {
  const line = run?.log.get(accountId);
  if (!run || !line) return { kind: 'uncoded', reason: `no ${PASS_NAME[pass]} run attempted it` };
  const declined = line.declined ?? 0;
  const calls = `${line.attempts} call${line.attempts === 1 ? '' : 's'}${declined > 0 ? `, ${declined} declined` : ''}`;
  return {
    kind: declined > 0 || /^the model declined/.test(line.problem ?? '') ? 'declined' : 'uncoded',
    reason: `no coded ${PASS_NAME[pass]} record from ${run.id}: ${line.problem ?? 'no reason logged'} (${calls})`,
  };
}

/** Pass C's fields, whose two lists of what was missing sit apart from pass B's in the record. */
const PASS_C_LISTS = new Set(['doctrinalStatements', 'jesusMentions', 'passCMissing']);

export function joinFirstRun(dataDir: string, passARunId: string, passBRunId: string, passCRunId: string): { records: FirstRunRecord[]; reruns: Rerun[]; withheld: WithheldPage[] } {
  const as = readRuns(dataDir, passARunId, 'pass-a');
  const bs = readRuns(dataDir, passBRunId, 'pass-b');
  const cs = readRuns(dataDir, passCRunId, 'pass-c');
  requireSameCoder(dataDir, [passARunId, passBRunId, passCRunId], coderOf(as[0].manifest));
  /** Why a page's pass B or C record doesn't belong with the earlier records now given, or null. */
  const staleness = (accountId: string, b: Run, c: Run): Pick<Rerun, 'pass' | 'reason'> | null => {
    const ofB = staleInput(dataDir, b.manifest.inputs?.episodesFrom, passARunId, accountId, 'episodes');
    if (ofB) return { pass: 'pass-b', reason: `the pass B record in ${b.id} is out of date: ${ofB}` };
    const ofC = staleInput(dataDir, c.manifest.inputs?.episodesFrom, passARunId, accountId, 'episodes') ?? staleInput(dataDir, c.manifest.inputs?.encountersFrom, passBRunId, accountId, 'encounters');
    return ofC ? { pass: 'pass-c', reason: `the pass C record in ${c.id} is out of date: ${ofC}` } : null;
  };
  const records: FirstRunRecord[] = [];
  const reruns: Rerun[] = [];
  const withheld: WithheldPage[] = [];
  // Every page any pass A run was given, the oldest run's order first.
  const accounts = [...new Set([...as].reverse().flatMap((r) => r.manifest.accounts))];
  for (const accountId of accounts) {
    const a = runFor(as, accountId);
    const b = runFor(bs, accountId);
    const c = runFor(cs, accountId);
    const passA = a && coded(a, accountId);
    const passB = b && coded(b, accountId);
    const passC = c && coded(c, accountId);
    const absent = !passA ? 'pass-a' : !passB ? 'pass-b' : !passC ? 'pass-c' : null;
    if (absent || !a || !b || !c || !passA || !passB || !passC) {
      const pass = absent ?? 'pass-a';
      reruns.push({ accountId, pass, ...whyAbsent({ 'pass-a': a, 'pass-b': b, 'pass-c': c }[pass], accountId, pass) });
      continue;
    }
    const stale = staleness(accountId, b, c);
    if (stale) {
      reruns.push({ accountId, kind: 'stale', ...stale });
      continue;
    }
    // A run from before the field existed has no list: null, which isn't the same as an empty one.
    const { withheld: withheldA = null, ...passAFields } = passA;
    const { withheld: withheldB = null, ...passBFields } = passB;
    const { withheld: withheldC = null, missingEncounters, missingEpisodes: missingForC, ...passCFields } = passC as Record<string, unknown[]>;
    const missingForB = (passB.missingEpisodes as unknown[]).length > 0;
    const unclaimed = mentionsWithoutJesusClaim({ encounters: passB.encounters as never, jesusMentions: passCFields.jesusMentions as never });
    const candidate = {
      accountId,
      coding: { passA: coding(a, accountId), passB: coding(b, accountId), passC: coding(c, accountId) },
      ...passAFields, abuseAndAssault: passAFields.abuseAndAssault ?? null, ...passBFields, ...passCFields,
      passCMissing: { encounters: missingEncounters, episodes: missingForC },
      withheld: { passA: withheldA, passB: withheldB, passC: withheldC },
      needsPassARerun: missingForB || missingForC.length > 0,
      needsPassBRerun: missingEncounters.length > 0 || unclaimed.length > 0,
    };
    const parsed = FirstRunRecord.safeParse(candidate);
    if (!parsed.success) {
      const first = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      const ofC = parsed.error.issues.every((i) => PASS_C_LISTS.has(String(i.path[0])) || i.message.startsWith('pass C:'));
      reruns.push({ accountId, pass: ofC ? 'pass-c' : 'pass-b', kind: 'failed_checks', reason: `the joined record fails its checks: ${first}` });
      continue;
    }
    records.push(parsed.data);
    for (const [pass, list] of [['pass-a', withheldA], ['pass-b', withheldB], ['pass-c', withheldC]] as const) {
      const entries = (list as unknown[] | null)?.length ?? 0;
      if (entries > 0) withheld.push({ accountId, pass, entries });
    }
    if (missingForB) reruns.push({ accountId, pass: 'pass-a', kind: 'missed', reason: 'pass B found an experience pass A left out' });
    if (missingForC.length > 0) reruns.push({ accountId, pass: 'pass-a', kind: 'missed', reason: 'pass C found an experience pass A left out' });
    if (missingEncounters.length > 0) reruns.push({ accountId, pass: 'pass-b', kind: 'missed', reason: 'pass C found a being pass B left out' });
    if (unclaimed.length > 0) reruns.push({ accountId, pass: 'pass-b', kind: 'missed', reason: 'pass C calls a being Jesus that pass B gave no Jesus claim' });
  }
  // One page out of date is a rerun to finish. Every page out of date means the wrong runs were given.
  if (records.length === 0 && reruns.length > 0 && reruns.every((r) => r.kind === 'stale')) throw new Error(`no page fits these runs together; ${reruns[0].reason}`);
  return { records, reruns, withheld };
}
