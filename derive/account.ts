// One derived record per account (codebook-schema.ts, DerivedRecord), by rule and with no model:
// the questionnaire, dates, NDERF's editorial layer, and the claims in NDERF's tags, for every
// part. The Jesus keyword counts are left null unless `countKeywords` is set; they, and area 4's
// word-rule counts, run only after the codebook is frozen.

import { DerivedRecord, type Lengths } from '../schema/codebook-schema.ts';
import { deriveBackground, derivePosting } from './dates.ts';
import { deriveEditorial, deriveTagClaims } from './editorial.ts';
import type { ScrapedAccount, SearchEntry } from './input.ts';
import { keywordHitsOf } from './keywords.ts';
import { deriveQuestionnaire } from './questionnaire.ts';
import { searchSiteCountryClaims } from './search-site.ts';

/** Bumped whenever a rule here changes what a record holds. */
export const DERIVE_VERSION = '0.1';

/** Where the account's text came from, read from its page address. */
export function textSourceOf(url: string | undefined): DerivedRecord['textSource'] {
  const host = (url ?? '').replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
  return host === 'www.nderf.org' || host === 'nderf.org' ? 'archive' : host === 'search.nderf.org' ? 'search_app' : 'unknown';
}

const sum = (lengths: Lengths[]): Lengths => ({
  narrativeWords: lengths.reduce((n, l) => n + l.narrativeWords, 0),
  questionnaireFreeTextWords: lengths.reduce((n, l) => n + l.questionnaireFreeTextWords, 0),
  totalWords: lengths.reduce((n, l) => n + l.totalWords, 0),
});

export interface DeriveOptions {
  deriveVersion?: string;
  /** Count the Jesus keywords (derive/keywords.ts). Only the full run after the freeze sets it. */
  countKeywords?: boolean;
}

/** `entry` is the account's search-site entry, if matchSearchEntries found one. The record is
 *  validated against the schema; a record that fails throws. */
export function deriveAccount(account: ScrapedAccount, entry: SearchEntry | null = null, opts: DeriveOptions = {}): DerivedRecord {
  const { deriveVersion = DERIVE_VERSION, countKeywords = false } = opts;
  const quickFacts = account.quick_facts ?? null;
  const posting = derivePosting(account.posted_dates ?? [], account.fetched_at ?? null, quickFacts);
  const parts = account.parts.map((part, index) => {
    const { questionnaire, lifeThreat, beingItems, provenanceItems, contentItems, religionField, lengths } = deriveQuestionnaire(part, index, posting.firstPosted);
    // Quick facts are the search-app page's own, so they stand in only for its first part.
    const { backgroundDate, gender } = deriveBackground(part, posting.firstPosted, index === 0 ? quickFacts : null);
    const jesusKeywordHits = countKeywords ? keywordHitsOf(part) : null;
    return { index, questionnaire, lifeThreat, beingItems, provenanceItems, contentItems, jesusKeywordHits, backgroundDate, gender, religionField, lengths };
  });
  const tags = deriveTagClaims(account);
  return DerivedRecord.parse({
    accountId: account.id,
    sourceSha256: account.sha256,
    deriveVersion,
    textSource: textSourceOf(account.url),
    nderf: deriveEditorial(account, entry),
    posting,
    parts,
    tagClaims: { countries: [...tags.countries, ...searchSiteCountryClaims(account, entry)], language: tags.language },
    lengths: sum(parts.map((p) => p.lengths)),
  });
}
