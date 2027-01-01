// Checks a joined first run for anything the coder may have left out (pipeline/omissions.ts):
//
//   npm run check:omissions -- <path to nderf-raw-data> --records <name> [--against <name>] [--derived accounts]
//
// Reads <data>/first-run/<name>.jsonl and <name>.reruns.json (npm run join) and
// <data>/derived/<practice or accounts>.jsonl, and searches the coded pages' own text for words for abuse
// and assault. It prints: pages the model declined, or that have no
// record for another reason; calls declined before one was accepted; pages where a pass says it
// withheld something; pages where the questionnaire's suicide or overdose box is ticked and the
// coder recorded neither; and pages with words such as "molested" where the coder recorded no such event.
// With --against, the other coder's joined run, it also lists the pages where only one of the two recorded
// something sensitive. It prints account IDs and counts, never account text, and changes nothing.
//
// --derived names the derived file: practice (the default) for a practice run, accounts for a run of the
// whole archive. Every page the run covered must be in it, or the check stops before counting anything.
//
// It searches only pages a run has coded, and until the codebook is frozen only practice pages, so it
// can't show anything about accounts that are meant to stay unread.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readAccounts } from '../derive/load.ts';
import type { Rerun, WithheldPage } from '../pipeline/join.ts';
import { abuseWordPages, sensitiveDifferences, tickedBoxes, withoutDerived } from '../pipeline/omissions.ts';
import { type DerivedRecord, SCHEMA_VERSION } from '../schema/codebook-schema.ts';
import type { FirstRunRecord } from '../schema/first-run.ts';

const argv = process.argv.slice(2);
const value = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const [dataDir] = argv;
const name = value('records');
if (!dataDir || !name) {
  console.error('usage: npm run check:omissions -- <data> --records <name> [--against <name>] [--derived practice|accounts]');
  process.exit(1);
}
const lines = <T>(file: string) => readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T);
const records = lines<FirstRunRecord>(join(dataDir, 'first-run', `${name}.jsonl`));
const rerunsFile = join(dataDir, 'first-run', `${name}.reruns.json`);
const held = existsSync(rerunsFile) ? (JSON.parse(readFileSync(rerunsFile, 'utf8')) as { reruns: Rerun[]; withheld?: WithheldPage[] }) : { reruns: [] };
const derived = lines<DerivedRecord>(join(dataDir, 'derived', `${value('derived') ?? 'practice'}.jsonl`));

const covered = [...new Set([...records.map((r) => r.accountId), ...held.reruns.map((r) => r.accountId)])];
if (SCHEMA_VERSION.endsWith('-draft')) {
  const practice = JSON.parse(readFileSync(new URL('../samples/practice.json', import.meta.url), 'utf8')) as { rounds: { ids: string[] }[] };
  const ids = new Set(practice.rounds.flatMap((r) => r.ids));
  const others = covered.filter((id) => !ids.has(id)).length;
  if (others > 0) {
    console.error(`${others} of these pages aren't practice pages, and the codebook isn't frozen (${SCHEMA_VERSION}): not searched.`);
    process.exit(1);
  }
}

const missing = withoutDerived(covered, derived);
if (missing.length > 0) {
  console.error(`${missing.length} of the ${covered.length} pages this run covered aren't in derived/${value('derived') ?? 'practice'}.jsonl, so their questionnaire boxes can't be read. For a run of the whole archive, use --derived accounts.`);
  for (const id of missing.slice(0, 10)) console.error(`  ${id}`);
  process.exit(1);
}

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

const wanted = new Set(covered);
const accounts = new Map(readAccounts(dataDir).filter((a) => wanted.has(a.id)).map((a) => [a.id, a]));
const pages = abuseWordPages(records, absent.map((r) => r.accountId), accounts);
for (const [kind, label] of [['sexual', 'Words for sexual violence'], ['any', 'Other words for abuse or assault']] as const) {
  const own = pages.filter((p) => p.kind === kind);
  const count = (outcome: string) => own.filter((p) => p.outcome === outcome).length;
  console.log(`\n${label}: ${own.length} pages (${count('coded')} also coded, ${count('not_coded')} not coded, ${count('not_joined')} with no record, ${count('not_asked')} from a prompt that didn't ask)`);
  for (const p of own.filter((x) => x.outcome !== 'coded')) console.log(`  ${p.accountId}, ${p.words} found: ${p.outcome === 'not_coded' ? 'not coded; read the page' : p.outcome === 'not_joined' ? 'no record' : 'not asked'}`);
}

const against = value('against');
if (against) {
  console.log(`\nCompared with ${against}, on the pages both coded:`);
  for (const d of sensitiveDifferences(records, lines<FirstRunRecord>(join(dataDir, 'first-run', `${against}.jsonl`)))) {
    console.log(`  ${d.kind}: both ${d.both}, only ${name} ${d.onlyFirst.length}, only ${against} ${d.onlySecond.length}`);
    for (const id of d.onlyFirst) console.log(`    ${id}: only ${name}`);
    for (const id of d.onlySecond) console.log(`    ${id}: only ${against}`);
  }
}
