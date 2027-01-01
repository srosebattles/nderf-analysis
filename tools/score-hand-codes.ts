// Compares hand codes with each model's, or with another person's, once the hand-coding is done:
//
//   npm run score:hand-codes -- <path to nderf-raw-data> --sample practice --records <joined run> [--records <joined run>]
//   npm run score:hand-codes -- <path to nderf-raw-data> --sample holdout --against author-again
//
// On practice pages it compares whichever pages are finished. On the holdout and the reserve it refuses
// until every page is. Every page it compares is locked first, so no answer can change after another
// coder's has been seen. Pages are given by number, as the hand-coding page numbers them.
//
// Prints experience labels, which describe accounts, so its output stays private.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DerivedEpisodeInput } from '../resolve/area1.ts';
import type { DerivedReligionInput } from '../resolve/area2.ts';
import type { FirstRunRecord } from '../schema/first-run.ts';
import { checkMayOpen, idsOf, isSample } from './hand-code/samples.ts';
import { factsFromHand, factsFromRecord, type PageFacts, type Pair, type Ratio, score } from './hand-code/score.ts';
import { Refused, Store } from './hand-code/store.ts';

const argv = process.argv.slice(2);
const values = (name: string) => argv.flatMap((a, i) => (a === `--${name}` ? [argv[i + 1]] : []));
const [dataDir] = argv;
const sample = values('sample')[0];
const coder = values('coder')[0] ?? 'author';
const records = values('records');
const against = values('against');
if (!dataDir || !isSample(sample) || records.length + against.length === 0) {
  console.error('usage: npm run score:hand-codes -- <data> --sample practice|holdout|reserve [--coder author] --records <joined run> | --against <coder>');
  process.exit(1);
}

const jsonl = <T>(path: string) => {
  if (!existsSync(path)) throw new Refused(`${path} doesn't exist yet.`);
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T & { accountId: string });
};
const percent = (x: number) => `${Math.round(x * 100)}%`;
const show = (r: Ratio | null) => (r ? `${r.k} of ${r.n} (${percent(r.k / r.n)}, 95% interval ${percent(r.low)} to ${percent(r.high)})` : 'none to judge by');

try {
  checkMayOpen(sample, { dataDir, coder });
  const ids = idsOf(sample);
  const store = new Store({ dataDir, coder, sample, ids });
  let finished = store.all().filter((p) => p.doneAt);
  if (finished.length === 0) throw new Refused('No pages are finished yet.');
  if (sample !== 'practice' && records.length > 0 && finished.length < ids.length) {
    throw new Refused(`The ${sample} is compared only when every page is finished: ${finished.length} of ${ids.length} are.`);
  }

  // Everything is read before anything is locked, so a wrong name doesn't lock a page for nothing.
  const sources: { name: string; facts: Map<string, PageFacts> }[] = records.map((name) => {
    const derived = new Map(jsonl<DerivedEpisodeInput & DerivedReligionInput>(join(dataDir, 'derived', sample === 'practice' ? 'practice.jsonl' : 'accounts.jsonl')).map((d) => [d.accountId, d]));
    const joined = jsonl<FirstRunRecord>(join(dataDir, 'first-run', `${name}.jsonl`)).filter((r) => ids.includes(r.accountId));
    return { name, facts: new Map(joined.map((r) => [r.accountId, factsFromRecord(r, derived.get(r.accountId)!)])) };
  });
  for (const other of against) {
    const theirs = new Store({ dataDir, coder: other, sample, ids });
    const done = theirs.all().filter((p) => p.doneAt && finished.some((f) => f.page === p.page));
    if (done.length === 0) throw new Refused(`${coder} and ${other} haven't both finished any page.`);
    sources.push({ name: other, facts: new Map(done.map((p) => [theirs.lock(p).accountId, factsFromHand(p)])) });
  }
  finished = finished.filter((p) => sources.some((s) => s.facts.has(p.accountId))).map((p) => store.lock(p));
  console.log(`${finished.length} pages compared, and now locked.`);

  for (const { name, facts } of sources) {
    const pairs: Pair[] = finished.flatMap((p) => { const other = facts.get(p.accountId); return other ? [{ page: p.page, reference: factsFromHand(p), other }] : []; });
    const result = score(pairs);
    console.log(`\n${coder} and ${name}: ${result.pages} pages${finished.length > result.pages ? `; ${finished.length - result.pages} have no record from ${name}` : ''}`);
    for (const a of result.agreements) {
      console.log(`\n  ${a.name}: same on ${show(a.agree)}; kappa ${a.kappa === null ? 'can\'t be calculated' : a.kappa.toFixed(2)}`);
      for (const d of a.apart) console.log(`    page ${d.page}\n      ${coder}: ${d.reference}\n      ${name}: ${d.other}`);
    }
    console.log('');
    for (const d of result.detections) {
      if (!d.found && !d.accepted) continue;
      console.log(`  ${d.name}\n    found ${show(d.found)}\n    right ${show(d.accepted)}`);
      if (d.missed.length) console.log(`    only ${coder}: page ${d.missed.join(', ')}`);
      if (d.extra.length) console.log(`    only ${name}: page ${d.extra.join(', ')}`);
    }
  }
  const unsure = finished.flatMap((p) => Object.entries(p.codes.unsure).filter(([, note]) => note !== null).map(([q, note]) => `  page ${p.page}, ${q}${note ? `: ${note}` : ''}`));
  if (unsure.length) console.log(`\nMarked as unsure by ${coder}:\n${unsure.join('\n')}`);
} catch (e) {
  if (!(e instanceof Refused)) throw e;
  console.error(e.message);
  process.exit(1);
}
