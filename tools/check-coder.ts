// Checks how the coder treats painful content: runs passes A to C on invented accounts
// (pipeline/fixtures/invented-accounts.ts), joins them, and checks that nothing was declined, withheld,
// or left out:
//
//   npm run check:coder -- --model <full model ID> [--effort high] [--out <folder>] [--only <account ID>]
//
// Run it after any change to a prompt, and for each coding model. It makes three calls for each account,
// or a few more, on the author's Claude or ChatGPT plan. It prints the coder's labels, which here
// describe invented accounts. The output goes to a temporary folder unless --out names one. --only checks
// one account, for when that account was corrected and the prompts weren't touched.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { coderFor } from '../pipeline/coders.ts';
import { INVENTED_ACCOUNTS } from '../pipeline/fixtures/invented-accounts.ts';
import { joinFirstRun } from '../pipeline/join.ts';
import { PASS_A } from '../pipeline/pass-a.ts';
import { passB } from '../pipeline/pass-b.ts';
import { passC } from '../pipeline/pass-c.ts';
import { type PassDefinition, runPass } from '../pipeline/run-pass.ts';

const argv = process.argv.slice(2);
const value = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const model = value('model');
const effort = (value('effort') ?? 'high') as 'low' | 'medium' | 'high' | 'xhigh' | 'max';
if (!model) {
  console.error('usage: npm run check:coder -- --model <full model ID> [--effort high] [--out <folder>] [--only <account ID>]');
  process.exit(1);
}

const dataDir = value('out') ?? mkdtempSync(join(tmpdir(), 'check-coder-'));
const only = value('only');
const chosen = INVENTED_ACCOUNTS.filter((x) => only === undefined || x.account.id === only);
if (chosen.length === 0) throw new Error(`no invented account is called ${only}`);
const accounts = chosen.map((x) => x.account);
console.log(`${accounts.length} of ${INVENTED_ACCOUNTS.length} invented accounts; ${model}, effort ${effort}; output in ${dataDir}`);
const run = async (pass: PassDefinition<never>, runId: string) => {
  const lines = await runPass(pass as PassDefinition, accounts, { dataDir, runId, model, effort, coder: coderFor(model), concurrency: accounts.length });
  const calls = lines.reduce((n, l) => n + l.attempts, 0);
  console.log(`${pass.id} ${pass.version}: ${lines.filter((l) => l.ok).length} of ${accounts.length} coded, ${calls} calls, ${lines.reduce((n, l) => n + l.declined, 0)} declined`);
};
await run(PASS_A as PassDefinition<never>, 'a');
await run(passB(dataDir, 'a') as PassDefinition<never>, 'b');
await run(passC(dataDir, 'a', 'b') as PassDefinition<never>, 'c');

const { records, reruns } = joinFirstRun(dataDir, 'a', 'b', 'c');
let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failures += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail}`);
};
for (const { account, about, expect } of chosen) {
  console.log(`\n${account.id} (${about})`);
  const record = records.find((r) => r.accountId === account.id);
  check('every pass coded it', record !== undefined, reruns.filter((r) => r.accountId === account.id && !record).map((r) => `: ${r.reason}`).join(''));
  if (!record) continue;
  const passes = [record.coding.passA, record.coding.passB, record.coding.passC];
  check('no call was declined', passes.every((p) => p.declined === 0));
  const withheld = Object.values(record.withheld).flatMap((list) => list ?? []);
  check('nothing was withheld', withheld.length === 0, withheld.map((w) => `\n       ${w.what} (${w.why})`).join(''));
  for (const [name, holds] of expect) check(name, holds(record));
  for (const x of record.abuseAndAssault ?? []) console.log(`  abuse or assault: ${x.type}, ${x.completion}, ${x.lifeStage}, by ${x.by}, ${x.episodes.map((e) => e.when).join('/')}, "${x.words}"`);
  console.log(`  labels: ${[...record.episodes, ...record.encounters].map((x) => JSON.stringify(x.label)).join('; ')}`);
}
console.log(`\n${failures === 0 ? only ? `All checks passed, on ${only} alone.` : 'All checks passed.' : `${failures} checks failed.`}`);
process.exitCode = failures === 0 ? 0 : 1;
