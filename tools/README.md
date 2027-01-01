# tools/: command-line scripts

The scripts behind `npm run`, and the overlap check. Each takes the path to the private data
repository (nderf-raw-data) as its first argument, and each file's opening comment explains its
options.

| Script | `npm run` | What it does |
|---|---|---|
| [`check-overlap.ts`](check-overlap.ts) | `check:overlap` | Lists every word sequence that a tracked file shares with an account (below). Run before every commit. |
| [`form-text.ts`](form-text.ts) | | Tells NDERF's question wording and menu labels apart from account text, for the overlap check. |
| [`derive.ts`](derive.ts) | `derive` | Writes derived records ([derive/](../derive/)). |
| [`check-derive.ts`](check-derive.ts) | `check:derive` | Builds every derived record and reports how well the rules read the pages, never which options were picked. |
| [`run-pass.ts`](run-pass.ts) | `pass` | Runs one coding pass ([pipeline/](../pipeline/)). Uses the author's Claude or ChatGPT plan. |
| [`join.ts`](join.ts) | `join` | Joins passes A to C into first-run records. |
| [`hand-code.ts`](hand-code.ts), [`hand-code/`](hand-code/) | `hand-code` | Opens a page on this computer for coding accounts by hand, without any model's answers (below). |
| [`score-hand-codes.ts`](score-hand-codes.ts) | `score:hand-codes` | Compares hand codes with each model's, or with another person's, and locks the pages it compares. |
| [`check-omissions.ts`](check-omissions.ts) | `check:omissions` | Lists what a joined run may have left out: declined and uncoded pages, anything withheld, suicide or overdose boxes with no matching code, and words for abuse or assault with no matching entry. With `--against`, what only one of the two coders recorded. |
| [`check-coder.ts`](check-coder.ts) | `check:coder` | Runs the passes on invented accounts with painful content and checks that nothing is missing. Uses the author's Claude or ChatGPT plan. |
| [`render-named-figures.ts`](render-named-figures.ts), [`render-visual-features.ts`](render-visual-features.ts), [`render-media-sources.ts`](render-media-sources.ts) | `render:tables` | Rewrite the tables' readable views from their source. |
| [`build-country-table.ts`](build-country-table.ts) | `build:countries` | Builds the country table from Pew's 2025 and 2012 reports and the UN's region codes. |
| [`power-estimate.ts`](power-estimate.ts), [`power-stats.ts`](power-stats.ts) | `power` | Drafts the power estimate in [prereg/](../prereg/), and the statistics behind it. |

## Coding by hand

```bash
npm run hand-code -- ../nderf-raw-data
```

Then open <http://localhost:4173>. It starts with the practice pages, which anyone working on the codebook
may read. Answers are saved as they are given, in the private repository's `hand-codes/`; commit them
there after each sitting, for a dated record.

After finishing some practice pages, compare them with the models' joined runs. This locks those pages:

```bash
npm run score:hand-codes -- ../nderf-raw-data --sample practice --records <joined run>
```

The holdout is opened with `--sample holdout`, and refuses until the codebook is frozen and the
registration is filed. To code the first twenty pages a second time, add
`--coder author-again --first 20`, then compare the two with `--against author-again`. Why it works this way is in
[DECISIONS.md](../schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements).

## The overlap check

Account text must never reach this public repository, and the check is how that is enforced.
It compares every file git tracks, or would track, with every account's narrative and free-text
answers, and lists each word sequence found in both:

- in prose and code (`.ts`, `.md`), any shared run of five words, since nothing there should
  ever be copied from an account;
- in data files (`.jsonl`), any shared run of seven words, one more than the six a field may copy,
  which catches a passage split across several fields.

It prints only the matching sequences, which are the project's own words, and how many accounts
contain each, never the accounts themselves. NDERF's question wording and menu labels are left
out, since they may be quoted.

Ordinary phrases match. The list is compared with a saved baseline in the private repository
(`notes/overlap-baseline.md`); anything new is reworded before the commit and logged privately,
with its date, so the registration can disclose what the check revealed.

```bash
npm run check:overlap -- <path to nderf-raw-data>               # every tracked file
npm run check:overlap -- <path to nderf-raw-data> README.md     # only the files named
```
