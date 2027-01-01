import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { joinFirstRun } from './join.ts';

// Invented records, as the runs store them (quotes already turned into offsets).
const ID = '1example_x_nde';
const evidence = [{ source: { kind: 'narrative', part: 0 }, span: [0, 10], basis: 'explicit' }];
const episode = (n: number) => ({
  episodeId: `${ID}#${n}`, label: `episode ${n}`,
  reporter: { role: 'experiencer', relationship: null, assistance: null, evidence: [] },
  questionnaireRefersTo: 'this_episode', recurrent: false, textDate: { status: 'not_stated' },
  child: { value: 'unclear', evidence: [] }, age: { status: 'not_stated' },
  circumstance: {
    context: 'illness_or_injury', inducer: 'none', overdose: null, suicideAttempt: false, psychoactiveMedicationAtOnset: false,
    closeness: 'unclear', cardiacArrest: { reported: false, basis: null }, timing: 'during', evidence,
  },
  psychiatricMedication: [], describesExperience: 'yes', experienceToldIn: { narrative: true, questionnaire: false },
  tone: 'neutral_or_unclear', experiencerLabels: [], surroundingsAlive: { value: false, words: null, evidence: [] },
});
const PASS_A = {
  parts: [{ index: 0, relation: 'sole', episodeIds: [`${ID}#1`] }],
  episodes: [episode(1)],
  nonExperiencerText: [], textClaims: { countries: [], language: null },
  background: { religionStatements: [], heritageStatements: [] }, conditions: [],
  provenance: { exposures: [], priorDevotion: [], memory: [], priorTellings: [], tellingVaries: [], reactions: [], disclaimers: [], naturalExplanations: [], predispositions: [], influenceStatements: [] },
  longingToReturn: [], abuseAndAssault: [], withheld: [],
};
const encounter = (episodeId = `${ID}#1`) => ({
  encounterId: `${episodeId}/e1`, episodeId, sameBeingAs: null, label: 'the woman at the rail',
  perceivedBy: ['seen'], presence: 'part_of_experience', count: { kind: 'individual', n: null },
  identity: [{
    words: ['a tall woman'], category: 'unrecognized_human', name: null, suggestedSubcategory: null, tie: null,
    when: 'not_stated', how: ['not_stated'], certainty: 'asserted', hedgedElsewhere: false, evidence,
  }],
  familiarity: { value: 'not_stated', words: null, evidence: [] }, vital: null, apparentSex: 'female', imageComparisons: [], evidence,
});

const PASS_C = { doctrinalStatements: [], jesusMentions: [], missingEncounters: [], missingEpisodes: [], withheld: [] };
const jesusMention = (encounterId = `${ID}#1/e1`) => ({
  words: 'Jesus', refersTo: 'jesus', kind: 'encounter', encounterId, doctrineId: null, episodeId: `${ID}#1`, when: 'during',
  polarity: 'affirmative', evidence,
});

function setUp(passB: object | null, episodesFrom = 'a1', passC: object | null = PASS_C, cInputs: object = { episodesFrom: 'a1', encountersFrom: 'b1' }) {
  const data = mkdtempSync(join(tmpdir(), 'join-test-'));
  const run = (id: string, pass: string, coded: object | null, inputs: object) => {
    const dir = join(data, 'llm-raw', id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ pass, passVersion: '0.1', model: 'model-x', effort: 'high', inputs, accounts: [ID] }));
    writeFileSync(join(dir, 'log.jsonl'), JSON.stringify({ accountId: ID, ok: coded !== null, claudeCodeVersion: '9.9.9', truncated: [] }) + '\n');
    if (coded) writeFileSync(join(dir, `${ID}.coded.json`), JSON.stringify(coded));
  };
  run('a1', 'pass-a', PASS_A, {});
  run('b1', 'pass-b', passB, { episodesFrom });
  run('c1', 'pass-c', passC, cInputs);
  return data;
}
const joined = (data: string) => joinFirstRun(data, 'a1', 'b1', 'c1');

test('passes A to C join into one record, with what coded each', () => {
  const { records, reruns } = joined(setUp({ encounters: [encounter()], missingEpisodes: [], withheld: [] }));
  assert.deepEqual(reruns, []);
  assert.equal(records.length, 1);
  assert.equal(records[0].encounters[0].episodeId, `${ID}#1`);
  assert.deepEqual(records[0].coding.passB, { runId: 'b1', passVersion: '0.1', model: 'model-x', effort: 'high', toolVersion: '9.9.9', truncated: [], declined: null });
  assert.equal(records[0].coding.passC.runId, 'c1');
  assert.deepEqual([records[0].needsPassARerun, records[0].needsPassBRerun], [false, false]);
});

test('a later pass run on another run\'s episodes or encounters is refused', () => {
  assert.throws(() => joined(setUp({ encounters: [], missingEpisodes: [], withheld: [] }, 'a0')), /took its episodes from a0/);
  assert.throws(() => joined(setUp({ encounters: [], missingEpisodes: [], withheld: [] }, 'a1', PASS_C, { episodesFrom: 'a1', encountersFrom: 'b0' })), /pass C record in c1 is out of date: it took its encounters from b0/);
});

test('a page missing a pass, or failing the links, is listed for a rerun, not joined', () => {
  const missing = joined(setUp(null));
  assert.deepEqual([missing.records.length, missing.reruns[0].pass], [0, 'pass-b']);
  const missingC = joined(setUp({ encounters: [], missingEpisodes: [], withheld: [] }, 'a1', null));
  assert.deepEqual([missingC.records.length, missingC.reruns[0].pass], [0, 'pass-c']);
  const unlinked = joined(setUp({ encounters: [encounter(`${ID}#7`)], missingEpisodes: [], withheld: [] }));
  assert.equal(unlinked.records.length, 0);
  assert.match(unlinked.reruns[0].reason, /doesn't have/);
  // A Jesus claim in pass B with no linked mention in pass C fails pass C's link.
  const jesus = { ...encounter(), identity: [{ ...encounter().identity[0], category: 'jesus', words: ['Jesus'] }] };
  const noMention = joined(setUp({ encounters: [jesus], missingEpisodes: [], withheld: [] }));
  assert.deepEqual([noMention.records.length, noMention.reruns[0].pass], [0, 'pass-c']);
  assert.match(noMention.reruns[0].reason, /needs an affirmative mention/);
  assert.equal(joined(setUp({ encounters: [jesus], missingEpisodes: [], withheld: [] }, 'a1', { ...PASS_C, jesusMentions: [jesusMention()] })).records.length, 1);
  // A statement conveyed by a being pass B doesn't have.
  const statement = {
    doctrineId: `${ID}/d1`, doctrine: 'reincarnation', words: 'many lifetimes', stance: 'affirms', certainty: 'asserted',
    source: 'conveyed_by_being', episodeId: `${ID}#1`, encounterId: `${ID}#1/e4`, hellQualities: [], evidence,
  };
  const ghost = joined(setUp({ encounters: [encounter()], missingEpisodes: [], withheld: [] }, 'a1', { ...PASS_C, doctrinalStatements: [statement] }));
  assert.deepEqual([ghost.records.length, ghost.reruns[0].pass], [0, 'pass-c']);
});

test('a page a pass never coded is listed with the reason, and a refusal is marked as one', () => {
  const data = setUp(null);
  const log = (line: object) => writeFileSync(join(data, 'llm-raw', 'b1', 'log.jsonl'), JSON.stringify({ accountId: ID, ok: false, claudeCodeVersion: '9.9.9', truncated: [], ...line }) + '\n');
  log({ attempts: 2, declined: 2, problem: 'the model declined' });
  assert.deepEqual(joined(data).reruns, [{ accountId: ID, pass: 'pass-b', kind: 'declined', reason: 'no coded pass B record from b1: the model declined (2 calls, 2 declined)' }]);
  log({ attempts: 2, declined: 0, problem: 'invalid: 1 problem(s)' });
  assert.deepEqual(joined(data).reruns.map((r) => [r.kind, r.reason]), [['uncoded', 'no coded pass B record from b1: invalid: 1 problem(s) (2 calls)']]);
  writeFileSync(join(data, 'llm-raw', 'b1', 'log.jsonl'), '');
  assert.match(joined(data).reruns[0].reason, /no pass B run attempted it/);
});

test('what a pass says it withheld is joined and listed; a run that was never asked is null, not empty', () => {
  const entry = { what: 'what the brother said', place: { kind: 'narrative', part: 0 }, why: 'it seemed private' };
  const told = joined(setUp({ encounters: [], missingEpisodes: [], withheld: [entry] }));
  assert.deepEqual(told.withheld, [{ accountId: ID, pass: 'pass-b', entries: 1 }]);
  assert.deepEqual(told.records[0].withheld, { passA: [], passB: [entry], passC: [] });
  const old = joined(setUp({ encounters: [], missingEpisodes: [] }));
  assert.deepEqual(told.records[0].abuseAndAssault, []);
  assert.equal(old.records[0].withheld.passB, null);
  assert.deepEqual(old.withheld, []);
});

test('what a later pass found missing is joined, flagged, and listed for the earlier pass', () => {
  const dream = { description: 'a dream years later', evidence };
  const fromB = joined(setUp({ encounters: [], missingEpisodes: [dream], withheld: [] }));
  assert.equal(fromB.records[0].needsPassARerun, true);
  assert.deepEqual(fromB.reruns.map((r) => r.pass), ['pass-a']);
  const fromC = joined(setUp({ encounters: [], missingEpisodes: [], withheld: [] }, 'a1', { ...PASS_C, missingEpisodes: [dream] }));
  assert.equal(fromC.records[0].needsPassARerun, true);
  assert.match(fromC.reruns[0].reason, /pass C found an experience/);
  const being = { episodeId: `${ID}#1`, description: 'a guide who spoke', evidence };
  const beingC = joined(setUp({ encounters: [], missingEpisodes: [], withheld: [] }, 'a1', { ...PASS_C, missingEncounters: [being] }));
  assert.deepEqual([beingC.records[0].needsPassARerun, beingC.records[0].needsPassBRerun], [false, true]);
  assert.deepEqual(beingC.reruns.map((r) => r.pass), ['pass-b']);
  // A mention calling a being Jesus that pass B gave no Jesus claim: kept, flagged for pass B.
  const unclaimed = joined(setUp({ encounters: [encounter()], missingEpisodes: [], withheld: [] }, 'a1', { ...PASS_C, jesusMentions: [jesusMention()] }));
  assert.equal(unclaimed.records[0].needsPassBRerun, true);
  assert.match(unclaimed.reruns[0].reason, /no Jesus claim/);
});

test('a pass can be a rerun of some pages plus the run it patches; each page names the run that coded it', () => {
  const data = setUp({ encounters: [encounter()], missingEpisodes: [], withheld: [] }, 'a2,a1', PASS_C, { episodesFrom: 'a2,a1', encountersFrom: 'b1' });
  const dir = join(data, 'llm-raw', 'a2');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'run.json'), JSON.stringify({ pass: 'pass-a', passVersion: '0.2', model: 'model-x', effort: 'high', inputs: {}, accounts: [ID] }));
  writeFileSync(join(dir, 'log.jsonl'), JSON.stringify({ accountId: ID, ok: true, claudeCodeVersion: '9.9.9', truncated: [] }) + '\n');
  writeFileSync(join(dir, `${ID}.coded.json`), JSON.stringify(PASS_A));
  const { records, reruns } = joinFirstRun(data, 'a2,a1', 'b1', 'c1');
  assert.deepEqual(reruns, []);
  assert.deepEqual([records[0].coding.passA.runId, records[0].coding.passA.passVersion], ['a2', '0.2']);
  // The pass B run must have taken its episodes from the same list.
  assert.throws(() => joinFirstRun(data, 'a1', 'b1', 'c1'), /took its episodes from a2, and this page's now come from a1/);
});

// Two pages, for reruns that cover only one. Each run: its ID, pass, the pages it coded, inputs, tool.
const OTHER = '1example_y_nde';
const forPage = (id: string, coded: object) => JSON.parse(JSON.stringify(coded).replaceAll(ID, id));
function runsOf(...runs: [string, string, string[], object, string?][]) {
  const data = mkdtempSync(join(tmpdir(), 'join-test-'));
  const CODED: Record<string, object> = { 'pass-a': PASS_A, 'pass-b': { encounters: [encounter()], missingEpisodes: [], withheld: [] }, 'pass-c': PASS_C };
  for (const [id, pass, pages, inputs, tool] of runs) {
    const dir = join(data, 'llm-raw', id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ pass, passVersion: '0.1', tool, model: 'model-x', effort: 'high', inputs, accounts: pages }));
    writeFileSync(join(dir, 'log.jsonl'), pages.map((accountId) => JSON.stringify({ accountId, ok: true, toolVersion: '9.9.9', truncated: [], attempts: 1, declined: 0 }) + '\n').join(''));
    for (const page of pages) writeFileSync(join(dir, `${page}.coded.json`), JSON.stringify(forPage(page, CODED[pass])));
  }
  return data;
}

test("one coder's work is never joined with the other's, even when every run ID agrees", () => {
  // A Claude pass A with Codex passes B and C that both point to it.
  const mixed = runsOf(['a1', 'pass-a', [ID], {}], ['b1', 'pass-b', [ID], { episodesFrom: 'a1' }, 'codex'], ['c1', 'pass-c', [ID], { episodesFrom: 'a1', encountersFrom: 'b1' }, 'codex']);
  assert.throws(() => joined(mixed), /b1 is codex's work, and claude-code must not see or be joined with it/);
  // A partial rerun by the other coder is caught too.
  const patched = runsOf(['a1', 'pass-a', [ID, OTHER], {}], ['a2', 'pass-a', [OTHER], {}, 'codex'], ['b1', 'pass-b', [ID, OTHER], { episodesFrom: 'a2,a1' }], ['c1', 'pass-c', [ID, OTHER], { episodesFrom: 'a2,a1', encountersFrom: 'b1' }]);
  assert.throws(() => joinFirstRun(patched, 'a2,a1', 'b1', 'c1'), /must not see or be joined/);
  const codex = runsOf(['a1', 'pass-a', [ID], {}, 'codex'], ['b1', 'pass-b', [ID], { episodesFrom: 'a1' }, 'codex'], ['c1', 'pass-c', [ID], { episodesFrom: 'a1', encountersFrom: 'b1' }, 'codex']);
  assert.equal(joined(codex).records.length, 1);
});

test('a rerun of one page leaves the others usable, and makes that page\'s later records stale until they are rerun', () => {
  const first: [string, string, string[], object][] = [
    ['a1', 'pass-a', [ID, OTHER], {}], ['b1', 'pass-b', [ID, OTHER], { episodesFrom: 'a1' }], ['c1', 'pass-c', [ID, OTHER], { episodesFrom: 'a1', encountersFrom: 'b1' }],
    ['a2', 'pass-a', [OTHER], {}],
  ];
  const half = joinFirstRun(runsOf(...first), 'a2,a1', 'b1', 'c1');
  assert.deepEqual(half.records.map((r) => [r.accountId, r.coding.passA.runId]), [[ID, 'a1']]);
  assert.deepEqual(half.reruns.map((r) => [r.accountId, r.pass, r.kind]), [[OTHER, 'pass-b', 'stale']]);
  const patchB: [string, string, string[], object] = ['b2', 'pass-b', [OTHER], { episodesFrom: 'a2,a1' }];
  assert.deepEqual(joinFirstRun(runsOf(...first, patchB), 'a2,a1', 'b2,b1', 'c1').reruns.map((r) => [r.accountId, r.pass, r.kind]), [[OTHER, 'pass-c', 'stale']]);
  const whole = joinFirstRun(runsOf(...first, patchB, ['c2', 'pass-c', [OTHER], { episodesFrom: 'a2,a1', encountersFrom: 'b2,b1' }]), 'a2,a1', 'b2,b1', 'c2,c1');
  assert.deepEqual(whole.reruns, []);
  assert.deepEqual(whole.records.map((r) => [r.accountId, r.coding.passA.runId, r.coding.passB.runId, r.coding.passC.runId]), [[ID, 'a1', 'b1', 'c1'], [OTHER, 'a2', 'b2', 'c2']]);
});
