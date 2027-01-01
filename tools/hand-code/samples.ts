// Which pages can be opened for hand-coding, and when. The holdout and the reserve are unread pages, and
// opening them too early would spoil the check they exist for.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PASS_A } from '../../pipeline/pass-a.ts';
import { SCHEMA_VERSION } from '../../schema/codebook-schema.ts';
import { HAND_CODE_VERSION } from '../../schema/hand-code.ts';
import { Refused, Store } from './store.ts';

export const SAMPLES = ['practice', 'holdout', 'reserve'] as const;
export type Sample = (typeof SAMPLES)[number];
export const isSample = (s: string | undefined): s is Sample => SAMPLES.includes(s as Sample);

export function idsOf(sample: Sample): string[] {
  const file = JSON.parse(readFileSync(new URL(`../../samples/${sample}.json`, import.meta.url), 'utf8')) as { ids?: string[]; rounds?: { ids: string[] }[] };
  return file.ids ?? file.rounds!.flatMap((r) => r.ids);
}

export interface Gate { dataDir: string; coder: string; registration?: string; versions?: readonly string[] }

/** Throws unless the sample may be read now. */
export function checkMayOpen(sample: Sample, { dataDir, coder, registration, versions = [SCHEMA_VERSION, PASS_A.version, HAND_CODE_VERSION] }: Gate): void {
  if (sample === 'practice') return;
  if (versions.some((v) => v.endsWith('-draft'))) {
    throw new Refused(`The ${sample} stays unread until the codebook and prompts are frozen, and they are still drafts.`);
  }
  const record = join(dataDir, 'hand-codes', 'registration.json');
  if (!existsSync(record)) {
    if (!registration || !/^https:\/\/(osf\.io|doi\.org)\/\S+$/.test(registration)) {
      throw new Refused(`The ${sample} stays unread until the registration is filed. The first time, add its link: --registration https://osf.io/...`);
    }
    mkdirSync(join(dataDir, 'hand-codes'), { recursive: true });
    writeFileSync(record, `${JSON.stringify({ registration, firstOpened: new Date().toISOString() }, null, 2)}\n`);
  }
  if (sample === 'reserve') {
    const holdout = idsOf('holdout');
    const compared = new Store({ dataDir, coder, sample: 'holdout', ids: holdout }).all().filter((p) => p.comparedAt).length;
    if (compared < holdout.length) throw new Refused('The reserve is used only if the holdout check fails, and the holdout hasn\'t been compared yet.');
  }
}
