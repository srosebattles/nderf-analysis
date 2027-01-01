// Runs one coding call through Codex's non-interactive mode (`codex exec`), OpenAI's counterpart of
// Claude Code, on the ChatGPT plan it is signed in with. One fresh process per call, in an empty folder,
// with nothing saved (--ephemeral).
//
// Left alone, Codex wraps a prompt in many things of its own: skills, permission rules, the machine's
// folder and time zone, and tools for running code and messaging the user. The settings below take all
// of it out, so the model gets what Claude gets: our prompt, the account, and the answer's shape. This was
// checked by pointing Codex 0.180.0 at a stand-in server and reading the request it sent (December 31,
// 2026):
//
// - our prompt replaces Codex's instructions (model_instructions_file);
// - features, skills, and added context are turned off (FEATURES_OFF, SETTINGS);
// - a model's own entry in Codex's catalog gives it tools no setting removes, so the call uses a copy of
//   that entry without them (withoutTools). An answer that used a tool anyway is rejected;
// - the user's configuration isn't read, and API keys are taken out of the environment, so a call is
//   never billed to a key instead of the plan.
//
// The account text goes in on stdin, never on the command line.

import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forClaudeCode } from './claude-code.ts';
import { type Coder, type CoderCall, type CoderResult, NO_USAGE } from './coder.ts';

const FEATURES_OFF = [
  'apps', 'browser_use', 'browser_use_external', 'code_mode_host', 'computer_use', 'daemon_auto_start', 'defer_async_user_messaging',
  'defer_goal_tools', 'goals', 'hooks', 'image_generation', 'in_app_browser', 'memories', 'multi_agent', 'plugins', 'remote_plugin',
  'shell_snapshot', 'shell_tool', 'skill_mcp_dependency_install', 'sleep_tool', 'tool_suggest', 'unified_exec', 'view_image',
  'workspace_dependencies',
] as const;

const SETTINGS = [
  'approval_policy="never"', 'analytics.enabled=false',
  'include_apps_instructions=false', 'include_collaboration_mode_instructions=false', 'include_environment_context=false', 'include_permissions_instructions=false',
  'skills.bundled.enabled=false', 'skills.include_instructions=false',
  'tools.experimental_request_user_input.enabled=false', 'tools.update_plan.enabled=false',
] as const;

/** The answer's JSON Schema in the subset OpenAI's structured output takes: Claude Code's form, with
 *  "oneOf", which OpenAI doesn't list, as "anyOf". zod checks the answer in full afterward. */
export function forCodex(schema: object): object {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object') return node;
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k === 'oneOf' ? 'anyOf' : k, walk(v)]));
  };
  return walk(forClaudeCode(schema)) as object;
}

/** Codex's catalog cut down to one model, without its tools. */
export function withoutTools(catalog: string, model: string): object {
  const { models } = JSON.parse(catalog) as { models: Record<string, unknown>[] };
  const entry = models.find((m) => m.slug === model);
  if (!entry) throw new Error(`Codex doesn't offer ${model} (it lists ${models.map((m) => String(m.slug)).join(', ')})`);
  return { models: [{ ...entry, tool_mode: 'direct', experimental_supported_tools: [], apply_patch_tool_type: null, use_responses_lite: false }] };
}

/** The files a call is given, and the arguments that point to them. */
export function codexArgs(call: Pick<CoderCall, 'model' | 'effort'>, files: { workDir: string; instructions: string; schema: string; catalog: string }): string[] {
  const set = (value: string) => ['-c', value];
  return [
    'exec', '--model', call.model, '--effort', call.effort,
    '--json', '--output-schema', files.schema,
    '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check',
    '--sandbox', 'read-only', '--cd', files.workDir, '--web-search', 'disabled', '--no-read-memories', '--no-subagents',
    ...FEATURES_OFF.flatMap((f) => ['--disable', f]),
    ...SETTINGS.flatMap(set),
    ...set(`model_instructions_file=${JSON.stringify(files.instructions)}`),
    ...set(`model_catalog_json=${JSON.stringify(files.catalog)}`),
    '-', // the prompt is stdin
  ];
}

interface CodexEvent {
  type: string;
  message?: string;
  error?: { message?: string };
  item?: { type?: string; text?: string; message?: string };
  usage?: { input_tokens?: number; cached_input_tokens?: number; cache_write_input_tokens?: number; output_tokens?: number; reasoning_output_tokens?: number };
}

const REROUTED = /^model rerouted: (\S+) -> (\S+)(?: \((.+)\))?$/;
/** OpenAI's wordings when a safeguard stops a request or an answer. A usage limit isn't one. */
const DECLINED_TEXT = /usage policy|content_filter|flagged/i;
/** What a call may hold besides our answer. Anything else means it used a tool. */
const NOT_TOOLS = new Set(['agent_message', 'reasoning', 'error']);

/** Reads Codex's event stream and decides whether to accept the answer. */
export function readEvents(stdout: string, model: string, durationMs: number): CoderResult {
  const events: CodexEvent[] = [];
  for (const line of stdout.split('\n').filter((l) => l.trim() !== '')) {
    try {
      events.push(JSON.parse(line) as CodexEvent);
    } catch {
      return { ok: false, problem: 'output is not JSON', declined: false, structuredOutput: null, models: [], usage: NO_USAGE, listCostUsd: null, durationMs, raw: stdout.slice(0, 2000) };
    }
  }
  const items = events.flatMap((e) => (e.type === 'item.completed' && e.item ? [e.item] : []));
  const finished = events.find((e) => e.type === 'turn.completed');
  const u = finished?.usage;
  const cached = u?.cached_input_tokens ?? 0;
  const written = u?.cache_write_input_tokens ?? 0;
  const usage = {
    inputTokens: Math.max(0, (u?.input_tokens ?? 0) - cached - written), outputTokens: u?.output_tokens ?? 0,
    cacheReadTokens: cached, cacheWriteTokens: written, thinkingTokens: u?.reasoning_output_tokens ?? 0,
  };
  // Codex names a model only when a safeguard or OpenAI sent the call to another one.
  const rerouted = items.map((i) => (i.type === 'error' ? i.message?.match(REROUTED) : null)).find((m) => m);
  // An error on its own may be a dropped connection that Codex then recovered from ("Reconnecting…"), so
  // it counts only when the turn never finished.
  const failure = events.find((e) => e.type === 'turn.failed') ?? (finished ? undefined : events.filter((e) => e.type === 'error').at(-1));
  const said = failure ? failure.error?.message ?? failure.message ?? 'no reason given' : null;
  const tool = items.find((i) => !NOT_TOOLS.has(i.type ?? ''));
  const answer = items.filter((i) => i.type === 'agent_message').at(-1)?.text ?? '';
  let structuredOutput: unknown = null;
  try {
    structuredOutput = answer.trim() === '' ? null : JSON.parse(answer);
  } catch { /* reported below */ }

  const declined =
    rerouted ? `served by ${rerouted[2]}, not ${model}${rerouted[3] ? ` (${rerouted[3]})` : ''}`
    : said !== null && DECLINED_TEXT.test(said) ? `the model declined (${said.slice(0, 200)})`
    // A refusal in words reaches us as a finished turn with no answer in it.
    : u && answer.trim() === '' ? 'the model declined (it finished without an answer)'
    : null;
  const problem =
    declined !== null ? declined
    : said !== null ? `call failed (${said.slice(0, 300)})`
    : !u ? 'call failed (the turn never finished)'
    : tool ? `used a tool (${tool.type})`
    : structuredOutput === null ? 'no structured output'
    : null;
  return { ok: problem === null, problem, declined: declined !== null, structuredOutput, models: [rerouted ? rerouted[2] : model], usage, listCostUsd: null, durationMs, raw: { events } };
}

/** The environment without API keys. A key saved by `codex login` is caught by requireSubscription. */
const withoutKeys = (): NodeJS.ProcessEnv => {
  const { OPENAI_API_KEY: _openai, CODEX_API_KEY: _codex, ...env } = process.env;
  return env;
};

const catalogs = new Map<string, string>();
/** Codex's catalog, read once for each run of the program. */
function catalogOf(executable: string): string {
  const held = catalogs.get(executable) ?? execFileSync(executable, ['debug', 'models'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  catalogs.set(executable, held);
  return held;
}

export function runCodex(call: CoderCall): Promise<CoderResult> {
  const executable = call.executable ?? 'codex';
  const catalog = withoutTools(catalogOf(executable), call.model);
  const dir = mkdtempSync(join(tmpdir(), 'nderf-coder-'));
  const files = { workDir: join(dir, 'work'), instructions: join(dir, 'instructions.md'), schema: join(dir, 'schema.json'), catalog: join(dir, 'catalog.json') };
  mkdirSync(files.workDir);
  writeFileSync(files.instructions, call.systemPrompt);
  writeFileSync(files.schema, JSON.stringify(forCodex(call.jsonSchema)));
  writeFileSync(files.catalog, JSON.stringify(catalog));
  const env = withoutKeys();
  const started = Date.now();
  return new Promise((resolve) => {
    const child = execFile(executable, codexArgs(call, files), { cwd: files.workDir, env, timeout: call.timeoutMs ?? 15 * 60_000, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      rmSync(dir, { recursive: true, force: true });
      if (stdout.trim() === '') {
        const said = stderr.trim().split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 400);
        const empty = readEvents('', call.model, Date.now() - started);
        resolve({ ...empty, problem: `no output (${said || (error ? `exit code ${String(error.code)}` : 'nothing on stderr')})` });
        return;
      }
      const result = readEvents(stdout, call.model, Date.now() - started);
      if (error && result.ok) resolve({ ...result, ok: false, problem: `exited with an error: ${error.message.split('\n')[0].slice(0, 200)}` });
      else resolve(result);
    });
    child.stdin?.end(call.userText);
  });
}

/** `codex login status` exits the same way for a key and for a ChatGPT sign-in, so its words are read. */
export function requireChatGptPlan(status: string): void {
  if (!/^Logged in using ChatGPT\b/m.test(status)) throw new Error(`Codex isn't signed in with a ChatGPT plan (it says: ${status.trim().split('\n').at(-1)?.slice(0, 60) || 'nothing'}); nothing was sent`);
}

export const CODEX: Coder = {
  id: 'codex',
  version: (executable = 'codex') => execFileSync(executable, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
  requireSubscription: (executable = 'codex') => {
    // It answers on stderr, and fails when nobody is signed in.
    const { stdout, stderr } = spawnSync(executable, ['login', 'status'], { encoding: 'utf8', env: withoutKeys() });
    requireChatGptPlan(`${stdout ?? ''}${stderr ?? ''}`);
  },
  run: runCodex,
};
