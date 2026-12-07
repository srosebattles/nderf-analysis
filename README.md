# nderf-analysis

A pre-registered content analysis of who people say they met in roughly 5,900
near-death-experience (NDE) reports archived by [NDERF](https://www.nderf.org) between 1998 and
2026. It has two aims: to test a few stated questions about Jesus, and about the Virgin Mary, and
to describe, with no predictions, everyone else people report meeting, sorted into categories such
as family, friends, angels, figures from other religions, beings of light, and animals.

Each account becomes data in three layers: rules that read what can be read mechanically, a large
language model (LLM) that codes what needs judgment against a fixed codebook, and pre-registered
rules that combine the two into the variables the analysis uses.

This repository holds the codebook, the rules, the coding pipeline, the pre-registered tables,
the samples, and the pre-registration materials. It holds no account text: the accounts are
copyrighted by NDERF and the people who wrote them (see [What is public](#what-is-public-and-why)).

## Status (December 7, 2026)

**Before the freeze. No full run yet, and no results.** No account text outside the fifty-page
practice set has been read, and no other account has been coded.

- **Done:** the codebook (schema `v4-draft`) for all four areas, revised after trial-coding the
  practice pages; the pre-registered tables; the samples; the rules-only derived file (built and
  tested, written so far only for the practice pages); coding passes A to C, piloted with both
  coding models on the practice pages; the join that builds one first-run record per account;
  the resolvers for areas 1 to 3; every pre-registration decision; a draft power estimate.
- **Next:** the author writes the pre-registration from [DECISIONS.md](schema/DECISIONS.md);
  then the freeze (versions lose "draft," the commit is tagged, and the plan is registered on
  OSF Registries); then the check on the blind holdout; then the full run, the analysis, and a
  write-up on this repository's GitHub Pages.

**How it was built.** A one-person hobby project. The author makes every design and modeling
decision and reviews the work; Claude, Anthropic's AI model, working in Claude Code, writes most
of the code and drafts, and the coding prompts are piloted against the author's hand-coding.

## Start here

- **If you study NDEs and want to read the data,** go to [Reading the data](#reading-the-data).
  You don't need to run any code.
- **If you're a developer,** go to [Setup and commands](#setup-and-commands) and
  [How the data flows](#how-the-data-flows).
- **If you're judging the engineering,** go to
  [Design decisions and tradeoffs](#design-decisions-and-tradeoffs) and
  [Known limitations](#known-limitations).

Terms used throughout are defined in the [glossary](#glossary).

## The questions

The project began with J. Steve Miller's book (2023), which reports that about 18% of the NDERF
experiencers he read saw Jesus, and argues that Jesus appears to people across religious
traditions. The three primary questions:

1. Does the 18% hold across the whole archive?
2. In countries whose largest religion is Christianity, do people who weren't Christian before
   the experience report Jesus more readily than Christians report other traditions' figures?
3. Do fewer than 1% of people report meeting the Virgin Mary, and do Catholics report her
   more often than Protestants?

Each has one confirmatory measure and a stated threshold for how its result is read. The
secondary questions are stated predictions, each reported whatever the result:

- **Doctrine taught in the experience.** Fewer than 1% of people say the experience itself
  conveyed, showed, or taught any of six creedal doctrines (the virgin birth, the resurrection of
  Jesus, a general resurrection, a final judgment, the Trinity, the divinity of Jesus), counted
  once for affirming them and once for denying or reinterpreting them. People's own views,
  before or after, are reported with no threshold.
- **The dead against the living.** People who meet someone they knew in life meet the dead about
  three times as often as the living, as in Kelly's (2001) counts.
- **Animals.** Dead against living animals the person knew, and dead pets against dead people.
- **How Jesus is identified.** Non-Christians identify him afterward more often than Christians do.
- **Mary and prior devotion.** Catholics who say they were devoted to Mary before the experience,
  against other Catholics.
- **Rare beings.** Non-religious historical figures, folkloric beings, and mechanical beings are
  each rare (under 1%); the last two, with extraterrestrials, are controls that shouldn't differ
  by religion.
- **Miller's two other claims.** Jesus is mostly met as a distinct being identified during the
  experience, not a light given his name afterward; and the Jesus rate is set beside the rates of
  meeting the dead and of a life review.

The other aim is descriptive. Every being a person reports meeting, identified or not, is filed
under one or more of 28 categories, and the exploratory questions describe what turns up, with no
prediction: which relatives people meet (parents, grandparents, children who died before birth,
ancestors they never met), which kinds of friends, which animals, and pets met alongside their
owners.

Area 4, whether distinctive details from widely read NDE books turn up in later accounts, is a
follow-on study with its own pre-registration. All of it is defined in
[DECISIONS.md, "Pre-registration, the holdout, and the two models' disagreements"](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements).

## How the data flows

```
nderf.org ──crawl──▶ raw pages ──parse──▶ parsed accounts          (nderf-scraped; output private)
                                               │
                 ┌─────────────────────────────┼──────────────────────────────┐
                 ▼                                                            ▼
     derive/: rules, no model                            pipeline/: the LLM coder, passes A to C
     one derived record per account                      raw output, then one first-run record
     (questionnaire answers, dates,                      per account (episodes, beings met,
      NDERF's labels and tags)                            religion, mentions of Jesus, doctrine)
                 │                                                            │
                 └──────────────────────────────┬─────────────────────────────┘
                                                ▼
                             resolve/: pre-registered rules combine the two
                             (which episodes qualify, country, prior religion,
                              the Jesus ladder, Mary's levels)
                                                ▼
                                    the analysis, as registered
```

1. **Scrape.** [nderf-scraped](https://github.com/srosebattles/nderf-scraped) downloads every
   account page and parses each into a record: narratives, the questionnaire's questions and
   answers, and NDERF's labels. Its output lives in the private data repository.
2. **Derive.** [`derive/`](derive/) reads what needs no judgment, such as which questionnaire
   form a page used, the menu option picked on each tracked item, dates, and NDERF's own tags,
   into one record per account.
3. **Code.** [`pipeline/`](pipeline/) sends each account to the coder three times (passes A, B,
   and C), each a fresh call with its own prompt from [`prompts/`](prompts/), and checks every
   answer against the schema. A join builds one first-run record per account.
4. **Resolve.** [`resolve/`](resolve/) applies rules fixed before any coded result exists, such
   as which episodes qualify, the person's country, their religion before the experience, and
   how far up the Jesus ladder an account reaches.
5. **Analyze.** Not built yet: the registered tests run on the resolved variables.

## The repositories

| Repository | Visibility | What it holds |
|---|---|---|
| [nderf-scraped](https://github.com/srosebattles/nderf-scraped) | public | The crawler and parser. No account text. |
| nderf-analysis (this one) | public | Codebook, rules, pipeline, resolvers, pre-registered tables, samples, pre-registration materials. No account text. |
| nderf-raw-data | private | The scraped pages and parsed accounts, the coder's raw output, the first-run records, the practice derived file, review notes, and logs of everything seen of the corpus. |

### What is public, and why

NDERF's terms say the accounts are jointly copyrighted by NDERF and the experiencers and may be
used "exclusively for private, personal, or research use." So:

- **Never public:** account text; the coder's raw output, which holds quotes; the first-run
  records, which hold short labels describing each account; review notes.
- **Public:** code, the codebook, the tables, and coded data in the project's own words. Coded
  data copies at most six words from an account in any field (a term, a name, a title), and
  never the personal name of anyone known in ordinary life.
- **Checked before every commit:** the overlap check (`npm run check:overlap`) compares every
  tracked file with every account and lists any five-word sequence they share (seven-word, in
  data files). Ordinary phrases match; anything else is reworded and logged privately.

## Folder map

| Folder | What's in it |
|---|---|
| [`schema/`](schema/) | The codebook as zod schemas, every decision behind it ([DECISIONS.md](schema/DECISIONS.md)), and the pre-registered tables ([`schema/tables/`](schema/tables/)). |
| [`derive/`](derive/) | Rules that build the derived record from a parsed account. |
| [`pipeline/`](pipeline/) | The LLM coding pipeline: one fresh coding call per account per pass, validation, retries, and the join. |
| [`prompts/`](prompts/) | The coder's instructions: shared conventions and one file per pass. |
| [`resolve/`](resolve/) | Pre-registered rules that compute the analysis variables. |
| [`samples/`](samples/) | The seeded practice set, blind holdout, and reserve, as lists of account IDs. |
| [`tools/`](tools/) | The command-line scripts behind `npm run`, and the overlap check. |
| [`prereg/`](prereg/) | Pre-registration materials: the literature search and the draft power estimate. |

## Reading the data

You don't need to run anything to read the records. Each record is one line of JSON (a
`.jsonl` file holds one record per line), and any JSON viewer will show it. Until the freeze,
the only data published here are the samples and the tables; the derived file is published at
the freeze, and coded data after the full run. The two READMEs linked below show invented
records in the meantime.

**The files.** Each is keyed by NDERF's account ID, which is also its page's name on nderf.org
(`1example_x_nde` is the project's invented example ID).

| File | Made by | One record per | Where | When |
|---|---|---|---|---|
| Derived file (`derived/accounts.jsonl`) | rules ([`derive/`](derive/)) | account | private now; published here at the freeze | the full file is generated at the freeze |
| Raw coder output (`llm-raw/<run>/`) | the LLM ([`pipeline/`](pipeline/)) | account, per pass | private | per run |
| First-run records (`first-run/<name>.jsonl`) | passes A to C, joined | account | private | after each full set of passes |
| Coded data | an export of the first-run records without their labels | account | published here | not built yet |

**How to read a record, field by field:** the derived record is explained in
[derive/README.md](derive/README.md), and the first-run record in
[pipeline/README.md](pipeline/README.md), each with an invented example.

**Three kinds of missing.** Many fields say `"status": "not_asked"` (the item wasn't on that
page's questionnaire form), `"not_stated"` (asked, or answerable from the narrative, with nothing
said), or `"stated_none"` (the person said there was none). They are never merged.

**Evidence.** Coded values carry evidence: where in the account the value comes from (the
narrative, or a numbered questionnaire item) and, for the coder's values, character offsets into
that text. Offsets point into the private text: with access to the accounts you can find the
exact words, and the published data holds only the offsets, never the words.

**Where each definition lives.** [DECISIONS.md](schema/DECISIONS.md) holds every definition,
each decision dated:

| Topic | Section |
|---|---|
| Who and what qualifies; dates; country and language | [Area 1](schema/DECISIONS.md#area-1-eligibility-and-provenance) |
| Religion: prior, and current | [Area 2](schema/DECISIONS.md#area-2-religious-background) |
| Beings met, identity claims, Mary, mentions of Jesus, doctrine, how the memory came to be told | [Area 3](schema/DECISIONS.md#area-3-encounters) |
| Details from widely read books | [Area 4](schema/DECISIONS.md#area-4-influence-from-widely-read-accounts) |
| What each coding pass does | [How the coding runs](schema/DECISIONS.md#how-the-coding-runs) |
| The questions, thresholds, holdout check, and tests | [Pre-registration](schema/DECISIONS.md#pre-registration-the-holdout-and-the-two-models-disagreements) |
| The tables of figures, Marian titles, and visual features | [Pre-registered tables](schema/DECISIONS.md#pre-registered-tables) |
| What is still open | [Open](schema/DECISIONS.md#open) |

### What the data can't tell you

- **Whether anything happened as described.** The codes describe what people wrote, not what
  they experienced, and not whether it was real.
- **What people first submitted.** The text is NDERF's public version, lightly edited by NDERF
  and, for about one account in seven, translated. Editing can change wording and
  capitalization, and how much it changed can't be measured from the public pages.
- **Who submits.** NDERF's submitters choose themselves. The archive is in English (some accounts
  translated into it), and most of its pages appear to come from the US. Rates describe this
  archive, not everyone who comes near death.
- **Religion and country for every account.** Older questionnaire forms ask about religion
  differently or not at all, and many pages never name a country; the rules for filling gaps
  are pre-registered, and the gaps are reported.
- **Anything the coder missed.** Coding is checked against the author's hand-coding on the
  200-page holdout, and a second model codes a random tenth for agreement; errors both models
  share can still slip through, and the reported accuracy is the measure of that.

## Setup and commands

You need Node 22.18 or later, which runs the TypeScript directly with no build step.

```bash
npm install
npm run typecheck
npm test
```

Most commands read the private data repository (nderf-raw-data), whose path is their first
argument. Without access to it, `typecheck` and `test` still work.

| Command | What it does |
|---|---|
| `npm run typecheck` | Type-checks every folder (`tsc --noEmit`). |
| `npm test` | Runs every test (`node --test`). |
| `npm run check:overlap -- <data>` | Lists word sequences any tracked file shares with an account. Run before every commit. |
| `npm run check:derive -- <data>` | Builds every derived record and reports how well the rules read the pages, without showing which options were picked. |
| `npm run derive -- <data> --practice` | Writes the practice pages' derived records into the data repository. `--all` refuses until the freeze. |
| `npm run pass -- <data> --pass <pass-a\|pass-b\|pass-c> --model <model ID> --practice --run-id <name>` | Runs one coding pass, under a run ID named by role (`pass-a-main-1`); passes B and C also name the runs they build on ([pipeline/README.md](pipeline/README.md)). Uses the author's Claude plan. |
| `npm run join -- <data> --pass-a <run> --pass-b <run> --pass-c <run> --out <name>` | Joins three passes into first-run records. |
| `npm run render:tables` | Rewrites the tables' readable Markdown views from their source. |
| `npm run build:countries -- <three source files>` | Rebuilds the country table from Pew's and the UN's published files. |
| `npm run power -- <data>` | Redrafts the power estimate from metadata and published rates. |

Continuous integration runs the typecheck and tests on every push. The overlap check can't run
there, since it needs the private data.

## Design decisions and tradeoffs

**Schema first, in zod.** The codebook is code: [`schema/codebook-schema.ts`](schema/codebook-schema.ts)
defines every field and allowed value once, and both the TypeScript types and the runtime check
come from it. Objects are strict, so a field the model invents fails; rules that span fields
(an overdose needs an illness or injury; a Jesus claim needs a linked mention) are refinements,
checked along with the shape. The cost is a large schema file (about 1,900 lines) that has to stay
readable, which is why every decision behind it is written out in DECISIONS.

**Rules kept apart from judgment.** What a rule can read (a ticked box, a date, NDERF's tag) is
never sent to the model, and what the model codes is never overwritten by a rule. The two live
in separate files joined on account ID, so either can be redone without the other, and they can
be compared: a box ticked against a being described in the narrative is a measured
disagreement, not a silent merge. NDERF's own labels are kept as inputs and never used to
decide what qualifies, and the coder never sees them, so agreement with them can be measured.

**Pre-registration safeguards.**
- *Seeded samples.* Every account is ranked by a SHA-256 hash of a fixed seed and its ID, and
  the ranking is saved. Practice pages come from the top, the holdout and reserve from the
  bottom, so they can't overlap, and anyone can reproduce the draw in any language.
- *A blind holdout.* Two hundred pages stay unread until the codebook is frozen; then the author
  hand-codes their main outcomes without seeing the model's codes, and the coder must clear a
  stated bar there. If it doesn't, the prompt is fixed, the change is recorded as a dated
  amendment, and the fix is checked on a reserve of 100 more unread pages; any shortfall is
  reported.
- *Version stamps.* The schema, each prompt, and each table carry a version that loses "draft"
  at the freeze; the full derived file refuses to build while the schema is a draft.
- *What was seen, logged.* Anything of the corpus seen beyond structure, including every match
  the overlap check turns up, is logged privately with its date, for the registration's
  disclosures.

**Reproducible runs.** A run records its pass, prompt version, the SHA-256 of the exact prompt
and JSON Schema sent, the model, effort, and the inputs it took from earlier runs; it refuses to
resume if any of them changed. A rerun of some pages is a run of its own, and later passes take
a list of runs, newest first, so every joined record names the run and prompt version that
coded each of its passes.

**Constraining the model.** Each call is a fresh process with only the coding prompt, no tools,
and the account. The model never sees NDERF's labels, tags, or the account ID (which carries
NDERF's label in its name); it gets a neutral key. Its answer is held to the pass's JSON Schema,
then validated again with zod, including the cross-field rules. Every piece of evidence is a
short quote that must be found in the account, so invented evidence fails. A failed answer is
retried once, with the problems listed; a second failure is logged and nothing is kept (one
exception: if the retry's only problem is a copy over six words, the copy is cut to six and the
cut is logged). Later passes can't add to earlier ones: they report what's missing, and the page
is rerun.

**Tests.** 192 tests, run with `node --test`: the schema's rules on invented records, each pass's
own checks, the pipeline end to end against a stand-in for the model, the resolvers, the rules
that read the questionnaire, and checks that each table's readable view matches its source and
that every field a prompt names exists in the schema. Every fixture is invented.

## Known limitations

- **One coder, measured, not adjudicated.** The main coder's codes are the data. The second
  model's random tenth and the holdout measure agreement; nothing is recoded from them.
- **Run on a personal plan.** Coding goes through Claude Code on the author's subscription, not
  the paid API, so usage limits pace the run, and Claude Code's version can change partway;
  each account records the version that coded it.
- **The LLM's output varies.** The same account coded twice can come back different; agreement
  between runs is measured like agreement between coders.
- **Lightly edited text, and a self-selected archive** (see
  [What the data can't tell you](#what-the-data-cant-tell-you)).
- **Not built yet:** the full derived file, the full run, the export of public coded data, the
  analysis, and area 4's pass. Area 3's resolver is tested through the schema's test fixtures
  rather than a test file of its own.

## Glossary

**Project terms**

- **Account, page, part.** An account is one NDERF page. A page can hold several *parts*: a first
  telling and a later follow-up, say, each with its own narrative and questionnaire.
- **Episode.** One experience. A page can describe several (two NDEs years apart, or an NDE and a
  dream). Most rules apply per episode.
- **Codebook.** The definition of every coded field and allowed value: the zod schema plus
  DECISIONS.md.
- **Derived file.** One record per account, built by rules alone.
- **Pass.** One trip through every account with one prompt. Pass A codes episodes, eligibility,
  background, and how the memory came to be told; pass B codes every being met; pass C codes
  doctrinal statements and every mention of Jesus. Pass D (area 4) comes later.
- **Run, run ID, run list.** A run is one pass over a set of accounts with fixed settings,
  stored under its run ID. A run list names several runs, newest first, so a rerun of some pages
  patches an earlier run.
- **First-run record.** Passes A to C joined into one record per account, with a header saying
  which run, prompt version, and model coded each pass.
- **Main coder, second coder.** The larger of the two coding models codes everything; the
  smaller codes a random tenth to measure agreement.
- **Resolver.** A pre-registered rule that computes an analysis variable from coded and derived
  records, such as whether an episode qualifies.
- **Jesus ladder.** Nested definitions of "reports Jesus," from a keyword anywhere on the page
  to an asserted encounter identified during the experience. Each rung implies the looser ones.
- **Identity claim.** Who the text says a being was, when that was known (during the
  experience or after), how, and how certainly (asserted, hedged, or a resemblance).
- **Practice set, holdout, reserve.** Seeded samples of account IDs: fifty pages read freely to
  build the codebook; 200 kept unread to check the coder; 100 more in case that check fails.
- **Freeze.** The point when the codebook, prompts, and tables stop changing, the commit is
  tagged, and the plan is registered. Any change after it is a dated amendment, made before the
  analysis runs.
- **Overlap check.** The script that keeps account text out of this repository.
- **Form text.** NDERF's question wording and menu labels, which may be quoted, unlike answers.

**NDE terms**

- **NDE (near-death experience).** An experience reported by someone who came close to death,
  or believed they did, such as leaving the body, a light, or meeting beings.
- **FDE (fear-death experience).** An NDE-like experience triggered by a threat with no illness
  or injury, such as a near-miss accident. It counts here.
- **NDERF classification.** NDERF's own label for a page ("NDE," "Probable NDE," "FDE," and
  others). Kept as data, never used to decide what qualifies.
- **Greyson scale.** A standard sixteen-item questionnaire for rating NDEs; NDERF shows a score
  for some recent accounts.
- **Experiencer.** The person the experience happened to.
- **Prior religion.** The person's religion before the experience, which NDERF's questionnaire
  asks about in different ways on different forms.

## License

Two licenses, by kind of file:

| What | License |
|---|---|
| Software: the TypeScript and JavaScript in `derive/`, `pipeline/`, `resolve/`, `samples/`, `schema/` (outside `schema/tables/`), and `tools/`, with their tests and fixtures; package, build, and CI configuration | [MIT](LICENSE) |
| Everything else: [DECISIONS.md](schema/DECISIONS.md) and the other documentation, `prompts/`, `prereg/`, the pre-registered tables in `schema/tables/` in every format (their tests are software), the samples' lists of IDs, and the derived file, coded data, and results once published | [CC BY 4.0](LICENSE-DATA) |

CC BY 4.0 lets anyone share and adapt that material, commercially or not, as long as they credit
the author; in research, that means citing it. [CITATION.cff](CITATION.cff) gives the citation,
and GitHub's "Cite this repository" button reads it.

Neither license covers what isn't the author's to license:

- NDERF's account text, jointly copyrighted by NDERF and the experiencers, including the short
  quotations of six words or fewer that the coded data copies from it;
- NDERF's own values carried in the derived file: its classifications, tags, scores, its search
  site's fields, and its question wording and menu labels;
- the account IDs, which are NDERF's page names;
- the Pew Research Center's and the United Nations' figures in the country table, which remain
  under their own terms.

Copyright 2026 Sarah Rose Battles.
