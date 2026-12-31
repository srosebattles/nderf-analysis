// Checks a joined first run for anything the coder may have left out (pipeline/omissions.ts):
//
//   npm run check:omissions -- <path to nderf-raw-data> --records <name> [--derived practice]
//
// Reads <data>/first-run/<name>.jsonl and <name>.reruns.json (npm run join) and
// <data>/derived/<practice or accounts>.jsonl, and prints: pages the model declined, or that have no
// record for another reason; calls declined before one was accepted; pages where a pass says it
// withheld something; and pages where the questionnaire's suicide or overdose box is ticked and the
// coder recorded neither. It prints account IDs and counts, never account text, and changes nothing.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rerun, WithheldPage } from '../pipeline/join.ts';
import { tickedBoxes } from '../pipeline/omissions.ts';
import type { DerivedRecord } from '../schema/codebook-schema.ts';
import type { FirstRunRecord } from '../schema/first-run.ts';

const argv = process.argv.slice(2);
const value = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const [dataDir] = argv;
const name = value('records');
if (!dataDir || !name) {
  console.error('usage: npm run check:omissions -- <data> --records <name> [--derived practice|accounts]');
  process.exit(1);
}
const lines = <T>(file: string) => readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T);
const records = lines<FirstRunRecord>(join(dataDir, 'first-run', `${name}.jsonl`));
const rerunsFile = join(dataDir, 'first-run', `${name}.reruns.json`);
const held = existsSync(rerunsFile) ? (JSON.parse(readFileSync(rerunsFile, 'utf8')) as { reruns: Rerun[]; withheld?: WithheldPage[] }) : { reruns: [] };
const derived = lines<DerivedRecord>(join(dataDir, 'derived', `${value('derived') ?? 'practice'}.jsonl`));

const list = (title: string, items: string[]) => {
  console.log(`\n${title}: ${items.length}`);
  for (const i of items) console.log(`  ${i}`);
};
console.log(`${records.length} joined records`);
const joined = new Set(records.map((r) => r.accountId));
const absent = held.reruns.filter((r) => !joined.has(r.accountId));
list('Pages the model declined', absent.filter((r) => r.kind === 'declined').map((r) => `${r.accountId}: ${r.reason}`));
list('Pages with no record for another reason', absent.filter((r) => r.kind !== 'declined').map((r) => `${r.accountId}: ${r.reason}`));
const passes = ['passA', 'passB', 'passC'] as const;
list('Joined pages where a call was declined before one was accepted', records.flatMap((r) => passes.filter((p) => (r.coding[p].declined ?? 0) > 0).map((p) => `${r.accountId}: ${p}`)));
list('Pages where a pass says it withheld something', records.flatMap((r) => passes.filter((p) => (r.withheld?.[p]?.length ?? 0) > 0).map((p) => `${r.accountId}: ${p}, ${r.withheld[p]!.length}`)));
const unasked = records.filter((r) => passes.some((p) => (r.withheld?.[p] ?? null) === null)).length;
if (unasked > 0) console.log(`  (${unasked} records come from prompts that didn't ask)`);

const boxes = tickedBoxes(records, absent.map((r) => r.accountId), derived);
for (const [cause, label] of [['suicide_attempt', 'Suicide attempt'], ['overdose', 'Overdose']] as const) {
  const own = boxes.filter((b) => b.cause === cause);
  const count = (outcome: string) => own.filter((b) => b.outcome === outcome).length;
  console.log(`\n${label} box ticked: ${own.length} (${count('coded')} also coded, ${count('not_coded')} not coded, ${count('not_joined')} on pages with no record)`);
  for (const b of own.filter((x) => x.outcome !== 'coded')) console.log(`  ${b.accountId}, part ${b.part}: ${b.outcome === 'not_coded' ? 'not coded; read the page' : 'no record'}`);
}
