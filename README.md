# Who do people report encountering in near-death experiences?

This study examines accounts in the English-language archive of the
[Near Death Experience Research Foundation (NDERF)](https://www.nderf.org). It asks who people say
they met, what relationship they had to them, and how they came to identify them. A grandparent recognized on sight, a stranger later understood to be a
religious figure, and a voice whose speaker remains unknown all belong in that inquiry.

**Status.** The study is in the pilot stage. There are no archive-wide results yet.
The sampling frame covers 5,902 account pages. The first three coding passes are implemented. The next steps are to freeze the codebook, register the
plan on the Open Science Framework, and check the coding on a blind sample before the full run.
[Draft study plan](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)
· [Draft power estimate](prereg/power-estimate.md)

## Questions about encounters

Are people more likely to report meeting a deceased relative or friend than a living one? If the
person had died, did the experiencer know about the death at the time? The study also records
encounters with ancestors the experiencer never knew and children who died before birth. It asks
which animals people report meeting, whether they knew the animal, and whether pets appear
alongside their owners.

Two of the study’s questions grew out of J. Steve Miller’s *Is Christianity Compatible with
Deathbed and Near-Death Experiences?* (2023). Miller, a philosopher who has taught at Kennesaw
State University, argues that the frequency with which people report meeting Jesus, including
people from other religious backgrounds, matters for Christian apologetics. Miller reviewed 141 consecutive
NDERF accounts. Of the 100 he retained after exclusions, 18 people reported seeing Jesus. The
study plan describes how to check which archive pages correspond to his original sample.
[Miller’s account of his argument](https://www.epsociety.org/wp-content/uploads/2024/11/Miller_Near-Death-Experiences-for-Philosophers-and-Apologists-2024-EPS-Paper-101624.pdf#page=10)
· [How the study matches Miller’s figures](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)

The draft plan specifies three primary tests.

- How does the share of people who report a Jesus encounter compare with Miller’s 18%? Among people
  with a qualifying experience, the primary measure counts anyone who identifies a being as Jesus,
  tentatively suggests it was Jesus, or describes the being as resembling Jesus.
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
2. **Code the account.** Two language models, one from Anthropic and one from OpenAI, each read every
   narrative and questionnaire under a neutral account ID, separately and with the same instructions. NDERF’s classification and editorial tags stay outside its input. Three passes
   identify the episodes and background, record the beings encountered, and code doctrinal
   statements and mentions of Jesus. The software checks the output against a schema and locates
   supporting quotations in the source text. [Coding instructions](prompts/) ·
   [Example coded record](pipeline/README.md#reading-a-first-run-record)
3. **Apply the study definitions.** Rules combine the coded evidence with the form data to
   determine which episodes qualify, the person’s prior religion, and which encounters meet each
   definition. Keeping the source of a claim makes it possible to compare identifications in the
   free narrative with those elicited by a questionnaire item. [Analysis rules](resolve/README.md)

## Design decisions and tradeoffs

Sarah Rose Battles designed the study and used Claude Code to develop the codebook and implement
the pipeline. Three choices shape what a coding run can show.

**How much to ask in the first reading.** Recording who was present requires reading every account.
Recording a pet’s relationship to its owner requires a closer reading of accounts involving animals.
The first run therefore identifies encounters across the archive. Later passes will return to selected accounts
for details such as an animal’s role or a relative’s apparent age. This reduces the number of
judgments that have to be piloted and validated together. A missed encounter has a cost. If a
later detail pass uncovers another being, the plan calls for logging the omission and keeping
the original count. [Fields deferred to later passes](schema/passes.ts) ·
[First-run decisions](schema/DECISIONS.md#what-the-first-run-codes-and-what-waits)

**How to compare two coders.** One page can describe several episodes. If two models divide
the page differently, they can agree about whom the person met and still attach the encounter
to different episodes. The study therefore compares the two coders person by person: does each say that
this person met Jesus, or a deceased relative? Each model works from its own reading of the page, start
to finish, and neither sees the other’s. The cost is that single encounters can’t be matched one to one.
[Encounter pass](pipeline/pass-b.ts) · [Coding decisions](schema/DECISIONS.md#how-the-coding-runs)

**How to resume an interrupted run.** Coding through personal Claude and ChatGPT subscriptions keeps API
charges out of the project budget, but usage limits can interrupt a batch. The runner records
completed accounts and retries the interrupted one on resumption. It checks the model, prompt,
schema, and earlier inputs before continuing under the same run ID. The version of the tool that runs
each model can change during a long run, so the log records which one handled each account.
[Run implementation](pipeline/run-pass.ts) · [Interruption and retry tests](pipeline/run-pass.test.ts)

## Checking the coding

The study sets aside fifty practice pages for developing the codebook and prompts. The plan excludes
those pages from primary and secondary tests and retains them in descriptive totals. To check
whether the model interprets the accounts as intended, Sarah Rose Battles will independently code
the main outcomes on 200 reserved pages before seeing the models’ answers. Another 100 pages are
reserved for a fresh check if the first one falls short. Both models code every account, and every test
is reported on each model’s data, with neither treated as the main result. Nobody looks at outcomes
until both have finished. The blind comparison with the author’s judgments provides the check on coding
accuracy. Two models can agree even when both misread a passage, and Claude helped write the
instructions that both follow.
[Sample design](samples/README.md) ·
[Validation plan](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)

## Limits of the evidence

The rates describe what contributors report in NDERF’s English-language archive. People choose
whether to submit an account. The study codes the version NDERF publishes, including editorial
changes and, for translated accounts, the translator’s choice of words. A phrase that signals
uncertainty about a figure’s identity may have read differently in the original submission.

Comparisons by religious background and country depend on which information the page supplies.
Older forms ask about religion in different ways, and some omit the question. Many accounts give
no country. For the primary cross-tradition comparison, the plan uses country information from
the contributor, NDERF’s tags, or the search site’s structured fields. It examines the effect of
including presumed or AI-inferred countries in a separate analysis.
[Study decisions](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements)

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

The codebook, coding prompts, reference tables, and sample IDs are public. The private repository
(`nderf-raw-data`) holds the archive pages and raw model responses, which contain the experiencers’
own words. The first-run records also stay private because they include descriptive labels for
individual accounts. The planned public release includes derived records and coded data with those
labels removed. Each coded field may copy at most six words from an account. The coding rules omit
the personal names of people the experiencer knew in ordinary life. Evidence locations let someone
with source access trace a code to its supporting passage. The project uses `npm run check:overlap` to
look for phrases shared with the private accounts before committing public material.
[Project tools](tools/README.md)

## Citation and licenses

Please cite Sarah Rose Battles when using the study materials. Software, tests, fixtures, and build
configuration use the MIT license. Project-authored documentation, prompts, reference tables
(including tables written in TypeScript), sample ID lists, and future data releases and results use
CC BY 4.0. NDERF’s accounts (including short quotations in the coded data), identifiers and
editorial material, and the underlying Pew and UN data retain their own terms.
[Citation details](CITATION.cff) · [MIT](LICENSE) ·
[CC BY 4.0](LICENSE-DATA)
