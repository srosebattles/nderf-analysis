import assert from 'node:assert/strict';
import { test } from 'node:test';
import { binomialPmf, drawBinomial, exactAbove, exactBelow, probWilson, rng, tails, wilson } from './power-stats.ts';

const close = (a: number, b: number, tol = 1e-4) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test("Wilson interval matches Miller's 18 of 100 (11.7 to 26.7 percent)", () => {
  const [lo, hi] = wilson(18, 100);
  close(lo, 0.1166, 1e-3);
  close(hi, 0.2668, 1e-3);
});

test('binomial probabilities sum to one, and exact chances follow from them', () => {
  close(binomialPmf(50, 0.1).reduce((s, p) => s + p, 0), 1);
  close(probWilson(10, 0.5, () => true), 1);
});

test("the conditional tails at odds ratio 1 are Fisher's exact test", () => {
  // One claim in 22 against none in 300: P(at least one in the first group | one claim) = 22/322.
  close(tails(1, 22, 0, 300, 1).atLeast, 22 / 322);
  // Two against none: C(22,2)/C(322,2).
  close(tails(2, 22, 0, 300, 1).atLeast, 231 / 51681);
  assert.equal(exactAbove(1, 22, 0, 300, 1, 0.95), false);
  assert.equal(exactAbove(2, 22, 0, 300, 1, 0.95), true);
});

test('with no claims at all, the interval is unbounded either way', () => {
  assert.equal(exactAbove(0, 50, 0, 50, 1, 0.95), false);
  assert.equal(exactBelow(0, 50, 0, 50, 1, 0.95), false);
});

test('seeded draws repeat, and their mean is near n times p', () => {
  const draw = (seed: number) => { const u = rng(seed); return Array.from({ length: 2000 }, () => drawBinomial(100, 0.05, u)); };
  assert.deepEqual(draw(7), draw(7));
  close(draw(7).reduce((s, k) => s + k, 0) / 2000, 5, 0.2);
});
