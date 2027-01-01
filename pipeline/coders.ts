// Which tool runs a model, told from the model's ID.

import { CLAUDE_CODE } from './claude-code.ts';
import { CODEX } from './codex.ts';
import type { Coder } from './coder.ts';

export function coderFor(model: string): Coder {
  if (model.startsWith('claude-')) return CLAUDE_CODE;
  if (model.startsWith('gpt-')) return CODEX;
  throw new Error(`no tool is set up for ${model}: Claude models start with "claude-", OpenAI's with "gpt-"`);
}
