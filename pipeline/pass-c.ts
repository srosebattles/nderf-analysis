// Pass C of the first run (DECISIONS.md, "How the coding runs"): doctrinal statements and every
// mention of Jesus. It is given the same coder's pass A episodes and pass B encounters, so that the
// joined record has one list of each. Each encounter is shown with its label and the categories
// of its identity claims, so the coder can link a title such as "the Lord" to the right being and
// knows which encounters carry a Jesus claim, each of which needs a linked mention.

import { readFileSync } from 'node:fs';
import type { ScrapedAccount } from '../derive/input.ts';
import { PassC, wireJsonSchema } from '../schema/first-run.ts';
import { locateQuotes } from './locate.ts';
import { episodesFrom, renderEpisodes } from './pass-b.ts';
import { NoInput, type PassDefinition } from './run-pass.ts';
import { answeringRun, codedFrom, manifestOf, staleInput } from './runs.ts';

const prompt = (name: string) => readFileSync(new URL(`../prompts/${name}`, import.meta.url), 'utf8');

/** The shared conventions, then the pass's own instructions, sent unchanged. */
export const PASS_C_PROMPT = `${prompt('common.md').trim()}\n\n${prompt('pass-c.md').trim()}\n`;

interface EpisodeRef { episodeId: string; label: string }
export interface EncounterRef { encounterId: string; label: string; categories: string[] }

/** The encounters a pass B run, or a list of runs (runs.ts), coded for an account, or null when it
 *  coded none for it. */
export function encountersFrom(dataDir: string, runId: string, accountId: string): EncounterRef[] | null {
  const found = codedFrom(dataDir, runId, accountId);
  if (!found?.coded) return null;
  const coded = found.coded as { encounters: { encounterId: string; label: string; identity: { category: string }[] }[] };
  return coded.encounters.map((e) => ({ encounterId: e.encounterId, label: e.label, categories: [...new Set(e.identity.map((c) => c.category))] }));
}

/** The encounter list as the coder sees it, under the neutral key. */
export function renderEncounters(encounters: readonly EncounterRef[], accountId: string, key: string): string {
  const lines = encounters.map((e) => `${key}${e.encounterId.slice(accountId.length)}: ${e.label} [${e.categories.join(', ')}]`);
  return `=== ENCOUNTERS (from an earlier pass: each being's ID, a label, and [who it was taken to be]) ===\n${lines.length ? lines.join('\n') : '(none)'}\n`;
}

/** Checks only the earlier passes' lists can answer: statements and mentions link to listed
 *  episodes and encounters, and every encounter with a Jesus claim has an affirmative mention of
 *  kind encounter linked to it. (Pass C's schema checks that a linked encounter is in the same
 *  episode, from its ID.) Then quotes become offsets. */
export function preparePassC(
  answer: unknown, account: ScrapedAccount, episodes: readonly EpisodeRef[], encounters: readonly EncounterRef[],
): { value: unknown; problems: string[] } {
  const problems: string[] = [];
  const episodeIds = new Set(episodes.map((e) => e.episodeId));
  const encounterIds = new Set(encounters.map((e) => e.encounterId));
  const a = answer as {
    doctrinalStatements?: { episodeId?: string | null; encounterId?: string | null }[];
    jesusMentions?: { kind?: string; refersTo?: string; polarity?: string; episodeId?: string | null; encounterId?: string | null }[];
    missingEncounters?: { episodeId?: string }[];
  };
  const episodeOk = (id: unknown, path: string) => {
    if (typeof id === 'string' && !episodeIds.has(id)) problems.push(`${path}: ${id} isn't one of the episodes listed; use one of them, or record the experience in missingEpisodes and leave this entry out`);
  };
  const encounterOk = (id: unknown, path: string) => {
    if (typeof id === 'string' && !encounterIds.has(id)) problems.push(`${path}: ${id} isn't one of the encounters listed; use one of them, or record the being in missingEncounters and leave this entry out`);
  };
  (a.doctrinalStatements ?? []).forEach((d, i) => {
    episodeOk(d.episodeId, `doctrinalStatements.${i}.episodeId`);
    encounterOk(d.encounterId, `doctrinalStatements.${i}.encounterId`);
  });
  (a.jesusMentions ?? []).forEach((m, i) => {
    episodeOk(m.episodeId, `jesusMentions.${i}.episodeId`);
    encounterOk(m.encounterId, `jesusMentions.${i}.encounterId`);
  });
  (a.missingEncounters ?? []).forEach((m, i) => episodeOk(m.episodeId, `missingEncounters.${i}.episodeId`));
  for (const e of encounters) {
    if (!e.categories.includes('jesus')) continue;
    const linked = (a.jesusMentions ?? []).some((m) => m.kind === 'encounter' && m.encounterId === e.encounterId && m.refersTo === 'jesus' && m.polarity === 'affirmative');
    if (!linked) problems.push(`jesusMentions: encounter ${e.encounterId} is listed as jesus, so it needs a mention of kind encounter, refersTo jesus, affirmative, linked to it`);
    const unsure = (a.jesusMentions ?? []).findIndex((m) => m.kind === 'encounter' && m.encounterId === e.encounterId && m.polarity !== 'affirmative');
    if (unsure >= 0) problems.push(`jesusMentions.${unsure}.polarity: encounter ${e.encounterId} is listed as jesus, so its mention is affirmative; the earlier pass's claim records any doubt`);
  }
  const located = locateQuotes(answer, account);
  return { value: located.value, problems: [...problems, ...located.problems] };
}

/** The encounters a page's pass B record found, if it found them in the episodes now given for that page.
 *  A rerun of some pages leaves the others usable (runs.ts, staleInput). */
function checkInputs(dataDir: string, episodesRunId: string, encountersRunId: string, accountId: string): void {
  const runId = answeringRun(dataDir, encountersRunId, accountId);
  if (runId === null) throw new NoInput(`no pass B run in ${encountersRunId} attempted it`);
  const held = manifestOf(dataDir, runId);
  if (held.pass !== 'pass-b') throw new Error(`${runId} is a ${held.pass} run, not pass B`);
  const stale = staleInput(dataDir, held.inputs?.episodesFrom, episodesRunId, accountId, 'episodes');
  if (stale) throw new NoInput(`its pass B record in ${runId} is out of date: ${stale}`);
}

/** Pass C, given the pass A run whose episodes, and the pass B run whose encounters, it links to. */
export function passC(dataDir: string, episodesRunId: string, encountersRunId: string): PassDefinition<PassC> {
  const lists = (account: ScrapedAccount) => {
    checkInputs(dataDir, episodesRunId, encountersRunId, account.id);
    const episodes = episodesFrom(dataDir, episodesRunId, account.id);
    if (!episodes) throw new NoInput(`pass A run ${episodesRunId} has no coded record for ${account.id}`);
    const encounters = encountersFrom(dataDir, encountersRunId, account.id);
    if (!encounters) throw new NoInput(`pass B run ${encountersRunId} has no coded record for ${account.id}`);
    return { episodes, encounters };
  };
  return {
    id: 'pass-c',
    version: '0.3-draft',
    systemPrompt: PASS_C_PROMPT,
    schema: PassC,
    jsonSchema: wireJsonSchema(PassC),
    context: (account, key) => {
      const { episodes, encounters } = lists(account);
      return `${renderEpisodes(episodes, account.id, key)}\n${renderEncounters(encounters, account.id, key)}`;
    },
    inputs: { episodesFrom: episodesRunId, encountersFrom: encountersRunId },
    prepare: (answer, account) => {
      const { episodes, encounters } = lists(account);
      return preparePassC(answer, account, episodes, encounters);
    },
  };
}
