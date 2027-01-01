import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import { renderForCoder } from '../../pipeline/coder-input.ts';
import { INVENTED_ACCOUNTS } from '../../pipeline/fixtures/invented-accounts.ts';
import type { FirstRunRecord } from '../../schema/first-run.ts';
import { type HandCodes, type HandExperience, outcomeOf, unfinished } from '../../schema/hand-code.ts';
import { checkMayOpen, idsOf } from './samples.ts';
import { factsFromHand, factsFromRecord, kappa, type PageFacts, score } from './score.ts';
import { handCodeServer } from './server.ts';
import { Refused, Store } from './store.ts';
import { viewOf } from './view.ts';

const accounts = INVENTED_ACCOUNTS.map((a) => a.account);
const ids = accounts.map((a) => a.id);
const temp = () => mkdtempSync(join(tmpdir(), 'hand-code-'));
const experience = (over: Partial<HandExperience> = {}): HandExperience => ({
  label: 'the fall', described: 'yes', context: 'illness_or_injury', inducer: 'none', timing: 'during', metNobody: true, met: [], jesus: null, mary: null, ...over,
});
const codes = (over: Partial<HandCodes> = {}): HandCodes => ({
  teller: 'experiencer', noExperience: false, experiences: [experience()], religion: { status: 'not_stated', families: [] },
  mentions: { none: true, narrative: [], questionnaire: [] }, unsure: { experiences: null, religion: null, met: null, mentions: null }, ...over,
});

test('the page shows the passages the models are given, in order, and nothing else', () => {
  for (const account of accounts) {
    const text = renderForCoder(account, 'A0001').text;
    let at = 0;
    const shown = viewOf(account).flatMap((p) => [...p.dates.map((d) => d.value), p.narrative, ...p.qa.flatMap((q) => [q.question, q.response])]);
    for (const passage of shown) {
      const found = text.indexOf(passage, at);
      assert.ok(found >= 0);
      at = found + passage.length;
    }
    const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
    const labels = text.split('\n').filter((l) => /^(ACCOUNT |=== PART|--- )/.test(l)).join(' ');
    const frame = text.split('\n').filter((l) => /^(Q:|A:)/.test(l)).length + viewOf(account).flatMap((p) => p.dates).reduce((n, d) => n + words(`${d.label}:`), 0);
    const blanks = viewOf(account).reduce((n, p) => n + (p.narrative === '' ? 2 : 0) + p.qa.filter((q) => q.response === '').length, 0);
    assert.equal(words(text), words(shown.join(' ')) + words(labels) + frame + blanks);
  }
});

test('the rule decides what qualifies, from the same answers as the models give', () => {
  const of = (e: Partial<HandExperience>, c: Partial<HandCodes> = {}) => outcomeOf(codes(c), experience(e))?.analysisSet;
  assert.equal(of({}), 'primary');
  assert.equal(of({ context: 'threat_without_injury', timing: 'after' }), 'primary');
  assert.equal(of({ inducer: 'recreational_drugs' }), 'comparison');
  assert.equal(of({ context: 'none' }), 'excluded');
  assert.equal(of({}, { teller: 'relative' }), 'excluded');
  assert.equal(of({ described: 'no', context: null, inducer: null, timing: null }), 'excluded');
  assert.equal(of({ timing: null }), undefined);
});

test('a page is finished only when everything is answered and fits together', () => {
  const about = (over: Partial<HandCodes>) => unfinished(codes(over)).map((u) => u.question);
  assert.deepEqual(about({}), []);
  assert.deepEqual(about({ experiences: [], noExperience: true }), []);
  assert.deepEqual(about({ experiences: [] }), ['experiences']);
  assert.deepEqual(about({ experiences: [experience({ label: ' ', timing: null, metNobody: false })] }), ['experiences', 'experiences', 'met']);
  const jesus = experience({ metNobody: false, met: ['jesus'] });
  assert.deepEqual(about({ experiences: [jesus] }), ['met', 'mentions']);
  const sure = [{ ...jesus, jesus: 'asserted' as const }];
  assert.deepEqual(about({ experiences: sure, mentions: { none: false, narrative: ['own_faith_or_belief'], questionnaire: [] } }), ['mentions']);
  assert.deepEqual(about({ experiences: sure, mentions: { none: false, narrative: ['encounter'], questionnaire: [] } }), []);
  assert.deepEqual(about({ mentions: { none: false, narrative: [], questionnaire: ['encounter'] } }), ['met']);
});

test('answers are saved by page, and locked once compared', () => {
  const store = new Store({ dataDir: temp(), coder: 'author', sample: 'practice', ids });
  assert.equal(store.read(1), null);
  assert.equal(store.save(1, codes({ teller: null }), false).doneAt, null);
  assert.throws(() => store.save(1, codes({ teller: null }), true), Refused);
  const done = store.save(1, codes(), true);
  assert.ok(done.doneAt);
  assert.equal(store.save(1, codes(), false).doneAt, null);
  store.lock(store.save(1, codes(), true));
  assert.throws(() => store.save(1, codes({ teller: 'relative' }), false), /locked/);
  assert.equal(store.read(1)!.codes.teller, 'experiencer');
  assert.deepEqual(store.all().map((p) => p.page), [1]);
  assert.throws(() => new Store({ dataDir: temp(), coder: '../elsewhere', sample: 'practice', ids }), Refused);
  const other = new Store({ ...store.o, ids: [...ids].reverse() });
  assert.throws(() => other.read(1), /different account/);
});

test('unread pages stay shut until the freeze and the registration', () => {
  const dataDir = temp();
  const gate = { dataDir, coder: 'author' };
  checkMayOpen('practice', gate);
  assert.throws(() => checkMayOpen('holdout', { ...gate, versions: ['1.0', '0.11-draft'] }), /frozen/);
  const frozen = { ...gate, versions: ['1.0', '1.0'] };
  assert.throws(() => checkMayOpen('holdout', frozen), /registration/);
  assert.throws(() => checkMayOpen('holdout', { ...frozen, registration: 'soon' }), /registration/);
  checkMayOpen('holdout', { ...frozen, registration: 'https://osf.io/abcde' });
  checkMayOpen('holdout', frozen);
  assert.match(readFileSync(join(dataDir, 'hand-codes', 'registration.json'), 'utf8'), /osf\.io\/abcde/);
  assert.throws(() => checkMayOpen('reserve', frozen), /hasn't been compared/);
  assert.equal(idsOf('holdout').length, 200);
});

let server: Server;
let origin: string;
const dataDir = temp();
before(async () => {
  server = handCodeServer(accounts, new Store({ dataDir, coder: 'author', sample: 'practice', ids }));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

test('the browser never gets an account\'s ID', async () => {
  const session = await (await fetch(`${origin}/api/session`)).text();
  const save = await fetch(`${origin}/api/page/2`, { method: 'PUT', body: JSON.stringify({ codes: codes(), done: true }) });
  assert.equal(save.status, 200);
  const all = [session, await save.text(), ...await Promise.all(ids.map(async (_, i) => (await fetch(`${origin}/api/page/${i + 1}`)).text()))].join('\n');
  for (const id of ids) assert.ok(!all.includes(id));
  assert.ok(!/_nde\b/.test(all));
});

test('saving over the network checks the answers, and outside requests are turned away', async () => {
  const put = (page: number, body: unknown) => fetch(`${origin}/api/page/${page}`, { method: 'PUT', body: JSON.stringify(body) });
  const early = await put(3, { codes: codes({ teller: null }), done: true });
  assert.equal(early.status, 409);
  const started = (await (await put(3, { codes: codes({ teller: null }), done: false })).json()) as { state: string; unfinished: unknown[] };
  assert.equal(started.state, 'started');
  assert.equal(started.unfinished.length, 1);
  assert.equal((await fetch(`${origin}/api/page/99`)).status, 404);
  const from = (headers: Record<string, string>) => new Promise<number>((done) => request(`${origin}/api/page/1`, { headers }, (r) => { r.resume(); done(r.statusCode!); }).end());
  assert.equal(await from({ host: 'elsewhere.example:80' }), 403);
  assert.equal(await from({ origin: 'https://elsewhere.example' }), 403);
  for (const path of ['/', '/app.ts', '/questions.ts', '/style.css', '/rules/common', '/rules/pass-a', '/rules/pass-b', '/rules/pass-c']) assert.equal((await fetch(origin + path)).status, 200, path);
  assert.equal((await fetch(`${origin}/store.ts`)).status, 404);
});

test('a comparison counts what was found, what was right, and what differs', () => {
  const facts = (over: Partial<PageFacts> = {}): PageFacts => ({ qualifying: ['a fall'], others: [], religion: [], met: new Set(), jesusInQualifying: false, mentions: new Set(), ...over });
  const jesus = facts({ met: new Set(['jesus']) });
  // 200 pages: both find him on 22, and each alone on 2.
  const pairs = Array.from({ length: 200 }, (_, i) => ({ page: i + 1, reference: i < 24 ? jesus : facts(), other: i < 22 || i === 24 || i === 25 ? jesus : facts(i === 26 ? { religion: ['hindu'] } : {}) }));
  const result = score(pairs);
  const met = result.detections[0];
  assert.deepEqual([met.found?.k, met.found?.n, met.accepted?.k, met.accepted?.n], [22, 24, 22, 24]);
  assert.deepEqual([met.missed, met.extra], [[23, 24], [25, 26]]);
  assert.equal(met.found?.low.toFixed(2), '0.74');
  assert.deepEqual(result.agreements[1].apart, [{ page: 27, reference: 'not stated', other: 'hindu' }]);
  assert.equal(result.detections.find((d) => d.name === 'Met: mary')?.found, null);
  assert.equal(kappa(pairs.map((p) => [String(p.reference === jesus), String(p.other === jesus)] as const))?.toFixed(3), '0.905');
  assert.equal(kappa([['no', 'no'], ['no', 'no']]), null);
});

test('hand codes and a model\'s record are reduced to the same facts', () => {
  const hand = factsFromHand({ codes: codes({
    experiences: [experience({ metNobody: false, met: ['jesus', 'family'], jesus: 'hedged' }), experience({ label: 'a dream', inducer: 'sleep_or_dream', metNobody: false, met: ['unidentified'] })],
    religion: { status: 'stated', families: ['unaffiliated'] }, mentions: { none: false, narrative: ['encounter'], questionnaire: ['encounter', 'ambiguous'] },
  }) });
  const id = ids[0];
  const episode = (n: number, label: string, inducer: string) => ({
    episodeId: `${id}#${n}`, label, reporter: { role: 'experiencer' }, describesExperience: 'yes', recurrent: false, questionnaireRefersTo: 'this_episode', textDate: { status: 'not_stated' }, age: { status: 'not_stated' }, child: { value: 'no' },
    circumstance: { context: 'illness_or_injury', inducer, overdose: null, suicideAttempt: false, psychoactiveMedicationAtOnset: false, timing: 'during' },
  });
  const being = (n: number, categories: string[], presence = 'part_of_experience') => ({ episodeId: `${id}#${n}`, presence, identity: categories.map((category) => ({ category })) });
  const mention = (kind: string, refersTo = 'jesus', polarity = 'affirmative') => ({ kind, refersTo, polarity });
  const record = {
    accountId: id, parts: [{ index: 0, relation: 'sole', episodeIds: [`${id}#1`, `${id}#2`] }], conditions: [], background: { religionStatements: [] },
    episodes: [episode(1, 'the fall', 'none'), episode(2, 'a dream', 'sleep_or_dream')],
    encounters: [being(1, ['being_of_light', 'jesus']), being(1, ['relative_never_met']), being(1, ['unrecognized_human', 'known_person_relationship_not_stated'], 'physically_present'), being(2, ['guide'])],
    jesusMentions: [mention('encounter'), mention('other', 'ambiguous'), mention('other', 'not_jesus')],
  } as unknown as FirstRunRecord;
  const derived = {
    accountId: id, posting: { firstPosted: null }, parts: [{
      index: 0, lifeThreat: { status: 'not_asked' }, eventDate: { status: 'not_stated' },
      religionField: { prior: { status: 'present', value: { format: 'menu', option: 'unaffiliated_agnostic', tradition: { family: 'unaffiliated', kind: 'agnostic' }, hasFreeText: false }, evidence: [] }, now: { status: 'not_asked' } },
    }],
  } as unknown as Parameters<typeof factsFromRecord>[1];
  assert.deepEqual(factsFromRecord(record, derived), hand);
  const only = (m: unknown) => [...factsFromRecord({ ...record, jesusMentions: [m] } as FirstRunRecord, derived).mentions];
  assert.deepEqual(only(mention('own_faith_or_belief', 'jesus', 'negated')), ['denied_or_asked']);
  assert.deepEqual(only(mention('name_of_person_or_place', 'not_jesus')), ['name_of_person_or_place']);
});
