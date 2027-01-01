#!/usr/bin/env node
// Stands in for `codex` in tests. Answers `--version` and `debug models`, and for `exec` prints the
// events of the next step in FAKE_CODEX_SCRIPT, one step per call, as real Codex 0.180.0 printed them.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
const say = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
if (args[0] === '--version') process.stdout.write('codex-cli 9.9.9\n');
else if (args[0] === 'login') process.stderr.write(`${process.env.FAKE_CODEX_LOGIN ?? 'Logged in using ChatGPT'}\n`);
else if (args[0] === 'debug') say({ models: [{ slug: 'gpt-main', tool_mode: 'code_mode_only', experimental_supported_tools: ['clock'], use_responses_lite: true }] });
else {
  const counter = process.env.FAKE_CODEX_COUNTER;
  const n = existsSync(counter) ? Number(readFileSync(counter, 'utf8')) : 0;
  writeFileSync(counter, String(n + 1));
  const set = (key) => JSON.parse(args.find((a) => a.startsWith(`${key}=`)).slice(key.length + 1));
  const read = (file) => readFileSync(file, 'utf8');
  writeFileSync(`${process.env.FAKE_CODEX_ECHO}.${n}`, JSON.stringify({
    args, stdin: readFileSync(0, 'utf8'), instructions: read(set('model_instructions_file')), catalog: JSON.parse(read(set('model_catalog_json'))),
    schema: JSON.parse(read(args[args.indexOf('--output-schema') + 1])), keys: Object.keys(process.env).filter((k) => /^(OPENAI|CODEX)_API_KEY$/.test(k)),
  }));
  const script = JSON.parse(process.env.FAKE_CODEX_SCRIPT);
  const step = script[Math.min(n, script.length - 1)];
  say({ type: 'thread.started', thread_id: 't' });
  say({ type: 'turn.started' });
  for (const item of step.items ?? []) say({ type: 'item.completed', item });
  if (step.output) say({ type: 'item.completed', item: { type: 'agent_message', text: JSON.stringify(step.output) } });
  if (step.failed) {
    say({ type: 'error', message: step.failed });
    say({ type: 'turn.failed', error: { message: step.failed } });
    process.exit(1);
  }
  say({ type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 40, cache_write_input_tokens: 10, output_tokens: 20, reasoning_output_tokens: 5 } });
}
