import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { z } from 'zod';
import type { ScrapedAccount } from '../derive/input.ts';
import { CLAUDE_CODE, claudeCodeArgs, forClaudeCode, readResult, requireClaudePlan } from './claude-code.ts';
import { neutralKey, renderForCoder, restoreAccountId } from './coder-input.ts';
import { CopiedText } from '../schema/codebook-schema.ts';
import { cutCopies, type LogLine, NoInput, type PassDefinition, RunStopped, runPass } from './run-pass.ts';

const FAKE = new URL('./fixtures/fake-claude.mjs', import.meta.url).pathname;
const MODEL = 'model-main'; // invented: any string the runner pins
// Invented accounts.
const ACCOUNT: ScrapedAccount = {
  id: '1example_x_probable_nde', sha256: null, page_classification: 'Probable NDE',
  listings: [{ type_label: 'Probable NDE', tag: 'Exceptional Experience. From Norway.' }],
  parts: [{ heading: null, narrative: 'A lantern, a bridge, and then nothing.', background: { Gender: 'Female', 'Date NDE Occurred': 'Spring 1977' }, qa: [{ section: null, question: 'Did you see an unearthly light?', response: 'Yes  Dim and blue', answer: 'Yes', comment: 'Dim and blue' }] }],
};

test('the coder sees only the experiencer\'s words and NDERF\'s questions, under a neutral key', () => {
  const { key, text } = renderForCoder(ACCOUNT, neutralKey(6));
  assert.equal(key, 'A0007');
  assert.match(text, /^ACCOUNT A0007/);
  assert.match(text, /--- background:0 ---\nDate NDE Occurred: Spring 1977\n\n--- narrative:0 ---\nA lantern, a bridge, and then nothing\./);
  assert.match(text, /--- qa:0:0 ---\nQ: Did you see an unearthly light\?\nA: Yes {2}Dim and blue/);
  for (const hidden of ['probable', 'Probable', 'Exceptional', 'Norway', '1example', 'Female']) assert.ok(!text.includes(hidden), hidden);
});

test('the neutral key is put back only where it starts an ID', () => {
  const coded = { episodes: [{ episodeId: 'A0007#1' }], encounterId: 'A0007#1/e2', words: 'A0007 is a code', other: 'A00070#1' };
  assert.deepEqual(restoreAccountId(coded, 'A0007', '1example_x_nde'), {
    episodes: [{ episodeId: '1example_x_nde#1' }], encounterId: '1example_x_nde#1/e2', words: 'A0007 is a code', other: 'A00070#1',
  });
});

test('the call is pinned, tool-less, and keeps the account off the command line', () => {
  const args = claudeCodeArgs({ model: MODEL, effort: 'low', systemPrompt: 'Code it.', jsonSchema: { type: 'object' } });
  const after = (flag: string) => args[args.indexOf(flag) + 1];
  assert.deepEqual([after('--model'), after('--effort'), after('--tools'), after('--output-format')], [MODEL, 'low', '', 'json']);
  for (const flag of ['-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence']) assert.ok(args.includes(flag), flag);
  assert.ok(!args.includes('--fallback-model'));
  const marked = claudeCodeArgs({ model: MODEL, effort: 'low', systemPrompt: 'x', jsonSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object' } });
  assert.equal(marked[marked.indexOf('--json-schema') + 1], '{"type":"object"}');
});

test('a schema both checks accept: tuples become fixed-length lists, formats and the draft marker go', () => {
  const span = { type: 'array', prefixItems: [{ type: 'integer', minimum: 0 }, { type: 'integer', minimum: 0 }] };
  const pair = { type: 'array', prefixItems: [{ type: 'number' }, { type: 'string' }], items: false };
  assert.deepEqual(forClaudeCode({ $schema: 'x', type: 'object', properties: { span, pair, day: { type: 'string', format: 'date' } } }), {
    type: 'object',
    properties: {
      span: { type: 'array', items: { type: 'integer', minimum: 0 }, minItems: 2, maxItems: 2 },
      pair: { type: 'array', items: { anyOf: [{ type: 'number' }, { type: 'string' }] }, minItems: 2, maxItems: 2 },
      day: { type: 'string' },
    },
  });
  assert.throws(() => claudeCodeArgs({ model: MODEL, effort: 'low', systemPrompt: 'x'.repeat(140_000), jsonSchema: {} }), /too large/);
});

test('a result is rejected when another model served it, the call failed, or nothing came back', () => {
  const result = (over: object) => JSON.stringify({ subtype: 'success', is_error: false, structured_output: { a: 1 }, modelUsage: { [MODEL]: { costUSD: 0.02 } }, ...over });
  assert.equal(readResult(result({}), MODEL, 5).ok, true);
  assert.equal(readResult(result({}), MODEL, 5).listCostUsd, 0.02);
  assert.match(readResult(result({ modelUsage: { [MODEL]: {}, 'model-other': {} } }), MODEL, 5).problem ?? '', /served by/);
  assert.match(readResult(result({ is_error: true, subtype: 'error_during_execution' }), MODEL, 5).problem ?? '', /call failed/);
  assert.match(readResult(result({ structured_output: undefined }), MODEL, 5).problem ?? '', /no structured output/);
  assert.match(readResult('not json', MODEL, 5).problem ?? '', /not JSON/);
});

test('a refusal is read as one, however Claude Code reports it, and never as a failed call', () => {
  const result = (over: object) => readResult(JSON.stringify({ subtype: 'success', is_error: false, structured_output: { a: 1 }, modelUsage: { [MODEL]: {} }, ...over }), MODEL, 5);
  const declined = (over: object) => {
    const r = result(over);
    assert.deepEqual([r.ok, r.declined], [false, true]);
    return r.problem;
  };
  assert.equal(declined({ stop_reason: 'refusal' }), 'the model declined');
  // As an API error, which would otherwise stop the run.
  assert.equal(declined({ stop_reason: 'refusal', is_error: true, result: 'API Error: Model X is unable to help.\nDetails: `[some_category]`' }), 'the model declined (some_category)');
  assert.equal(declined({ is_error: true, result: "API Error: Model X can't help with this. Start a new session to continue." }), 'the model declined');
  assert.match(declined({ is_error: true, result: 'API Error: Output blocked by content filtering policy' }) ?? '', /output filter/);
  // An ordinary failure, or an account that happens to use such words, isn't one.
  assert.deepEqual([result({ is_error: true, result: 'API Error: overloaded' }).declined, result({ result: 'violate our Usage Policy' }).declined], [false, false]);
  assert.equal(result({}).declined, false);
  // A safeguard that stopped part of an accepted call is still counted.
  assert.deepEqual([result({ safety_stops: 1 }).ok, result({ safety_stops: 1 }).declined], [true, true]);
});

const PASS: PassDefinition<{ episodeId: string; count: number }> = {
  id: 'test-pass', version: '0', systemPrompt: 'Code the account.',
  schema: z.strictObject({ episodeId: z.string().startsWith('1example'), count: z.number().int().min(1) }),
  jsonSchema: { type: 'object' },
};
const runIn = (script: object[]) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'run-pass-test-'));
  process.env.FAKE_CLAUDE_SCRIPT = JSON.stringify(script);
  process.env.FAKE_CLAUDE_COUNTER = join(dataDir, 'counter');
  process.env.FAKE_CLAUDE_ECHO = join(dataDir, 'echo');
  return { dataDir, run: () => runPass(PASS, [ACCOUNT], { dataDir, runId: 'r1', model: MODEL, effort: 'low', executable: FAKE }) };
};

test('a run keeps the answer, the raw result, and a log line; the account text goes in on stdin', async () => {
  const { dataDir, run } = runIn([{ output: { episodeId: 'A0001#1', count: 2 } }]);
  const [line] = await run();
  assert.deepEqual([line.ok, line.attempts, line.problem, line.outputTokens], [true, 1, null, 20]);
  const dir = join(dataDir, 'llm-raw', 'r1');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, `${ACCOUNT.id}.coded.json`), 'utf8')), { episodeId: '1example_x_probable_nde#1', count: 2 });
  assert.ok(existsSync(join(dir, `${ACCOUNT.id}.1.json`)));
  const { args, stdin } = JSON.parse(readFileSync(join(dataDir, 'echo.0'), 'utf8'));
  assert.match(stdin, /A lantern, a bridge/);
  assert.ok(!args.join(' ').includes('lantern'));
  assert.equal(args[args.indexOf('--system-prompt') + 1], 'Code the account.'); // the same for every account, so it caches
  assert.match(stdin, /^ACCOUNT A0001/);
  // Resumable: a second run skips the account.
  assert.deepEqual(await run(), []);
  assert.equal(line.toolVersion, '9.9.9 (Claude Code)');
  // A different Claude Code version continues the run, and the manifest records both.
  process.env.FAKE_CLAUDE_VERSION = '10.0.0';
  assert.deepEqual(await run(), []);
  delete process.env.FAKE_CLAUDE_VERSION;
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')).toolVersions, ['9.9.9 (Claude Code)', '10.0.0 (Claude Code)']);
});

test('an invalid answer is retried once with its problems; a second failure keeps nothing', async () => {
  const fixed = runIn([{ output: { episodeId: 'A0001#1', count: 0 } }, { output: { episodeId: 'A0001#1', count: 3 } }]);
  const [line] = await fixed.run();
  assert.deepEqual([line.ok, line.attempts, line.outputTokens], [true, 2, 40]);
  const retry = JSON.parse(readFileSync(join(fixed.dataDir, 'echo.1'), 'utf8')).stdin;
  assert.match(retry, /broke these rules:\n- count:/);

  const failed = runIn([{ output: { episodeId: 'A0001#1', count: 0 } }]);
  const [bad] = await failed.run();
  assert.deepEqual([bad.ok, bad.attempts], [false, 2]);
  assert.ok(!existsSync(join(failed.dataDir, 'llm-raw', 'r1', `${ACCOUNT.id}.coded.json`)));
});

test('on the retry, copied text over the cap is cut and listed; other problems still fail', async () => {
  const capped: PassDefinition<{ episodeId: string; words: string }> = {
    ...PASS, id: 'capped', schema: z.strictObject({ episodeId: z.string(), words: CopiedText }) as never,
  };
  const long = 'one two three four five six seven eight';
  const runCapped = (script: object[]) => {
    const { dataDir } = runIn(script);
    return runPass(capped as PassDefinition, [ACCOUNT], { dataDir, runId: 'r1', model: MODEL, effort: 'low', executable: FAKE });
  };
  const [line] = await runCapped([{ output: { episodeId: 'A0001#1', words: long } }]);
  assert.deepEqual([line.ok, line.attempts, line.truncated], [true, 2, ['words']]);
  // A first attempt is never cut: it is retried with the problem listed.
  const [fixed] = await runCapped([{ output: { episodeId: 'A0001#1', words: long } }, { output: { episodeId: 'A0001#1', words: 'one two' } }]);
  assert.deepEqual([fixed.ok, fixed.truncated], [true, []]);
  assert.deepEqual(cutCopies({ a: [{ w: long }] }, [['a', 0, 'w']]), { a: [{ w: 'one two three four five six' }] });
});

test('a declined call is counted even when the retry is accepted, and never stops the run', async () => {
  const refusal = { stop_reason: 'refusal', is_error: true, result: 'API Error: declined' };
  const once = await runIn([refusal, { output: { episodeId: 'A0001#1', count: 1 } }]).run();
  assert.deepEqual([once[0].ok, once[0].attempts, once[0].declined, once[0].problem], [true, 2, 1, null]);
  const twice = await runIn([refusal]).run();
  assert.deepEqual([twice[0].ok, twice[0].attempts, twice[0].declined, twice[0].problem], [false, 2, 2, 'the model declined']);
});

test("Claude Code's own switches to another model are off, so a refusal can't be answered by one", async () => {
  const { dataDir, run } = runIn([{ output: { episodeId: 'A0001#1', count: 1 } }]);
  await run();
  const { env } = JSON.parse(readFileSync(join(dataDir, 'echo.0'), 'utf8'));
  assert.deepEqual(env, { CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK: '1', CLAUDE_CODE_DISABLE_MODEL_ACCESS_FALLBACK: '1' });
});

test('an account an earlier pass has no record for is logged with the reason, and the run goes on', async () => {
  const OTHER: ScrapedAccount = { ...ACCOUNT, id: '1example_y_probable_nde' };
  const { dataDir } = runIn([{ output: { episodeId: 'A0002#1', count: 1 } }]);
  const pass = { ...PASS, context: (a: ScrapedAccount) => { if (a.id === ACCOUNT.id) throw new NoInput('no pass A record'); return ''; } };
  const lines = await runPass(pass as PassDefinition, [ACCOUNT, OTHER], { dataDir, runId: 'r1', model: MODEL, effort: 'low', executable: FAKE });
  assert.deepEqual(lines.map((l) => [l.ok, l.attempts, l.problem]), [[false, 0, 'not attempted: no pass A record'], [true, 1, null]]);
});

test('a call that fails outright stops the run, and resuming codes that account', async () => {
  const { run } = runIn([{ is_error: true, subtype: 'error_during_execution' }]);
  await assert.rejects(run(), (e: Error & { lines: LogLine[] }) => e instanceof RunStopped && e.lines.length === 0);
  process.env.FAKE_CLAUDE_SCRIPT = JSON.stringify([{ output: { episodeId: 'A0001#1', count: 1 } }]);
  const [line] = await run();
  assert.equal(line.ok, true);
});

test('a call another model served is not accepted', async () => {
  const { run } = runIn([{ model: 'model-other', output: { episodeId: 'A0001#1', count: 1 } }]);
  const [line] = await run();
  assert.equal(line.ok, false);
  assert.match(line.problem ?? '', /served by model-other/);
});

test('a rerun of some pages codes only those, each under its own neutral key', async () => {
  const OTHER: ScrapedAccount = { ...ACCOUNT, id: '1example_y_probable_nde' };
  const dataDir = mkdtempSync(join(tmpdir(), 'run-pass-test-'));
  process.env.FAKE_CLAUDE_SCRIPT = JSON.stringify([{ output: { episodeId: 'A0002#1', count: 1 } }]);
  process.env.FAKE_CLAUDE_COUNTER = join(dataDir, 'counter');
  process.env.FAKE_CLAUDE_ECHO = join(dataDir, 'echo');
  const pass = { ...PASS, schema: z.strictObject({ episodeId: z.string().startsWith('1example_y'), count: z.number() }) };
  const lines = await runPass(pass as PassDefinition, [ACCOUNT, OTHER], { dataDir, runId: 'r2', model: MODEL, effort: 'low', executable: FAKE, only: [OTHER.id] });
  assert.deepEqual(lines.map((l) => [l.accountId, l.key, l.ok]), [[OTHER.id, 'A0002', true]]);
  assert.deepEqual(JSON.parse(readFileSync(join(dataDir, 'llm-raw', 'r2', 'run.json'), 'utf8')).accounts, [OTHER.id]);
});

test('a refusal, then a usage limit, then success: the refusal stays counted and its output is kept', async () => {
  const refusal = { stop_reason: 'refusal', is_error: true, result: 'API Error: declined' };
  const { dataDir, run } = runIn([refusal, { is_error: true, subtype: 'error_during_execution' }]);
  await assert.rejects(run(), (e: Error) => e instanceof RunStopped);
  const dir = join(dataDir, 'llm-raw', 'r1');
  const first = readFileSync(join(dir, `${ACCOUNT.id}.1.json`), 'utf8');
  process.env.FAKE_CLAUDE_SCRIPT = JSON.stringify([{ output: { episodeId: 'A0001#1', count: 1 } }]);
  const [line] = await run();
  // The refusal used one try; the limit used none; the resumed call was the second.
  assert.deepEqual([line.ok, line.attempts, line.declined, line.outputTokens], [true, 2, 1, 60]);
  assert.equal(readFileSync(join(dir, `${ACCOUNT.id}.1.json`), 'utf8'), first);
  assert.match(first, /refusal/);
  assert.ok(existsSync(join(dir, `${ACCOUNT.id}.3.json`)));
  const attempts = readFileSync(join(dir, 'attempts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(attempts.map((a) => [a.n, a.counted, a.declined]), [[1, true, true], [2, false, false], [3, true, false]]);
});

test('an account interrupted after an invalid answer resumes with the same feedback, and gets no third try', async () => {
  const { dataDir, run } = runIn([{ output: { episodeId: 'A0001#1', count: 0 } }, { is_error: true, subtype: 'error_during_execution' }, { output: { episodeId: 'A0001#1', count: 0 } }]);
  await assert.rejects(run(), (e: Error) => e instanceof RunStopped);
  const [line] = await run();
  assert.deepEqual([line.ok, line.attempts], [false, 2]);
  const sent = (n: number) => JSON.parse(readFileSync(join(dataDir, `echo.${n}`), 'utf8')).stdin;
  assert.equal(sent(2), sent(1));
  assert.match(sent(2), /broke these rules:\n- count:/);
  assert.ok(!existsSync(join(dataDir, 'echo.3')));
});

test("a retry never shows the account's real ID, which carries NDERF's classification", async () => {
  const pass = {
    ...PASS, prepare: (value: unknown, account: ScrapedAccount) => ({ value, problems: [`encounter ${account.id}#1/e1 is listed as jesus, so it needs a mention linked to it`] }),
  };
  const { dataDir } = runIn([{ output: { episodeId: 'A0001#1', count: 1 } }]);
  await runPass(pass as PassDefinition, [ACCOUNT], { dataDir, runId: 'r1', model: MODEL, effort: 'low', executable: FAKE });
  const { stdin, args } = JSON.parse(readFileSync(join(dataDir, 'echo.1'), 'utf8'));
  assert.match(stdin, /encounter A0001#1\/e1 is listed as jesus/);
  for (const hidden of [ACCOUNT.id, 'probable', '1example']) assert.ok(!stdin.includes(hidden) && !args.join(' ').includes(hidden), hidden);
});

test('nothing is sent unless the tool is signed in with a subscription', async () => {
  const good = { output: { episodeId: 'A0001#1', count: 1 } };
  for (const login of ['{"loggedIn":true,"authMethod":"api_key","apiProvider":"firstParty"}', '{"loggedIn":true,"authMethod":"claude.ai","apiProvider":"bedrock"}', '{"loggedIn":false}', 'huh']) {
    const { dataDir, run } = runIn([good]);
    process.env.FAKE_CLAUDE_LOGIN = login;
    await assert.rejects(run(), /isn't signed in with a Claude plan/).finally(() => delete process.env.FAKE_CLAUDE_LOGIN);
    assert.ok(!existsSync(join(dataDir, 'echo.0')) && !existsSync(join(dataDir, 'llm-raw')), login);
  }
  requireClaudePlan('{"loggedIn":true,"authMethod":"oauth_token","apiProvider":"firstParty"}'); // a cloud session's login
});

test("a pass isn't started on another coder's earlier pass", async () => {
  const { dataDir, run } = runIn([{ output: { episodeId: 'A0001#1', count: 1 } }]);
  await run();
  const next = { ...PASS, inputs: { episodesFrom: 'r1' } };
  const as = (id: 'claude-code' | 'codex') => runPass(next as PassDefinition, [ACCOUNT], { dataDir, runId: `next-${id}`, model: MODEL, effort: 'low', executable: FAKE, coder: { ...CLAUDE_CODE, id } });
  await assert.rejects(as('codex'), /r1 is claude-code's work, and codex must not see/);
  assert.ok(!existsSync(join(dataDir, 'echo.1')));
  assert.equal((await as('claude-code'))[0].ok, true);
});
