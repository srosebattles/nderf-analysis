# resolve/: pre-registered rules

Rules that turn coded and derived records into the variables the analysis uses. Nothing here is
coded by the model, and nothing is stored: the views are computed when the analysis runs. Each
rule is defined in [DECISIONS.md](../schema/DECISIONS.md) before any coded result exists, written
here as code, and pinned by tests, so the analysis can't drift from the registration. Each view
records the rule version that computed it (`ruleVersion`).

The shapes of the views are the `Resolved*` schemas at the end of
[codebook-schema.ts](../schema/codebook-schema.ts).

| File | Computes | Defined in |
|---|---|---|
| [`area1.ts`](area1.ts) | Which episodes qualify, their flags, and the first qualifying episode; the original language and whether the page was translated; the person's country: where they're from before where they live, and within that their own words before NDERF's tags and the search app's quick facts; NDERF's AI guess only as a last resort; otherwise presumed US for an untranslated English page, or unknown. | [Area 1](../schema/DECISIONS.md#area-1-eligibility-and-provenance), "Which episodes qualify, as resolved" and "Country and language, as resolved" |
| [`area2.ts`](area2.ts) | The person's religion, prior and current, from the menu answer and the religion statements the coder found. | [Area 2](../schema/DECISIONS.md#area-2-religious-background), "Resolving religion" |
| [`area3.ts`](area3.ts) | Per being met: whether it was ever identified, where it was reported, and Mary's level. Per account: how far up the Jesus ladder it reaches. | [Area 3](../schema/DECISIONS.md#area-3-encounters), "Computed views" |

## The Jesus ladder

Nested definitions of "reports Jesus," loosest first. An account on a rung is on every looser
rung in its group, and the view refuses a record where that fails.

1. A keyword (`jesus`, `christ`, and, in the broad list, other spellings and titles) anywhere on
   the page, NDERF's own question wording included; then only in the person's own words.
2. Any coded mention; then a mention that affirms Jesus himself (not an idiom, a church's name,
   or a person's name); then one about the experience itself.
3. A being in a qualifying episode with a Jesus claim; then not just a resemblance; then stated
   in the narrative; then identified during the experience; then announced or recognized, and
   asserted; then asserted with no passage hedging it anywhere.

The keyword rungs reproduce a naive search of the website, so they can disagree with the coded
rungs either way: a person named Jesús, or "the Lamb," which no keyword matches.

## Tests

[`area1.test.ts`](area1.test.ts) and [`area2.test.ts`](area2.test.ts), on invented records.
Area 3's rules are tested in [codebook-schema.test.ts](../schema/codebook-schema.test.ts),
because they share its invented records.

## Status

Built and tested. The analysis that calls them isn't built yet.
