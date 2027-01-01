// The page as the author reads it: exactly the passages the models are given (pipeline/coder-input.ts),
// and nothing else. Never the account's ID, which carries NDERF's own classification in its name.

import type { ScrapedAccount } from '../../derive/input.ts';

export interface PartView {
  dates: { label: string; value: string }[];
  narrative: string;
  qa: { question: string; response: string }[];
}

const tidy = (s: string) => s.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export const viewOf = (account: ScrapedAccount): PartView[] =>
  account.parts.map((part) => ({
    dates: Object.entries(part.background ?? {})
      .filter(([label, value]) => /^date\b/i.test(label) && tidy(value) !== '')
      .map(([label, value]) => ({ label, value: tidy(value) })),
    narrative: tidy(part.narrative),
    qa: part.qa.map((q) => ({ question: tidy(q.question), response: tidy(q.response) })),
  }));
