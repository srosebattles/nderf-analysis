// Runs one coding pass over a list of accounts, one fresh call per account through Claude Code or
// Codex (coder.ts), and keeps everything the run produced in the private data repository:
//
//   <data>/llm-raw/<runId>/run.json                   what was run: pass, model, effort, hashes
//   <data>/llm-raw/<runId>/<accountId>.<n>.json       each attempt's full result (contains quotes)
//   <data>/llm-raw/<runId>/<accountId>.coded.json     the validated answer, quotes turned into offsets
//   <data>/llm-raw/<runId>/attempts.jsonl             one line per call, written as it ends
//   <data>/llm-raw/<runId>/log.jsonl                  one line per account: outcome, tokens, time,
//                                                     and the version of the tool that coded it
//
// An answer is validated with the pass's zod schema, cross-field rules included. One that fails
// is retried once, in a fresh call, with the problems listed. If the retry's only remaining
// problem is copied text over the cap, each such copy is cut to its first MAX_COPIED_WORDS words
// and the record is kept, with the cut fields listed in its log line (`truncated`). Otherwise a
// second failure is logged and nothing is kept as coded. A run is resumable: accounts already in
// the log are skipped. A call that fails outright (a usage limit, a network error) stops the run
// without logging the account, so resuming codes it again.
//
// A call the model declines is retried like any other, but it is never quiet: the log line counts
// every declined call, even when the retry was accepted, and the join carries the reason. Each call's
// outcome is written down as it ends, so an account interrupted between its two tries picks up at the
// second, with the first still counted and its output kept. An account an earlier pass has no record for
// is logged with that reason, not skipped.
//
// Before anything is sent, the tool must be signed in with a subscription, and every earlier run a pass
// takes input from must be the same coder's. Everything the coder is shown, a retry's list of problems
// included, uses the neutral key, never the account's ID.

import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import type { ScrapedAccount } from '../derive/input.ts';
import { MAX_COPIED_WORDS } from '../schema/codebook-schema.ts';
import { CLAUDE_CODE } from './claude-code.ts';
import type { Coder, CoderCall, CoderResult } from './coder.ts';
import { neutralKey, renderForCoder, restoreAccountId } from './coder-input.ts';
import { requireSameCoder } from './runs.ts';

export interface PassDefinition<T = unknown> {
  id: string;
  version: string;
  /** The coder's instructions, the same for every account so that they are cached from one call
   *  to the next. The account's neutral key opens the account text. */
  systemPrompt: string;
  /** Validates the answer, cross-field rules included. */
  schema: z.ZodType<T>;
  /** What the model is constrained to: the schema's shape and allowed values. */
  jsonSchema: object;
  /** What an earlier pass found, added after the account text (pass B gets pass A's episodes).
   *  It must use the neutral key, never the account ID. */
  context?: (account: ScrapedAccount, key: string) => string;
  /** Where that context comes from (an earlier run's ID), recorded in the manifest so a resumed
   *  run can't change it. */
  inputs?: Record<string, string>;
  /** Turns the coder's answer (with the account ID put back) into the form the schema checks,
   *  such as quotes into offsets, and lists problems the coder should fix on a retry. */
  prepare?: (answer: unknown, account: ScrapedAccount) => { value: unknown; problems: string[] };
}

export interface RunOptions {
  dataDir: string;
  runId: string;
  model: string;
  effort: CoderCall['effort'];
  /** The tool that runs the model; default Claude Code. */
  coder?: Coder;
  /** How many calls at once. Subscription limits make one or two the sensible range. */
  concurrency?: number;
  executable?: string;
  /** Called once per account with what happened. */
  onAccount?: (line: LogLine) => void;
  /** Code only these accounts (a rerun of some pages), keeping every account's position in the
   *  list, so each keeps its neutral key. Later passes and the join take the rerun and the run it
   *  patches as a list (runs.ts). */
  only?: readonly string[];
}

export interface LogLine {
  accountId: string;
  key: string;
  /** The version of the tool that made this account's calls. (`claudeCodeVersion` in runs from
   *  before Codex was added.) */
  toolVersion: string;
  ok: boolean;
  /** Fields whose copied text the pipeline cut to the cap on the retry, as paths into the record. */
  truncated: string[];
  attempts: number;
  problem: string | null;
  /** How many of the attempts the model declined, or a safeguard stopped. Counted even when the
   *  other attempt was accepted, so a refusal always shows. */
  declined: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  thinkingTokens: number;
  listCostUsd: number;
  durationMs: number;
}

/** One call, written to attempts.jsonl as it ends. */
interface AttemptLine {
  accountId: string;
  /** Its number, and its raw file's. Calls that failed outright are numbered too. */
  n: number;
  /** Whether it used one of the account's two tries; a call that failed outright doesn't. */
  counted: boolean;
  declined: boolean;
  /** Null when the answer was accepted. */
  problem: string | null;
  truncated: string[];
  /** What the next try is sent instead of the plain account, under the neutral key. */
  retryText: string | null;
  spent: Spent;
}
type Spent = Pick<LogLine, 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheWriteTokens' | 'thinkingTokens' | 'listCostUsd' | 'durationMs'>;
const NOTHING_SPENT: Spent = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, thinkingTokens: 0, listCostUsd: 0, durationMs: 0 };
const MAX_TRIES = 2;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** The run stopped because a call failed outright; resuming picks up where it stopped. */
export class RunStopped extends Error {}
/** An earlier pass has no record for this account, so this pass can't code it. */
export class NoInput extends Error {}
const CALL_FAILED = /^(call failed|no output|exited with an error|output is not JSON)/;

const OVER_CAP = `copied text must be at most ${MAX_COPIED_WORDS} words`;

/** Cuts the copied text at each path to its first MAX_COPIED_WORDS words, in a copy of the value. */
export function cutCopies(value: unknown, paths: (string | number)[][]): unknown {
  const copy = structuredClone(value);
  for (const path of paths) {
    let node = copy as Record<string | number, unknown>;
    for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
    const last = path[path.length - 1];
    const text = node[last];
    if (typeof text === 'string') node[last] = text.trim().split(/\s+/).slice(0, MAX_COPIED_WORDS).join(' ');
  }
  return copy;
}

/** The problems a zod error lists, one per line, for the retry. */
const listIssues = (error: z.ZodError) => error.issues.slice(0, 40).map((i) => `- ${i.path.join('.') || '(top level)'}: ${i.message}`).join('\n');

export async function runPass(pass: PassDefinition, accounts: readonly ScrapedAccount[], opts: RunOptions): Promise<LogLine[]> {
  const coder = opts.coder ?? CLAUDE_CODE;
  requireSameCoder(opts.dataDir, Object.values(pass.inputs ?? {}), coder.id);
  coder.requireSubscription(opts.executable);
  const dir = join(opts.dataDir, 'llm-raw', opts.runId);
  mkdirSync(dir, { recursive: true });
  // The tool's version isn't controlled (a cloud session gets whatever its image has), so it is
  // recorded instead: on every log line, and in the manifest as each version a run has seen.
  // What decides the coding (tool, prompt, schema, model, effort) can't change partway.
  const toolVersion = coder.version(opts.executable);
  const manifest = {
    runId: opts.runId, pass: pass.id, passVersion: pass.version, tool: coder.id, model: opts.model, effort: opts.effort,
    systemPromptSha256: sha256(pass.systemPrompt), jsonSchemaSha256: sha256(JSON.stringify(pass.jsonSchema)),
    inputs: pass.inputs ?? {},
    accounts: accounts.map((a) => a.id).filter((id) => !opts.only || opts.only.includes(id)),
  };
  const manifestFile = join(dir, 'run.json');
  if (existsSync(manifestFile)) {
    const held = JSON.parse(readFileSync(manifestFile, 'utf8'));
    if ((held.tool ?? 'claude-code') !== manifest.tool) throw new Error(`run ${opts.runId} was started with a different tool; start a new run`);
    for (const k of ['pass', 'passVersion', 'model', 'effort', 'systemPromptSha256', 'jsonSchemaSha256'] as const) {
      if (held[k] !== manifest[k]) throw new Error(`run ${opts.runId} was started with a different ${k}; start a new run`);
    }
    if (JSON.stringify(held.inputs ?? {}) !== JSON.stringify(manifest.inputs)) {
      throw new Error(`run ${opts.runId} was started with different inputs; start a new run`);
    }
    const { claudeCodeVersions, ...rest } = held; // the name before Codex was added
    const seen: string[] = held.toolVersions ?? claudeCodeVersions ?? [];
    if (!seen.includes(toolVersion)) {
      writeFileSync(manifestFile, JSON.stringify({ ...rest, toolVersions: [...seen, toolVersion] }, null, 2) + '\n');
    }
  } else {
    writeFileSync(manifestFile, JSON.stringify({ ...manifest, toolVersions: [toolVersion], started: new Date().toISOString() }, null, 2) + '\n');
  }
  const logFile = join(dir, 'log.jsonl');
  const done = new Set(existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as LogLine).accountId) : []);

  const attemptsFile = join(dir, 'attempts.jsonl');
  const earlier = new Map<string, AttemptLine[]>();
  for (const l of existsSync(attemptsFile) ? readFileSync(attemptsFile, 'utf8').split('\n').filter(Boolean) : []) {
    const a = JSON.parse(l) as AttemptLine;
    earlier.set(a.accountId, [...(earlier.get(a.accountId) ?? []), a]);
  }

  const codeOne = async (account: ScrapedAccount, position: number): Promise<LogLine> => {
    const { key, text: accountText } = renderForCoder(account, neutralKey(position));
    let text = accountText;
    try {
      if (pass.context) text = `${accountText}\n${pass.context(account, key)}`;
    } catch (e) {
      if (!(e instanceof NoInput)) throw e;
      return {
        accountId: account.id, key, toolVersion, ok: false, truncated: [], attempts: 0, problem: `not attempted: ${e.message}`, declined: 0, ...NOTHING_SPENT,
      };
    }
    // What this account's calls came to before an interruption, if there was one.
    const before = earlier.get(account.id) ?? [];
    const total = { ...NOTHING_SPENT };
    const add = (spent: Spent) => { for (const k of Object.keys(total) as (keyof Spent)[]) total[k] += spent[k]; };
    before.forEach((a) => add(a.spent));
    const tried = before.filter((a) => a.counted);
    let attempts = tried.length;
    let declined = before.filter((a) => a.declined).length;
    let problem: string | null = tried.at(-1)?.problem ?? null;
    let userText = tried.at(-1)?.retryText ?? text;
    // Accepted, but stopped before its log line was written: nothing left to ask.
    let ok = tried.length > 0 && problem === null;
    let truncated = tried.at(-1)?.truncated ?? [];
    // The next unused number, so a resumed account never writes over an earlier answer.
    let n = Math.max(0, ...before.map((a) => a.n));
    while (existsSync(join(dir, `${account.id}.${n + 1}.json`))) n += 1;

    while (attempts < MAX_TRIES && !ok) {
      n += 1;
      const result: CoderResult = await coder.run({ model: opts.model, effort: opts.effort, systemPrompt: pass.systemPrompt, jsonSchema: pass.jsonSchema, userText, executable: opts.executable });
      writeFileSync(join(dir, `${account.id}.${n}.json`), JSON.stringify({ key, result: result.raw }, null, 2) + '\n');
      const spent: Spent = { ...result.usage, listCostUsd: result.listCostUsd ?? 0, durationMs: result.durationMs };
      add(spent);
      if (result.declined) declined += 1;
      const note = (line: Pick<AttemptLine, 'counted' | 'problem' | 'retryText'>) =>
        appendFileSync(attemptsFile, JSON.stringify({ accountId: account.id, n, declined: result.declined, truncated, spent, ...line } satisfies AttemptLine) + '\n');
      if (!result.ok) {
        problem = result.problem;
        // A call that failed outright (often a usage limit) stops the run, leaving this account
        // unlogged so a resumed run codes it. A call the wrong model served isn't the coder's
        // mistake to fix either; it is logged as a failure.
        const outright = CALL_FAILED.test(problem ?? '');
        note({ counted: !outright, problem, retryText: userText === text ? null : userText });
        if (outright) throw new RunStopped(`${account.id}: ${problem}`);
        attempts += 1;
        continue;
      }
      attempts += 1;
      const restored = restoreAccountId(result.structuredOutput, key, account.id);
      const prepared = pass.prepare ? pass.prepare(restored, account) : { value: restored, problems: [] };
      let parsed = pass.schema.safeParse(prepared.value);
      const issues = [...prepared.problems.map((p) => `- ${p}`), ...(parsed.success ? [] : [listIssues(parsed.error)])];
      // On the retry, copied text over the cap is the one problem the pipeline fixes itself.
      if (!parsed.success && attempts === MAX_TRIES && prepared.problems.length === 0 && parsed.error.issues.every((i) => i.message === OVER_CAP)) {
        const paths = parsed.error.issues.map((i) => i.path as (string | number)[]);
        const cut = pass.schema.safeParse(cutCopies(prepared.value, paths));
        if (cut.success) {
          parsed = cut;
          truncated = paths.map((p) => p.join('.'));
        }
      }
      if (parsed.success && prepared.problems.length === 0) {
        ok = true;
        problem = null;
        writeFileSync(join(dir, `${account.id}.coded.json`), JSON.stringify(parsed.data, null, 2) + '\n');
      } else {
        problem = `invalid: ${prepared.problems.length + (parsed.success ? 0 : parsed.error.issues.length)} problem(s)`;
        // The checks ran on the real ID, which carries NDERF's classification ("…_probable_nde"), so
        // whatever they quote goes back to the neutral key before the coder sees it.
        const rules = issues.join('\n').replaceAll(account.id, key);
        userText = `${text}\nYour previous answer for this account broke these rules:\n${rules}\n\nYour previous answer:\n${JSON.stringify(result.structuredOutput)}\n\nCode the account again, following every rule.\n`;
      }
      note({ counted: true, problem, retryText: ok ? null : userText });
    }
    return { accountId: account.id, key, toolVersion, ok, truncated, attempts, problem, declined, ...total };
  };

  const lines: LogLine[] = [];
  const queue = accounts.map((a, i) => [a, i] as const).filter(([a]) => !done.has(a.id) && (!opts.only || opts.only.includes(a.id)));
  let stopped: RunStopped | null = null;
  const worker = async () => {
    for (let next = stopped ? undefined : queue.shift(); next; next = stopped ? undefined : queue.shift()) {
      let line: LogLine;
      try {
        line = await codeOne(...next);
      } catch (e) {
        if (!(e instanceof RunStopped)) throw e;
        stopped = e;
        return;
      }
      appendFileSync(logFile, JSON.stringify(line) + '\n');
      lines.push(line);
      opts.onAccount?.(line);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 1) }, worker));
  if (stopped) throw Object.assign(stopped, { lines });
  return lines;
}
