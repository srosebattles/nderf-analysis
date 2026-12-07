import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACES } from '../../derive/editorial.ts';
import { countryRow, countrySide, countryTable, largestReligion, supplementRow } from './countries.ts';

const SHARES = { christian: 10, muslim: 5, unaffiliated: 80, buddhist: 3, hindu: '<0.1', jewish: '<0.1', other: 2 } as const;

test('the largest religion sets the unaffiliated aside, and a tie throws', () => {
  assert.equal(largestReligion(SHARES), 'christian');
  assert.equal(largestReligion({ ...SHARES, christian: '<0.1' }), 'muslim');
  assert.throws(() => largestReligion({ ...SHARES, muslim: 10 }));
});

test('one row per code; the Channel Islands are two codes', () => {
  assert.equal(countryTable().rows.length, 202);
  assert.deepEqual(countryTable().rows.filter((r) => r.pewPlace === 'Channel Islands').map((r) => r.code), ['GG', 'JE']);
});

test('no country changes side between 2010 and 2020', () => {
  const flips = countryTable().rows.filter((r) => (r.largest2010 === 'christian') !== (r.largest2020 === 'christian'));
  assert.deepEqual(flips.map((r) => r.code), []);
});

test('the sides DECISIONS.md describes', () => {
  for (const code of ['US', 'GB', 'SE', 'CZ', 'NL', 'EE', 'FR', 'AU', 'HK']) assert.equal(countrySide(code), 'christian', code);
  for (const code of ['IN', 'CN', 'IR', 'JP', 'NG', 'LB']) assert.equal(countrySide(code), 'not_christian', code);
});

test("places the 2025 appendix doesn't list get a side from a written source", () => {
  const t = countryTable();
  assert.equal(t.supplements.length, 41);
  assert.deepEqual(t.uninhabited.map((r) => r.code), ['AQ', 'BV', 'GS', 'HM', 'IO', 'TF', 'UM']);
  assert.equal(supplementRow('MC')?.source, 'pew_2012');
  assert.equal(countrySide('MC'), 'christian');
  assert.deepEqual(supplementRow('SX')?.shares2010, supplementRow('BQ')?.shares2010); // both from the Netherlands Antilles
  assert.equal(countrySide('CC'), 'not_christian'); // census: mostly Muslim
  assert.equal(countrySide('CX'), 'not_christian');
  assert.equal(countrySide('NF'), 'christian');
  assert.equal(supplementRow('AX')?.source, 'belongs_to');
  assert.equal(countrySide('AQ'), null); // no permanent population
  assert.equal(countrySide('ZZ'), null);
});

test("every country NDERF's tags and quick facts can name is in Pew's 2025 table", () => {
  // Isle of Man and the US minor islands come only from the search site's AI-inferred country,
  // which the cross table never uses.
  const aiOnly = new Set(['IM', 'UM']);
  const codes = new Set(Object.values(PLACES).filter((c): c is string => c !== null && !aiOnly.has(c)));
  assert.deepEqual([...codes].filter((c) => !countryRow(c)), []);
});
