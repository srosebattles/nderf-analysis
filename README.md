# Who do people report encountering in near-death experiences?

This study examines accounts in the English-language archive of the Near Death Experience Research
Foundation (NDERF). It asks who people say they met, what relationship they had to them, and how
they came to identify them. A grandparent recognized on sight, a stranger later understood to be a
religious figure, and a voice whose speaker remains unknown all belong in that inquiry.

**Status.** The study is in the pilot stage. The sampling frame covers 5,902 account pages. The
first three coding passes are implemented. The next steps are to freeze the codebook, register the
plan on the Open Science Framework, and check the coding on a blind sample before the full run.
[Draft study plan](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)
· [Draft power estimate](prereg/power-estimate.md)

## Questions about encounters

Are people more likely to report meeting a deceased relative or friend than a living one? If the
person had died, did the experiencer know about the death at the time? The study also records
encounters with ancestors the experiencer never knew and children who died before birth. It asks
which animals people report meeting, whether they knew the animal, and whether pets appear
alongside their owners.

The draft plan specifies three primary tests.

- Among people with a qualifying experience, how often does someone identify a being they
  encountered as Jesus? The draft plan uses 18% as its benchmark in testing J. Steve Miller’s
  estimate.
- In countries where Christianity is the largest religion, how often do people who were
  non-Christian before the experience report meeting Jesus, and how often do Christians report
  meeting a named figure from outside their tradition? The study accounts for figures shared across
  traditions. Moses, for example, also belongs to Christianity and therefore falls outside the
  second count.
- How often do people explicitly identify a figure as the Virgin Mary? The study asks whether the
  overall rate is below 1% and whether Catholics report her more often than Protestants.

The study also asks whether experiencers say the experience itself conveyed particular creedal
doctrines. For example, the coding distinguishes a teaching about resurrection during an episode
from a belief about resurrection the person describes holding afterward. A separate follow-on study
will ask whether distinctive details from widely read NDE accounts appear in later reports. The
plan sets out the predictions, exploratory questions, and criteria for interpreting each primary
result. [Study decisions](schema/DECISIONS.md) ·
[Named figures and their religious traditions](schema/tables/NAMED_FIGURES.md) ·
[Sources for the follow-on study](schema/tables/MEDIA_SOURCES.md)

## How an encounter is counted

An account is a page in the archive. It can describe several episodes, and a single episode can
include several encounters. The eligibility rules apply to each episode. If a page describes an
experience during an illness and a later dream, a relative who appears only in the dream counts
toward the dream comparison. For each kind of encounter, a person counts once if they report it in
any qualifying episode. The resulting rates describe the archive’s self-selected contributors.
[Eligibility rules](resolve/area1.ts) · [Codebook](schema/DECISIONS.md)

Suppose someone encounters an unfamiliar woman, then sees a painting of Mary years later and
comments on the resemblance. The codebook preserves the resemblance, when the comparison arose, and
where the person describes it. The primary Marian measure requires an explicit, asserted
identification. The plan also asks how the result changes when tentative identifications and
resemblances are included.
[Identity and certainty](schema/DECISIONS.md#identity-how-and-when-a-being-was-identified) ·
[Encounter rules](resolve/area3.ts)

## From an archive page to a study record

The companion [scraper](https://github.com/srosebattles/nderf-scraped) supplies the parsed
narratives, questionnaire responses, and NDERF’s editorial fields. This repository contains the
analysis code and the definitions it applies to those records.

1. **Read the form.** Rules extract dates, editorial labels, questionnaire items, and the answers
   selected. The record distinguishes a question missing from an older form from a question the
   person answered in the negative.
   [Example derived record](derive/README.md#reading-a-derived-record)
2. **Code the account.** A Claude language model reads the narrative and questionnaire under a neutral
   account ID. NDERF’s classification and editorial tags stay outside its input. Three passes
   identify the episodes and background, record the beings encountered, and code doctrinal
   statements and mentions of Jesus. The software checks the output against a schema and locates
   supporting quotations in the source text. [Coding instructions](prompts/) ·
   [Example coded record](pipeline/README.md#reading-a-first-run-record)
3. **Apply the study definitions.** Rules combine the coded evidence with the form data to
   determine which episodes qualify, the person’s prior religion, and which encounters meet each
   definition. Keeping the source of a claim makes it possible to compare identifications in the
   free narrative with those elicited by a questionnaire item. [Analysis rules](resolve/README.md)

A coding run records the model, the prompt and schema fingerprints, and the earlier runs it draws
on. If a run stops partway through, the runner checks those settings before resuming. That keeps a
prompt change halfway through a batch from silently producing two sets of answers under the same
run ID. [Run implementation](pipeline/run-pass.ts)

The study sets aside 50 practice pages for developing the codebook and prompts. The plan excludes
those pages from primary and secondary tests and retains them in descriptive totals. To check
whether the model interprets the accounts as intended, Sarah Rose Battles will independently code
the main outcomes on 200 reserved pages before seeing the models’ answers. Another 100 pages are
reserved for a fresh check if the first one falls short. A second model will code a random tenth of
the corpus to measure agreement. [Sample design](samples/README.md) ·
[Validation plan](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)

## Run the checks

With Git and Node.js 22.18 or later installed, run the following in a terminal.

```sh
git clone https://github.com/srosebattles/nderf-analysis.git
cd nderf-analysis
npm ci
npm run typecheck
npm test
```

`npm ci` installs the versions in the lockfile. The type check and test suite run with the public
checkout. The pipeline tests use a stand-in for Claude, so they run without a model account or
private data. The coder-input function and its test show exactly which fields a model receives.
[Coder input](pipeline/coder-input.ts) · [Pipeline tests](pipeline/run-pass.test.ts)

## What is public, and why

The codebook, coding prompts, reference tables, and sample IDs are public. The archive pages and
raw model responses stay private because they contain the authors’ account text. The publication
plan calls for releasing derived and coded records. Evidence locations let someone with access to
the source trace a code back to the passage behind it. The project uses `npm run check:overlap` to
look for phrases shared with the private accounts before committing public material.
[Project tools](tools/README.md)

## Citation and licenses

Please cite Sarah Rose Battles when using the study materials. Software, tests, fixtures, and build
configuration use the MIT license. Project-authored documentation, prompts, reference tables
(including tables written in TypeScript), sample ID lists, and future data releases and results use
CC BY 4.0. NDERF’s accounts, identifiers and editorial material, and the underlying Pew and UN data
retain their own terms. [Citation details](CITATION.cff) · [MIT](LICENSE) ·
[CC BY 4.0](LICENSE-DATA)
