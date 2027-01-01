import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EpisodeRuleInput } from '../resolve/area1.ts';
import type { ScrapedAccount } from '../derive/input.ts';
import { abuseWordPages, abuseWords, sensitiveDifferences, tickedBoxes, withoutDerived } from './omissions.ts';

// Invented records, with only the fields the check reads.
const ID = '1example_x_nde';
const record = (circumstance: object, questionnaireRefersTo = 'this_episode') => ({
  accountId: ID, parts: [{ index: 0, relation: 'sole', episodeIds: [`${ID}#1`] }], conditions: [],
  episodes: [{ episodeId: `${ID}#1`, questionnaireRefersTo, circumstance: { overdose: null, suicideAttempt: false, ...circumstance } }],
}) as unknown as EpisodeRuleInput;
const derived = (causes: string[]) => [{ accountId: ID, parts: [{ index: 0, lifeThreat: { status: 'present', value: { answer: 'yes', causes, severity: null }, evidence: [] } }] }] as never;
const outcomes = (r: EpisodeRuleInput[], causes: string[], notJoined: string[] = []) => tickedBoxes(r, notJoined, derived(causes)).map((b) => [b.cause, b.outcome]);

test('a ticked suicide or overdose box the coder recorded nothing for is listed', () => {
  assert.deepEqual(outcomes([record({ suicideAttempt: true })], ['Suicide attempt', 'Drug or medication overdose']), [['suicide_attempt', 'coded'], ['overdose', 'not_coded']]);
  assert.deepEqual(outcomes([record({ overdose: 'unclear' })], ['Drug or medication overdose']), [['overdose', 'coded']]);
  // The code counts only on the episode those answers describe.
  assert.deepEqual(outcomes([record({ suicideAttempt: true }, 'another_episode')], ['Suicide attempt']), [['suicide_attempt', 'not_coded']]);
  assert.deepEqual(outcomes([record({})], ['Accident']), []);
});

test('a page with no record is counted only when the run covered it', () => {
  assert.deepEqual(outcomes([], ['Suicide attempt'], [ID]), [['suicide_attempt', 'not_joined']]);
  assert.deepEqual(outcomes([], ['Suicide attempt']), []);
});

const page = (narrative: string, answer = ''): ScrapedAccount => ({
  id: ID, sha256: null,
  parts: [{ heading: null, background: {}, narrative, qa: [{ section: null, question: 'Were you ever raped?', response: answer, answer: null, comment: null }] }],
});

test('the words for abuse and assault: whole words, in the person\'s text only', () => {
  assert.deepEqual(abuseWords(page('The rapeseed field, a panic attack, and a drug abuse clinic.')), { sexual: 0, any: 0 }); // nor NDERF's question
  assert.deepEqual(abuseWords(page('She was verbally abusive, and there was emotional abuse.')), { sexual: 0, any: 0 }); // not recorded, so not looked for
  assert.deepEqual(abuseWords(page('A cousin molested me.', 'Raped, at the ferry.')), { sexual: 2, any: 0 });
  assert.deepEqual(abuseWords(page('He was sexually\nabusive; it was physical and verbal abuse at knifepoint.')), { sexual: 1, any: 3 });
});

test('a page with the words and no matching entry is listed', () => {
  const outcome = (entries: object[] | null, narrative: string) => abuseWordPages([{ accountId: ID, abuseAndAssault: entries as never }], [], new Map([[ID, page(narrative)]])).map((p) => [p.kind, p.outcome]);
  assert.deepEqual(outcome([], 'A cousin molested me.'), [['sexual', 'not_coded']]);
  assert.deepEqual(outcome([{ type: 'physical' }], 'A cousin molested me.'), [['sexual', 'not_coded']]); // the wrong kind of entry
  assert.deepEqual(outcome([{ type: 'sexual' }], 'A cousin molested me.'), [['sexual', 'coded']]);
  assert.deepEqual(outcome([{ type: 'physical' }], 'I was mugged by the canal.'), [['any', 'coded']]);
  assert.deepEqual(outcome(null, 'I was mugged by the canal.'), [['any', 'not_asked']]);
  assert.deepEqual(outcome([], 'The canal was calm.'), []);
  assert.deepEqual(abuseWordPages([], [ID], new Map([[ID, page('I was mugged by the canal.')]])).map((p) => p.outcome), ['not_joined']);
});

test('two coders: what only one of them recorded is listed, on accounts both coded', () => {
  const coded = (accountId: string, over: object = {}) => ({ accountId, conditions: [], longingToReturn: [], abuseAndAssault: [], episodes: [{ circumstance: { overdose: null, suicideAttempt: false, ...over } }] }) as never;
  const found = sensitiveDifferences([coded('a', { suicideAttempt: true }), coded('b', { suicideAttempt: true }), coded('c', { suicideAttempt: true })], [coded('a', { suicideAttempt: true }), coded('b', { overdose: 'unclear' })]);
  assert.deepEqual(found.find((f) => f.kind === 'suicide attempt'), { kind: 'suicide attempt', both: 1, onlyFirst: ['b'], onlySecond: [] });
  assert.deepEqual(found.find((f) => f.kind === 'overdose')?.onlySecond, ['b']);
});

test('a covered page with no derived record is reported, not skipped', () => {
  assert.deepEqual(withoutDerived(['a', 'b'], [{ accountId: 'a' }]), ['b']);
  assert.deepEqual(withoutDerived(['a'], [{ accountId: 'a' }, { accountId: 'c' }]), []);
});
