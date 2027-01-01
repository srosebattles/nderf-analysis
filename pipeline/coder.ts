// What a coding tool has to do, whichever company's model it runs: one fresh call per account, with our
// prompt as the only instructions, no tools, a pinned model, and an answer held to the pass's JSON Schema.
// claude-code.ts runs Claude through Claude Code, and codex.ts runs OpenAI's models through Codex. The
// runner (run-pass.ts) treats both alike: the same prompt, account text, checks, retry, and log.

export interface CoderCall {
  /** The full model ID, as the tool's model option takes it. */
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  systemPrompt: string;
  jsonSchema: object;
  userText: string;
  /** The executable, for tests; default the tool's own name. */
  executable?: string;
  timeoutMs?: number;
}

export interface CoderResult {
  ok: boolean;
  /** Why the call was rejected, when ok is false. */
  problem: string | null;
  /** The model declined the account, or a safeguard stopped it. */
  declined: boolean;
  structuredOutput: unknown;
  /** The models that served the call, as far as the tool reports them. */
  models: string[];
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; thinkingTokens: number };
  /** What the call would cost at API list prices: what the subscription saves. Null when the tool
   *  doesn't say. */
  listCostUsd: number | null;
  durationMs: number;
  /** The tool's whole output, for the private raw-output store. */
  raw: unknown;
}

export interface Coder {
  id: 'claude-code' | 'codex';
  /** The tool's version, naming the tool: "2.1.330 (Claude Code)", "codex-cli 0.180.0". */
  version: (executable?: string) => string;
  /** Throws unless the tool is signed in with a subscription. Runs are meant to use the author's plans, so
   *  none starts on an API key, or on a login the tool can't name. */
  requireSubscription: (executable?: string) => void;
  run: (call: CoderCall) => Promise<CoderResult>;
}

export const NO_USAGE: CoderResult['usage'] = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, thinkingTokens: 0 };
