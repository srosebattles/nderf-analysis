// The statistics behind the power estimate (tools/power-estimate.ts): Wilson intervals, exact
// binomial chances, and exact conditional intervals for an odds ratio, judged over seeded
// simulations.

const Z95 = 1.959964;

/** Wilson score interval. */
export function wilson(k: number, n: number, z = Z95): [number, number] {
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

/** The binomial distribution's probabilities, 0..n. */
export function binomialPmf(n: number, p: number): number[] {
  const out = new Array<number>(n + 1);
  let logP = n * Math.log1p(-p);
  out[0] = Math.exp(logP);
  for (let k = 1; k <= n; k++) {
    logP += Math.log((n - k + 1) / k) + Math.log(p) - Math.log1p(-p);
    out[k] = Math.exp(logP);
  }
  return out;
}

/** Exact probability that the Wilson interval meets a condition, given the true rate. */
export const probWilson = (n: number, p: number, holds: (lo: number, hi: number) => boolean) =>
  binomialPmf(n, p).reduce((s, pk, k) => {
    const [lo, hi] = wilson(k, n);
    return holds(lo, hi) ? s + pk : s;
  }, 0);

/** Seeded generator (mulberry32), so every run gives the same draws. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A binomial draw by inversion. */
export function drawBinomial(n: number, p: number, u: () => number): number {
  const q = u();
  let k = 0;
  let pk = Math.pow(1 - p, n);
  let cum = pk;
  while (cum < q && k < n) {
    pk *= ((n - k) / (k + 1)) * (p / (1 - p));
    k += 1;
    cum += pk;
  }
  return k;
}

export const REPLICATES = 4000;

const LOG_FACT: number[] = [0];
const logFact = (n: number): number => {
  for (let k = LOG_FACT.length; k <= n; k++) LOG_FACT.push(LOG_FACT[k - 1] + Math.log(k));
  return LOG_FACT[n];
};
const logChoose = (n: number, k: number) => logFact(n) - logFact(k) - logFact(n - k);

/** Given a of n1 and c of n2 with a claim, the two tails of a's distribution conditional on the
 *  total, when the true odds ratio is psi (Fisher's noncentral hypergeometric distribution). */
export function tails(a: number, n1: number, c: number, n2: number, psi: number): { atLeast: number; atMost: number } {
  const t = a + c;
  const lo = Math.max(0, t - n2);
  const hi = Math.min(n1, t);
  const logW: number[] = [];
  for (let x = lo; x <= hi; x++) logW.push(logChoose(n1, x) + logChoose(n2, t - x) + x * Math.log(psi));
  const max = Math.max(...logW);
  const w = logW.map((l) => Math.exp(l - max));
  const total = w.reduce((s, v) => s + v, 0);
  const i = a - lo;
  return {
    atLeast: w.slice(i).reduce((s, v) => s + v, 0) / total,
    atMost: w.slice(0, i + 1).reduce((s, v) => s + v, 0) / total,
  };
}

/** Whether the exact conditional interval for the odds ratio (the one Fisher's exact test
 *  gives), at the given two-sided level, lies entirely above or entirely below psi. With no
 *  claims in either group the interval is unbounded, so neither holds. */
export const exactAbove = (a: number, n1: number, c: number, n2: number, psi: number, level: number) =>
  a + c > 0 && tails(a, n1, c, n2, psi).atLeast < (1 - level) / 2;
export const exactBelow = (a: number, n1: number, c: number, n2: number, psi: number, level: number) =>
  a + c > 0 && tails(a, n1, c, n2, psi).atMost < (1 - level) / 2;

/** Simulated chance that a test on the two groups' counts comes out a given way. */
export function probOddsRatio(n1: number, p1: number, n2: number, p2: number, holds: (a: number, c: number) => boolean, seed: number): number {
  const u = rng(seed);
  let hits = 0;
  for (let r = 0; r < REPLICATES; r++) {
    const a = drawBinomial(n1, p1, u);
    const c = drawBinomial(n2, p2, u);
    if (holds(a, c)) hits += 1;
  }
  return hits / REPLICATES;
}
