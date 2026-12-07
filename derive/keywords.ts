// The Jesus keyword counts (DECISIONS.md, "Keyword hits, counted by rule"): for each part and
// each pre-registered keyword, whole-word matches in the narrative, in the experiencer's
// answers, and in NDERF's question wording. They reproduce a naive search of the website's
// pages, so nothing here interprets a match.
//
// They run only after the codebook is frozen: deriveAccount counts them only when asked, and
// the only caller that asks is the full derive run (tools/derive.ts --all), which refuses while
// the schema version is a draft.

import { countKeyword, JESUS_KEYWORDS_BROAD, type KeywordHits } from '../schema/codebook-schema.ts';
import type { ScrapedPart } from './input.ts';
import { answerText } from './questionnaire.ts';

/** One entry per keyword in JESUS_KEYWORDS_BROAD, zeros included. The narrative is raw, with
 *  any editor's note inside it; answers are the same free text the word count reads. */
export function keywordHitsOf(part: ScrapedPart): KeywordHits[] {
  return JESUS_KEYWORDS_BROAD.map((keyword) => ({
    keyword,
    narrative: countKeyword(part.narrative, keyword),
    answers: part.qa.reduce((n, qa) => n + countKeyword(answerText(qa), keyword), 0),
    questionWording: part.qa.reduce((n, qa) => n + countKeyword(qa.question, keyword), 0),
  }));
}
