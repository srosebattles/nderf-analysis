import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderForCoder } from '../pipeline/coder-input.ts';
import { findQuote, placeText } from '../pipeline/locate.ts';
import type { ScrapedAccount } from './input.ts';
import { withUnattachedText } from './load.ts';

// Invented accounts.
const part = (over: object) => ({ heading: null, narrative: 'The barge drifted under the willows.', background: {}, qa: [], ...over });
const account = (...parts: object[]): ScrapedAccount => ({ id: '1example_x_nde', sha256: null, parts: parts.map(part) });

test('text the scraper left apart joins the end of its part\'s narrative, under its heading', () => {
  const joined = withUnattachedText(account({ other_text: [{ section: 'A later note', text: 'The willows spoke.' }, { section: null, text: 'So did the barge.' }] }, {}));
  assert.equal(joined.parts[0].narrative, 'The barge drifted under the willows.\n\nA later note\nThe willows spoke.\n\nSo did the barge.');
  assert.equal(joined.parts[1].narrative, 'The barge drifted under the willows.');
  assert.deepEqual(withUnattachedText(joined), joined); // joined once only
  // The coder sees it, and its quotes are found there; offsets into the original narrative don't move.
  assert.match(renderForCoder(joined, 'A0001').text, /The willows spoke\./);
  const text = placeText(joined, { kind: 'narrative', part: 0 })!;
  assert.deepEqual(findQuote(text, 'under the willows'), findQuote('The barge drifted under the willows.', 'under the willows'));
  assert.ok(findQuote(text, 'the willows spoke'));
});

test('an account whose only text was left apart gets a narrative; every other account is unchanged', () => {
  assert.equal(withUnattachedText(account({ narrative: '', other_text: [{ section: 'Heading', text: 'All of it.' }] })).parts[0].narrative, 'Heading\nAll of it.');
  const plain = account({ other_text: [] }, {});
  assert.equal(withUnattachedText(plain), plain);
});
