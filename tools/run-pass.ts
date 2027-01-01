// Runs a coding pass on a logged-in subscription (pipeline/run-pass.ts), and prints what it cost in time
// and tokens:
//
//   npm run pass -- <path to nderf-raw-data> --pass pass-a --model <full model ID> \
//     --effort high --practice --run-id <id> [--limit 5] [--concurrency 1] [--dry-run]
//
// The model's ID decides the tool: Claude models run through Claude Code, OpenAI's through Codex, which
// must be installed and signed in with ChatGPT (`codex login`).
//
// --run-id is required (except with --dry-run), so that no run is named after its exact model by
// default: name runs by coder, as pass-a-claude-1 and pass-a-openai-1.
//
// Pass B also takes --episodes-from <pass A run ID>: the run whose episodes it codes encounters in.
// Pass C takes --episodes-from and --encounters-from <pass B run ID>: the runs whose episodes and
// encounters it links to (the pass B run must have used the same pass A run).
//
// --pages 14,32 codes only those practice pages (numbered from 1, as in the review notes): a rerun
// of some pages, under a new run ID. Later passes and the join then take it and the run it patches
// as a list, newest first: --episodes-from pass-a-x-3,pass-a-x-2.
//
// --dry-run prints what would be sent (sizes only, never account text) and calls nothing.
// Only the practice pages can be run before the freeze.

import { readFileSync } from 'node:fs';
import { readAccounts } from '../derive/load.ts';
import { neutralKey, renderForCoder } from '../pipeline/coder-input.ts';
import { coderFor } from '../pipeline/coders.ts';
import { PASS_A } from '../pipeline/pass-a.ts';
import { passB } from '../pipeline/pass-b.ts';
import { passC } from '../pipeline/pass-c.ts';
import { PROBE_RELIGION } from '../pipeline/probe-pass.ts';
import { type LogLine, type PassDefinition, RunStopped, runPass } from '../pipeline/run-pass.ts';

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const value = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const dataDir = argv[0];

const PASSES: Record<string, () => PassDefinition> = {
  [PASS_A.id]: () => PASS_A as PassDefinition,
  'pass-b': () => {
    const from = value('episodes-from');
    if (!from) {
      console.error('pass B needs --episodes-from <the pass A run whose episodes it codes encounters in>');
      process.exit(1);
    }
    return passB(dataDir, from) as PassDefinition;
  },
  'pass-c': () => {
    const episodes = value('episodes-from');
    const encounters = value('encounters-from');
    if (!episodes || !encounters) {
      console.error('pass C needs --episodes-from <pass A run> and --encounters-from <pass B run>');
      process.exit(1);
    }
    return passC(dataDir, episodes, encounters) as PassDefinition;
  },
  [PROBE_RELIGION.id]: () => PROBE_RELIGION as PassDefinition,
};
const pass = PASSES[value('pass') ?? '']?.();
const model = value('model');
const effort = (value('effort') ?? 'low') as 'low' | 'medium' | 'high' | 'xhigh' | 'max';
const runId = value('run-id');
if (!dataDir || !pass || !model || !flag('practice') || (!runId && !flag('dry-run'))) {
  console.error(`usage: npm run pass -- <data> --pass <${Object.keys(PASSES).join('|')}> --model <full model ID> [--effort low] --practice --run-id <id> [--episodes-from <run IDs>] [--encounters-from <run IDs>] [--limit n] [--pages n,n] [--concurrency n] [--dry-run]`);
  if (pass && model && !runId) console.error('--run-id is required: name the run by coder (pass-a-claude-1, pass-a-openai-1), not by exact model');
  process.exit(1);
}

const practice = JSON.parse(readFileSync(new URL('../samples/practice.json', import.meta.url), 'utf8')) as { rounds: { ids: string[] }[] };
const ids = practice.rounds.flatMap((r) => r.ids).slice(0, Number(value('limit') ?? Infinity));
const byId = new Map(readAccounts(dataDir).map((a) => [a.id, a]));
const accounts = ids.map((id) => {
  const a = byId.get(id);
  if (!a) throw new Error(`practice page ${id} is not in the data`);
  return a;
});

const pages = value('pages')?.split(',').map((n) => {
  const id = ids[Number(n) - 1];
  if (!Number.isInteger(Number(n)) || !id) throw new Error(`--pages: there is no practice page ${n}`);
  return id;
});

const kb = (s: string | object) => `${(Buffer.byteLength(typeof s === 'string' ? s : JSON.stringify(s)) / 1024).toFixed(1)} KB`;
console.log(`pass ${pass.id} ${pass.version}; model ${model}, effort ${effort}; ${pages ? `${pages.length} of ${accounts.length}` : accounts.length} practice pages`);
console.log(`system prompt ${kb(pass.systemPrompt)}, JSON Schema ${kb(pass.jsonSchema)}`);
const sizes = accounts.map((a, i) => Buffer.byteLength(renderForCoder(a, neutralKey(i)).text)).sort((x, y) => x - y);
console.log(`coder input per page: median ${(sizes[Math.floor(sizes.length / 2)] / 1024).toFixed(1)} KB, largest ${(sizes[sizes.length - 1] / 1024).toFixed(1)} KB`);
if (flag('dry-run') || !runId) process.exit(0);

let lines: LogLine[];
try {
  lines = await runPass(pass, accounts, {
    dataDir, runId, model, effort, coder: coderFor(model), concurrency: Number(value('concurrency') ?? 1), only: pages,
    onAccount: (l) => console.log(`${l.key} ${l.ok ? 'ok' : `FAILED: ${l.problem}`}${l.truncated.length ? `, cut to the cap: ${l.truncated.join(', ')}` : ''} (${l.attempts} call${l.attempts > 1 ? 's' : ''}, ${l.declined ? `${l.declined} DECLINED, ` : ''}${l.outputTokens} tokens out, ${(l.durationMs / 1000).toFixed(0)} s)`),
  });
} catch (e) {
  if (!(e instanceof RunStopped)) throw e;
  // Usually a usage limit. The account it stopped on isn't logged, so the same command resumes.
  console.log(`\nSTOPPED: ${e.message}\nRun the same command to resume.`);
  lines = (e as RunStopped & { lines: LogLine[] }).lines;
  process.exitCode = 2;
}
const sum = (k: keyof LogLine) => lines.reduce((n, l) => n + (l[k] as number), 0);
console.log(`\nrun ${runId}: ${lines.filter((l) => l.ok).length} of ${lines.length} coded, ${sum('attempts')} calls, ${sum('declined')} declined by the model`);
console.log(`tokens: ${sum('inputTokens')} in, ${sum('cacheReadTokens')} cache read, ${sum('cacheWriteTokens')} cache write, ${sum('outputTokens')} out (${sum('thinkingTokens')} thinking)`);
const cost = sum('listCostUsd');
console.log(`time: ${(sum('durationMs') / 60000).toFixed(1)} minutes${cost > 0 ? `; at API list prices this would have cost $${cost.toFixed(2)}` : ''}`);
