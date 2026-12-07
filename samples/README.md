# samples/: practice set, holdout, and reserve

Lists of account IDs, drawn with a fixed seed before any coding. IDs only: nothing here holds
account text.

| File | What it is | Size | Who may read the pages |
|---|---|---|---|
| [`ranking.json`](ranking.json) | Every account, ranked. The frame for every sample. | 5,902 | |
| [`practice.json`](practice.json) | The first pages in the ranking, drawn in rounds. Read freely while the codebook is built, and excluded from the primary and secondary tests. | 50 (round 1) | anyone working on the codebook |
| [`holdout.json`](holdout.json) | The last pages in the ranking. The blind check of the coder's accuracy. | 200 | nobody until the freeze |
| [`reserve.json`](reserve.json) | Just above the holdout. Used only if the holdout check fails. | 100 | nobody unless the holdout check fails |

## How the draw works

[`draw.ts`](draw.ts) ranks every account by the SHA-256 hash (in hex) of `20261101:<account ID>`,
lowest first. Because the ranking depends only on the seed and the IDs, not on file order or a
random number generator, anyone can reproduce it in any language. Practice rounds grow down from
the top; the holdout is reserved from the bottom, with the reserve just above it, so no two
samples can overlap.

The ranking is saved, not just the seed: if a later crawl adds accounts, the saved ranking
stays the frame. It records the data commit it was drawn from, and the one page left out of it
(a page with no account on it, only a notice that the account moved).

```bash
node samples/draw.ts <path to nderf-raw-data>
```

Run against the data commit that `ranking.json` records, it reproduces the saved files exactly.

How the holdout check and the reserve are used is in
[DECISIONS.md, "Pre-registration, the holdout, and the two models' disagreements"](../schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements).
