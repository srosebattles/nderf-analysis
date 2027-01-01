// Runs one coding call through Claude Code's non-interactive mode (`claude -p`), on the
// subscription Claude Code is logged in with, instead of the API. One fresh process per call,
// so nothing carries over from one account to the next:
//
// - the coding prompt replaces Claude Code's own system prompt (--system-prompt);
// - no tools (--tools ""), no MCP servers, no settings files, no CLAUDE.md or other
//   customizations (--safe-mode), nothing saved to disk afterward (--no-session-persistence);
// - the model and effort are pinned, with no fallback model; the result reports which model
//   served the call, and a call any other model touched is rejected;
// - a call the model declines comes back as declined. By default Claude Code reruns a declined
//   request on another model, which would look here like the wrong model answering and hide the
//   refusal, so both of its automatic switches are turned off (CODER_ENV);
// - the answer comes back as structured output against the pass's JSON Schema (--json-schema),
//   and the caller validates it again with zod, which also checks the cross-field rules.
//
// The account text goes in on stdin, never on the command line. The call runs in an empty
// working directory.

import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Coder, type CoderCall, type CoderResult, NO_USAGE } from './coder.ts';

/** A JSON Schema both of Claude Code's checks accept: its own validator, which knows only draft
 *  7, and the API's, which wants draft 2020-12. zod writes 2020-12, so three things change, all
 *  of which zod checks again afterward:
 *  - the "$schema" marker is dropped;
 *  - a tuple ("prefixItems", which draft 7 lacks; draft 7's own form is invalid in 2020-12)
 *    becomes a list of the same length whose items may be any of the tuple's item types;
 *  - "format" is dropped, since Claude Code's validator rejects formats it doesn't know. */
export function forClaudeCode(schema: object): object {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object') return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$schema' || k === 'format') continue;
      if (k === 'prefixItems' && Array.isArray(v)) {
        const distinct = [...new Map(v.map((item) => [JSON.stringify(walk(item)), walk(item)])).values()];
        out.items = distinct.length === 1 ? distinct[0] : { anyOf: distinct };
        out.minItems = v.length;
        out.maxItems = v.length;
        continue;
      }
      if (k === 'items' && 'prefixItems' in node) continue;
      if ((k === 'minItems' || k === 'maxItems') && 'prefixItems' in node) continue;
      out[k] = walk(v);
    }
    return out;
  };
  return walk(schema) as object;
}

/** Each command-line argument is capped by the operating system (128 KiB on Linux). */
const MAX_ARGUMENT_BYTES = 128 * 1024;

export function claudeCodeArgs(call: Pick<CoderCall, 'model' | 'effort' | 'systemPrompt' | 'jsonSchema'>): string[] {
  const schema = JSON.stringify(forClaudeCode(call.jsonSchema));
  for (const [name, value] of [['system prompt', call.systemPrompt], ['JSON Schema', schema]] as const) {
    if (Buffer.byteLength(value) >= MAX_ARGUMENT_BYTES) throw new Error(`${name} is too large for one argument (${Buffer.byteLength(value)} bytes)`);
  }
  return [
    '-p',
    '--model', call.model,
    '--effort', call.effort,
    '--system-prompt', call.systemPrompt,
    '--json-schema', schema,
    '--output-format', 'json',
    '--tools', '',
    '--safe-mode',
    '--strict-mcp-config',
    '--setting-sources', '',
    '--no-session-persistence',
  ];
}

/** Turns off Claude Code's automatic switches to another model: after a request is declined, and
 *  when a model isn't available to the account. */
export const CODER_ENV = { CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK: '1', CLAUDE_CODE_DISABLE_MODEL_ACCESS_FALLBACK: '1' } as const;

/** Claude Code's wordings for a declined request, for versions or cases that report it as an API
 *  error without the stop reason "refusal". */
const DECLINED_TEXT = /can.t help with this\. Start a new session|safeguards flagged this|violate our Usage Policy|blocked by content filtering policy/i;

/** Why the model declined, or null when it didn't. Claude Code reports a refusal as an error, so
 *  this is read before anything else: an outright failure stops the run, a refusal must not. */
function declineOf(raw: Record<string, unknown>): string | null {
  const said = typeof raw.result === 'string' ? raw.result : '';
  if (raw.stop_reason !== 'refusal' && !(raw.is_error === true && DECLINED_TEXT.test(said))) return null;
  const category = said.match(/Details:\s*`?\[([a-z_]+)\]/)?.[1];
  const filtered = /content filtering policy/i.test(said);
  return filtered ? 'the model declined (the output filter stopped its answer)' : `the model declined${category ? ` (${category})` : ''}`;
}

type Usage = { inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheCreationInputTokens?: number; thinkingTokens?: number; costUSD?: number };

/** Reads Claude Code's JSON result and decides whether to accept it. */
export function readResult(stdout: string, model: string, durationMs: number): CoderResult {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(stdout);
  } catch {
    return { ok: false, problem: 'output is not JSON', declined: false, structuredOutput: null, models: [], usage: NO_USAGE, listCostUsd: 0, durationMs, raw: stdout.slice(0, 2000) };
  }
  const modelUsage = (raw.modelUsage ?? {}) as Record<string, Usage>;
  const models = Object.keys(modelUsage);
  const sum = (k: keyof Usage) => models.reduce((n, m) => n + (modelUsage[m][k] ?? 0), 0);
  const usage = {
    inputTokens: sum('inputTokens'), outputTokens: sum('outputTokens'), cacheReadTokens: sum('cacheReadInputTokens'),
    cacheWriteTokens: sum('cacheCreationInputTokens'), thinkingTokens: sum('thinkingTokens'),
  };
  const declined = declineOf(raw);
  const problem =
    declined !== null ? declined
    : raw.is_error === true || raw.subtype !== 'success' ? `call failed (${String(raw.subtype ?? 'error')}${raw.api_error_status ? `, ${String(raw.api_error_status)}` : ''})`
    : models.length === 0 ? 'no model reported'
    : models.some((m) => m !== model) ? `served by ${models.join(', ')}, not ${model}`
    : raw.structured_output === undefined || raw.structured_output === null ? 'no structured output'
    : null;
  return { ok: problem === null, problem, declined: declined !== null || Number(raw.safety_stops ?? 0) > 0, structuredOutput: raw.structured_output ?? null, models, usage, listCostUsd: sum('costUSD'), durationMs, raw };
}

export function runClaudeCode(call: CoderCall): Promise<CoderResult> {
  const args = claudeCodeArgs(call);
  const cwd = mkdtempSync(join(tmpdir(), 'nderf-coder-'));
  const started = Date.now();
  return new Promise((resolve) => {
    const child = execFile(call.executable ?? 'claude', args, { cwd, env: { ...withoutKeys(), ...CODER_ENV }, timeout: call.timeoutMs ?? 15 * 60_000, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      rmSync(cwd, { recursive: true, force: true });
      const result = readResult(stdout, call.model, Date.now() - started);
      if (error && result.ok) resolve({ ...result, ok: false, problem: `exited with an error: ${error.message.split('\n')[0]}` });
      else if (!result.ok && stdout.trim() === '') {
        // The command line holds the prompt and schema, so report Claude Code's own message, not the command.
        const said = stderr.trim().split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 400);
        resolve({ ...result, problem: `no output (${said || (error ? `exit code ${String(error.code)}` : 'nothing on stderr')})` });
      }
      else resolve(result);
    });
    child.stdin?.end(call.userText);
  });
}

/** The logins `claude auth status` reports that draw on a Claude plan: signing in on claude.ai, and the
 *  token a cloud session is given for the same account. An API key reads "api_key". */
const PLAN_LOGINS = ['claude.ai', 'oauth_token'];

export function requireClaudePlan(status: string): void {
  let login: { loggedIn?: boolean; authMethod?: string; apiProvider?: string } = {};
  try {
    login = JSON.parse(status);
  } catch { /* reported below */ }
  if (login.loggedIn !== true || login.apiProvider !== 'firstParty' || !PLAN_LOGINS.includes(login.authMethod ?? '')) {
    throw new Error(`Claude Code isn't signed in with a Claude plan (login: ${login.authMethod ?? 'unknown'}, provider: ${login.apiProvider ?? 'unknown'}); nothing was sent`);
  }
}

/** The environment without API keys, which Claude Code would otherwise use ahead of the plan. */
const withoutKeys = (): NodeJS.ProcessEnv => {
  const { ANTHROPIC_API_KEY: _key, ANTHROPIC_AUTH_TOKEN: _token, ...env } = process.env;
  return env;
};

export const CLAUDE_CODE: Coder = {
  id: 'claude-code',
  version: (executable = 'claude') => execFileSync(executable, ['--version'], { encoding: 'utf8' }).trim(),
  requireSubscription: (executable = 'claude') => requireClaudePlan(execFileSync(executable, ['auth', 'status'], { encoding: 'utf8', env: withoutKeys() })),
  run: runClaudeCode,
};
