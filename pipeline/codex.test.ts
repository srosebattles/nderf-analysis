import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { z } from 'zod';
import type { ScrapedAccount } from '../derive/input.ts';
import { CLAUDE_CODE } from './claude-code.ts';
import { CODEX, forCodex, readEvents, requireChatGptPlan, withoutTools } from './codex.ts';
import { coderFor } from './coders.ts';
import { PASS_A } from './pass-a.ts';
import { passB } from './pass-b.ts';
import { passC } from './pass-c.ts';
import { type PassDefinition, RunStopped, runPass } from './run-pass.ts';

const FAKE = new URL('./fixtures/fake-codex.mjs', import.meta.url).pathname;
const MODEL = 'gpt-main'; // invented
const ACCOUNT: ScrapedAccount = { id: '1example_x_nde', sha256: null, parts: [{ heading: null, narrative: 'A lantern, a bridge, and then nothing.', background: {}, qa: [] }] };
const PASS: PassDefinition<{ episodeId: string; count: number }> = {
  id: 'test-pass', version: '0', systemPrompt: 'Code the account.',
  schema: z.strictObject({ episodeId: z.string().startsWith('1example'), count: z.number().int().min(1) }),
  jsonSchema: { type: 'object', properties: { a: { oneOf: [{ type: 'string' }, { type: 'null' }] } } },
};
const runIn = (script: object[]) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'codex-test-'));
  process.env.FAKE_CODEX_SCRIPT = JSON.stringify(script);
  process.env.FAKE_CODEX_COUNTER = join(dataDir, 'counter');
  process.env.FAKE_CODEX_ECHO = join(dataDir, 'echo');
  return { dataDir, run: () => runPass(PASS as PassDefinition, [ACCOUNT], { dataDir, runId: 'r1', model: MODEL, effort: 'high', coder: CODEX, executable: FAKE }) };
};
const good = { output: { episodeId: 'A0001#1', count: 2 } };

test('a run through Codex: the same prompt and account, no tools, and the same kept files', async () => {
  process.env.OPENAI_API_KEY = 'never sent';
  const { dataDir, run } = runIn([good]);
  const [line] = await run();
  delete process.env.OPENAI_API_KEY;
  assert.deepEqual([line.ok, line.attempts, line.declined, line.toolVersion], [true, 1, 0, 'codex-cli 9.9.9']);
  assert.deepEqual([line.inputTokens, line.cacheReadTokens, line.cacheWriteTokens, line.outputTokens, line.thinkingTokens], [50, 40, 10, 20, 5]);
  const sent = JSON.parse(readFileSync(join(dataDir, 'echo.0'), 'utf8'));
  assert.equal(sent.instructions, 'Code the account.');
  assert.match(sent.stdin, /^ACCOUNT A0001[\s\S]*A lantern, a bridge/);
  assert.ok(!sent.args.join(' ').includes('lantern'));
  assert.deepEqual(sent.keys, []); // the plan pays, never a key
  assert.deepEqual(sent.schema.properties.a, { anyOf: [{ type: 'string' }, { type: 'null' }] });
  assert.deepEqual(sent.catalog.models.map((m: object) => m), [{ slug: MODEL, tool_mode: 'direct', experimental_supported_tools: [], apply_patch_tool_type: null, use_responses_lite: false }]);
  const after = (flag: string) => sent.args[sent.args.indexOf(flag) + 1];
  assert.deepEqual([after('--model'), after('--effort'), after('--web-search'), after('--sandbox')], [MODEL, 'high', 'disabled', 'read-only']);
  for (const flag of ['--ephemeral', '--ignore-user-config']) assert.ok(sent.args.includes(flag), flag);
  const dir = join(dataDir, 'llm-raw', 'r1');
  assert.equal(JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')).tool, 'codex');
  assert.equal(JSON.parse(readFileSync(join(dir, `${ACCOUNT.id}.coded.json`), 'utf8')).episodeId, '1example_x_nde#1');
});

test('refusals, blocked prompts, and calls sent to another model all count as declined, and the run goes on', async () => {
  const rerouted = { items: [{ type: 'error', message: `model rerouted: ${MODEL} -> gpt-other (HighRiskCyberActivity)` }], ...good };
  for (const [step, why] of [
    [{}, /finished without an answer/],
    [{ failed: 'Invalid prompt: your prompt was flagged as potentially violating our usage policy.' }, /usage policy/],
    [{ failed: 'stream disconnected before completion: Incomplete response returned, reason: content_filter' }, /content_filter/],
    [rerouted, /served by gpt-other, not gpt-main \(HighRiskCyberActivity\)/],
  ] as const) {
    const [line] = await runIn([step]).run();
    assert.deepEqual([line.ok, line.attempts, line.declined], [false, 2, 2], String(why));
    assert.match(line.problem ?? '', why);
  }
  const [retried] = await runIn([{}, good]).run();
  assert.deepEqual([retried.ok, retried.declined], [true, 1]);
});

test('a usage limit stops the run, to be resumed', async () => {
  const { run } = runIn([{ failed: "You've hit your usage limit. Upgrade to Pro or try again later." }]);
  await assert.rejects(run(), (e: Error) => e instanceof RunStopped && /usage limit/.test(e.message));
});

test('a connection Codex recovered from is not a failure; one it gave up on is', () => {
  const lines = (...events: object[]) => events.map((e) => JSON.stringify(e)).join('\n');
  const dropped = { type: 'error', message: 'Reconnecting... 1/5 (exceeded retry limit, last status: 429 Too Many Requests)' };
  const answer = { type: 'item.completed', item: { type: 'agent_message', text: '{"a":1}' } };
  const recovered = readEvents(lines(dropped, answer, { type: 'turn.completed', usage: {} }), MODEL, 1);
  assert.deepEqual([recovered.ok, recovered.declined, recovered.problem], [true, false, null]);
  assert.match(readEvents(lines(dropped), MODEL, 1).problem ?? '', /^call failed \(Reconnecting/);
  assert.match(readEvents(lines(dropped, { type: 'turn.failed', error: { message: 'gave up' } }), MODEL, 1).problem ?? '', /^call failed \(gave up/);
});

test('an answer that used a tool is rejected; a warning is not a tool', () => {
  const events = (...items: object[]) => [...items.map((item) => ({ type: 'item.completed', item })), { type: 'turn.completed', usage: {} }].map((e) => JSON.stringify(e)).join('\n');
  const message = { type: 'agent_message', text: '{"a":1}' };
  assert.equal(readEvents(events({ type: 'error', message: 'a warning' }, { type: 'reasoning', text: '' }, message), MODEL, 1).ok, true);
  assert.match(readEvents(events({ type: 'command_execution' }, message), MODEL, 1).problem ?? '', /used a tool \(command_execution\)/);
  assert.match(readEvents(events({ type: 'agent_message', text: 'Sure! Here it is' }), MODEL, 1).problem ?? '', /no structured output/);
  assert.match(readEvents('nonsense', MODEL, 1).problem ?? '', /not JSON/);
});

test('a run can\'t be resumed with another tool', async () => {
  const { dataDir, run } = runIn([good]);
  await run();
  await assert.rejects(runPass(PASS as PassDefinition, [ACCOUNT], { dataDir, runId: 'r1', model: MODEL, effort: 'high', executable: new URL('./fixtures/fake-claude.mjs', import.meta.url).pathname }), /different tool/);
});

test("every pass's schema stays inside what OpenAI accepts", () => {
  // Structured Outputs, "Supported schemas" (read December 31, 2026).
  const allowed = new Set(['type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'anyOf', 'description', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems']);
  for (const pass of [PASS_A, passB('/nowhere', 'a'), passC('/nowhere', 'a', 'b')]) {
    let properties = 0, enums = 0, deepest = 0;
    const walk = (n: Record<string, unknown>, depth: number) => {
      for (const k of Object.keys(n)) assert.ok(allowed.has(k), `${pass.id}: ${k}`);
      enums += Array.isArray(n.enum) ? n.enum.length : 0;
      const props = n.properties as Record<string, Record<string, unknown>> | undefined;
      const here = props ? depth + 1 : depth;
      deepest = Math.max(deepest, here);
      if (n.type === 'object') {
        assert.equal(n.additionalProperties, false, pass.id);
        assert.deepEqual([...(n.required as string[])].sort(), Object.keys(props!).sort(), pass.id);
        properties += Object.keys(props!).length;
      }
      for (const child of [...Object.values(props ?? {}), ...(n.items ? [n.items] : []), ...((n.anyOf as []) ?? [])]) walk(child as Record<string, unknown>, here);
    };
    const schema = forCodex(pass.jsonSchema) as Record<string, unknown>;
    assert.equal(schema.type, 'object');
    walk(schema, 0);
    assert.ok(properties <= 5000 && enums <= 1000 && deepest <= 10, `${pass.id}: ${properties} properties, ${enums} enum values, ${deepest} deep`);
  }
});

test('the tool follows the model, and a model Codex lacks is refused by name', () => {
  assert.equal(coderFor('claude-x'), CLAUDE_CODE);
  assert.equal(coderFor('gpt-x'), CODEX);
  assert.throws(() => coderFor('other-x'), /no tool is set up/);
  assert.throws(() => withoutTools('{"models":[{"slug":"gpt-a"}]}', 'gpt-b'), /doesn't offer gpt-b \(it lists gpt-a\)/);
});

test('an API-key login is refused, though it exits like a ChatGPT one', async () => {
  for (const status of ['Logged in using an API key - sk-***', 'Not logged in', '']) assert.throws(() => requireChatGptPlan(status), /isn't signed in with a ChatGPT plan/);
  requireChatGptPlan('WARNING: something else\nLogged in using ChatGPT\n');
  const { dataDir, run } = runIn([good]);
  process.env.FAKE_CODEX_LOGIN = 'Logged in using an API key - sk-***';
  await assert.rejects(run(), /nothing was sent/).finally(() => delete process.env.FAKE_CODEX_LOGIN);
  assert.ok(!existsSync(join(dataDir, 'echo.0')));
});
