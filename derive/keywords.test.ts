import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JESUS_KEYWORDS_BROAD } from '../schema/codebook-schema.ts';
import type { ScrapedPart, ScrapedQA } from './input.ts';
import { keywordHitsOf } from './keywords.ts';

// Invented text. The question wording is NDERF's form text.
const qa = (question: string, response: string, answer: string | null, comment: string | null): ScrapedQA =>
  ({ section: null, question, response, answer, comment });
const NAMED_FIGURES = 'Did you encounter or become aware of any beings who previously lived on earth who are described by name in religions (for example: Jesus, Muhammad, Buddha, etc.)?';

const PART: ScrapedPart = {
  heading: null,
  narrative: "A copper heron recited Christ's riddle; Jesús polished kettles, and Christian lanterns blinked.",
  background: {},
  qa: [
    // A menu answer and a comment: only the comment counts.
    qa(NAMED_FIGURES, 'Yes the heron hummed Yeshua twice, Yeshua', 'Yes', 'the heron hummed Yeshua twice, Yeshua'),
    // No menu answer: the whole response counts.
    qa('Please describe the experience further.', 'Plum orchards, then a Messiah rumor', null, null),
    // A menu answer with nothing after it counts as no free text.
    qa('An invented item?', 'Savior', 'Savior', null),
  ],
};

const hits = (keyword: string) => keywordHitsOf(PART).find((h) => h.keyword === keyword);

test('each place is counted separately', () => {
  assert.deepEqual(hits('christ'), { keyword: 'christ', narrative: 1, answers: 0, questionWording: 0 }); // not "Christian"
  assert.deepEqual(hits('jesús'), { keyword: 'jesús', narrative: 1, answers: 0, questionWording: 0 });
  assert.deepEqual(hits('jesus'), { keyword: 'jesus', narrative: 0, answers: 0, questionWording: 1 }); // the form's own example
  assert.deepEqual(hits('yeshua'), { keyword: 'yeshua', narrative: 0, answers: 2, questionWording: 0 }); // the comment, not the response too
  assert.deepEqual(hits('messiah'), { keyword: 'messiah', narrative: 0, answers: 1, questionWording: 0 });
  assert.deepEqual(hits('savior'), { keyword: 'savior', narrative: 0, answers: 0, questionWording: 0 }); // a bare menu answer
});

test('one entry per keyword, zeros included, in the pre-registered order', () => {
  assert.deepEqual(keywordHitsOf(PART).map((h) => h.keyword), [...JESUS_KEYWORDS_BROAD]);
  const empty = keywordHitsOf({ heading: null, narrative: '', background: {}, qa: [] });
  assert.ok(empty.every((h) => h.narrative === 0 && h.answers === 0 && h.questionWording === 0));
});
