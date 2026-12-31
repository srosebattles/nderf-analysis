// Reads the private data repository: the scraper's parsed accounts and the search site's raw
// listing. Nothing here interprets them, with one exception: text the scraper left apart is joined to
// the narrative, so every reader sees the whole page (withUnattachedText).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ScrapedAccount, SearchEntry } from './input.ts';

/** Joins text the scraper found under a heading of its own, tied to no question (`other_text`), after
 *  its part's narrative, each piece under its heading. On seven accounts this holds some
 *  or nearly all of the person's own words, which no code read before December 31, 2026. The heading
 *  is kept because on some pages it is itself a sentence of the account. Every other account comes back
 *  unchanged, and text already in a narrative keeps its place, so evidence offsets still hold. */
export function withUnattachedText(account: ScrapedAccount): ScrapedAccount {
  if (!account.parts.some((p) => p.other_text?.length)) return account;
  return {
    ...account,
    parts: account.parts.map((p) => {
      if (!p.other_text?.length) return p;
      const pieces = p.other_text.map((o) => [o.section ?? '', o.text].filter((s) => s.trim() !== '').join('\n'));
      return { ...p, narrative: [p.narrative, ...pieces].filter((s) => s.trim() !== '').join('\n\n'), other_text: [] };
    }),
  };
}

export function readAccounts(dataDir: string): ScrapedAccount[] {
  const dir = join(dataDir, 'accounts');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter((line) => line.trim() !== '').map((line) => withUnattachedText(JSON.parse(line) as ScrapedAccount)));
}

/** The search site's listing as the crawler saved it, page by page. */
export function readSearchListing(dataDir: string): SearchEntry[] {
  const dir = join(dataDir, 'raw', 'search.nderf.org', 'api', 'listing');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { results?: SearchEntry[] }).results ?? []);
}
