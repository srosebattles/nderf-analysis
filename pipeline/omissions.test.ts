import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EpisodeRuleInput } from '../resolve/area1.ts';
import { tickedBoxes } from './omissions.ts';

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
