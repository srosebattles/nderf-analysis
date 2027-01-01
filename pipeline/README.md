# pipeline/: coding with a language model

Codes each account against the codebook with a large language model (LLM), in three passes,
and joins the passes into one first-run record per account. Every answer is checked against the
schema before anything is kept.

**Status (December 31, 2026):** built and tested; each pass piloted with both coding models on
the fifty practice pages and given a final practice run. The shared prompt and pass B's changed
after those runs (below, "What was checked"), so the practice pages have to be run again before the
freeze. No other page has been coded. The full
run waits for the freeze and the check on the holdout. Two coders will each code every account: a
Claude model through Claude Code, and OpenAI's GPT Sol through Codex, whose runner is built and tested
but hasn't yet coded anything. Runs use the author's own Claude and ChatGPT plans: they draw on limited
usage and start only with the author's go-ahead.

## The passes

Each pass is one fresh call per account, with its own prompt (shared conventions in
[`prompts/common.md`](../prompts/common.md), then the pass's own file), its own part of the
schema, and what earlier passes found.

| Pass | Codes | Is also given | Prompt | Version |
|---|---|---|---|---|
| A | parts and episodes; eligibility (who reports, the circumstance, age, dates, tone); text that isn't the experiencer's; country and language in the text; religion and heritage; stated conditions; abuse and assault; how the memory came to be told; a longing to return | | [`pass-a.md`](../prompts/pass-a.md) | 0.10-draft |
| B | every being met, as a census, with who the text says it was | pass A's episodes | [`pass-b.md`](../prompts/pass-b.md) | 0.4-draft |
| C | doctrinal statements, and every mention of Jesus | pass A's episodes and pass B's encounters | [`pass-c.md`](../prompts/pass-c.md) | 0.3-draft |
| D | area 4's checklist of details from widely read books (not built yet) | pass A's episodes | | |

Each coder's later passes use its own earlier ones, never the other coder's, so the two finish with
separate datasets, compared person by person. A later pass can't add to an earlier
one: it reports a missing episode or being with its evidence, and the page is listed for a
rerun. Why the work is split this way is in
[DECISIONS.md, "How the coding runs"](../schema/DECISIONS.md#how-the-coding-runs).

## How one account is coded

- **One fresh process per account** ([`claude-code.ts`](claude-code.ts), [`codex.ts`](codex.ts)), in an
  empty working directory, so nothing carries over from one account to the next and nothing is summarized
  partway.
- **Only the coding prompt.** It replaces the tool's own instructions. No tools, no MCP
  servers, no settings files, no CLAUDE.md or other customizations, and nothing saved to disk.
- **Only what the experiencer wrote** ([`coder-input.ts`](coder-input.ts)): narratives and
  NDERF's questions with the answers, each passage labeled with the place evidence points to.
  Never NDERF's classification, tags, summary, or dates, and never the account ID, which
  carries NDERF's classification in its name; the coder gets a neutral key (`A0007`) and the
  runner puts the ID back. Text the scraper couldn't tie to a question is part of the narrative
  ([`derive/load.ts`](../derive/load.ts)).
- **The model is pinned.** No fallback model. Claude Code reports which model served each call, and
  Codex reports when a call was sent to another one; a call any other model touched is rejected.
- **A refusal shows as one.** Claude Code normally answers a declined request by switching to
  another model. That is turned off, so the page is logged as declined, not as answered by the
  wrong model. OpenAI can also send a flagged call to another model; that counts as declined too. A declined call is retried once, like any failed answer, never stops the run, and is
  counted even when the retry is accepted.
- **The coder says what it left out.** It is told to code painful and private content in full, and
  that its answer goes to a private repository, with publication a separate decision the author makes
  later. Each pass's answer has a required `withheld` list for anything it left out or softened for
  some reason other than a rule: what, where, and why.
- **Structured output.** The answer is held to the pass's JSON Schema, then validated again
  with zod, cross-field rules included, and each pass's own checks run (every part coded once;
  links that point to real episodes and encounters).
- **Evidence from quotes** ([`locate.ts`](locate.ts)). The coder backs each value with a short
  quote; the pipeline finds it in the account, stores character offsets, and drops the quote.
  A quote that can't be found fails, which catches invented evidence.
- **One retry.** A failed answer is retried once, in a fresh call, with the problems listed. If
  the retry's only problem is copied text over six words, each such copy is cut to its first
  six and the record is kept, with the cut fields logged; any other second failure is logged
  and nothing is kept.

What the coder sees, for an invented account with one part (the key replaces the account ID):

```
ACCOUNT A0001

--- background:0 ---
Date NDE Occurred: Spring 1977

--- narrative:0 ---
The kayak rolled beside the salt marsh, and the chill emptied my lungs. ...

--- qa:0:0 ---
Q: Did you see an unearthly light?
A: Yes  Dim and bluish, like a lantern under ice.
```

## Running a pass

```bash
npm run pass -- <path to nderf-raw-data> --pass pass-a --model <model ID> --effort high --practice --run-id pass-a-main-1 --dry-run
```

- The model ID picks the tool: `claude-…` runs through Claude Code, `gpt-…` through Codex.
- `--practice` is required: only the practice pages can be coded before the freeze.
- `--dry-run` prints sizes only (never account text) and calls nothing.
- Pass B also takes `--episodes-from <pass A run>`; pass C takes that and
  `--encounters-from <pass B run>`, which must have used the same pass A run.
- `--pages 14,32` codes only those practice pages (numbered from 1): a rerun of some pages,
  under a new run ID. Later passes and the join then take it and the run it patches as a list,
  newest first: `--episodes-from pass-a-main-2,pass-a-main-1`. Each page comes from the first
  run in the list that attempted it, never from an older run when the rerun failed
  ([`runs.ts`](runs.ts)).
- Before anything is sent, the tool has to be signed in with a subscription (an API key stops the run),
  and every earlier run the pass takes input from has to be the same coder's.
- A page an earlier pass has no record for is logged as not attempted, with the reason, and the run
  goes on.
- `--run-id` is required (except with `--dry-run`). **Name runs by coder**, not by exact model:
  `pass-a-claude-1`, `pass-a-openai-1`. (The practice runs of November 2026 are named after the model
  family, and a few tests after the roles, main and second, that the two-coder plan replaced.)
- A run is resumable: the same command picks up where it stopped. A call that fails outright
  (a usage limit, a network error) stops the run without logging that account, so resuming
  codes it again. A run refuses to resume if its pass, prompt version, prompt or schema
  fingerprint, model, effort, or inputs from earlier runs changed.

## Setting up Codex

The OpenAI coder needs Codex installed and signed in with the ChatGPT account whose plan it uses:

```bash
npm install -g @openai/codex
```

```bash
codex login --device-auth
```

The second command prints a link and a code to enter in a browser; device sign-in has to be allowed in
ChatGPT's security settings first. The sign-in is kept in `~/.codex/auth.json`. It works like a password:
it never goes in either repository, and in a cloud session it lasts only as long as the session. Before
any account is sent, turn off "Improve the model for everyone" in ChatGPT's data controls. Then run
`npm run check:coder` with the OpenAI model, which uses only invented accounts.

## What a run keeps

Everything stays in the private data repository, under `llm-raw/<run ID>/`:

| File | What it holds |
|---|---|
| `run.json` | The run's manifest: pass, prompt version, model, effort, SHA-256 fingerprints of the exact prompt and JSON Schema sent, the earlier runs it took input from, its accounts, the tool that ran it, and every version of that tool it has seen. |
| `<account ID>.<n>.json` | Each attempt's full result from the tool. Holds quotes, so it is never published. |
| `attempts.jsonl` | One line per call, written as it ends: whether it was declined or failed, and what the next try is sent. An account interrupted between its two tries picks up at the second. Holds quotes. |
| `<account ID>.coded.json` | The validated answer, with quotes turned into offsets. |
| `log.jsonl` | One line per account: whether it was coded, attempts, how many the model declined, any problem, fields cut to the cap, tokens, time, and the tool's version. |

## Joining the passes

```bash
npm run join -- <path to nderf-raw-data> --pass-a <run> --pass-b <run> --pass-c <run> --out <name>
```

[`join.ts`](join.ts) joins one coder's three runs into `first-run/<name>.jsonl` (private,
since records hold labels describing each account), with the pages to rerun, and why, in
`first-run/<name>.reruns.json`. A page with no record from some pass, or one that fails the
checks between passes, is left out and listed with the run's own reason: `declined` when the model
wouldn't code it, `uncoded` for anything else. Pages where a pass withheld something are listed
too. A page where a later pass found something an
earlier one missed is joined, flagged, and listed for a rerun of that earlier pass and every
pass after it. After a rerun of some pages, the rest stay usable: a page is listed as `stale` only if
the earlier record its later passes used has been replaced. Runs by two different coders are refused, and
each coder gets a file of its own.

## Looking for omissions

```bash
npm run check:omissions -- <path to nderf-raw-data> --records <name> --derived accounts
```

`--derived accounts` is for a run of the whole archive; leave it out for a practice run. Every page the run
covered has to be in the derived file, or the check stops.

[`omissions.ts`](omissions.ts) doesn't rely on the coder's word. NDERF's life-threat question has
boxes for a suicide attempt and for an overdose, which rules read and the model never decides. The check
lists every page where a box is ticked and the coder recorded nothing, with the pages that were
declined, uncoded, or had something withheld. It can only see what those two boxes cover, on the
questionnaires that have them.

With `--against <the other coder's name>`, the check also lists the pages where only one of the two
coders recorded a suicide attempt, suicidal thoughts, an overdose, abuse, or a condition. Tried on two of
the practice runs, it found the one overdose that the later run had dropped.

No box covers abuse or assault, so the check also searches each coded page's own text for a fixed list
of words and lists the pages where the coder recorded no such event. Until the freeze it refuses any page
outside the practice set.

```bash
npm run check:coder -- --model <model ID>
```

runs all three passes on invented accounts with painful content
([`fixtures/invented-accounts.ts`](fixtures/invented-accounts.ts)) and checks that everything a field
asks for came back, and nothing that shouldn't be there. It uses the author's plan: three calls for each
account, or a few more.

## Reading a first-run record

An invented record for the invented account `1example_x_nde`: one experience, one being, and the
mention of Jesus that goes with it. It is valid against the schema (`FirstRunRecord` in
[first-run.ts](../schema/first-run.ts)). The offsets point into an invented narrative.

```json
{
  "accountId": "1example_x_nde",
  "coding": {
    "passA": {
      "runId": "pass-a-main-1",
      "passVersion": "0.10-draft",
      "model": "<model ID>",
      "effort": "high",
      "toolVersion": "<version> (Claude Code)",
      "truncated": [],
      "declined": 0
    },
    "passB": {
      "runId": "pass-b-main-1",
      "passVersion": "0.4-draft",
      "model": "<model ID>",
      "effort": "high",
      "toolVersion": "<version> (Claude Code)",
      "truncated": [],
      "declined": 0
    },
    "passC": {
      "runId": "pass-c-main-1",
      "passVersion": "0.3-draft",
      "model": "<model ID>",
      "effort": "high",
      "toolVersion": "<version> (Claude Code)",
      "truncated": [],
      "declined": 0
    }
  },
  "parts": [{"index": 0, "relation": "sole", "episodeIds": ["1example_x_nde#1"]}],
  "episodes": [
    {
      "episodeId": "1example_x_nde#1",
      "label": "the kayak capsizing at forty",
      "reporter": {"role": "experiencer", "relationship": null, "assistance": null, "evidence": []},
      "questionnaireRefersTo": "this_episode",
      "recurrent": false,
      "textDate": {"status": "not_stated"},
      "child": {
        "value": "no",
        "evidence": [
          {
            "source": {"kind": "narrative", "part": 0},
            "span": [40, 52],
            "basis": "explicit"
          }
        ]
      },
      "age": {
        "status": "present",
        "value": {"years": 40, "basis": "stated"},
        "evidence": [
          {
            "source": {"kind": "narrative", "part": 0},
            "span": [40, 52],
            "basis": "explicit"
          }
        ]
      },
      "circumstance": {
        "context": "illness_or_injury",
        "inducer": "none",
        "overdose": null,
        "suicideAttempt": false,
        "psychoactiveMedicationAtOnset": false,
        "closeness": "bodily_crisis",
        "cardiacArrest": {"reported": false, "basis": null},
        "timing": "during",
        "evidence": [{"source": {"kind": "narrative", "part": 0}, "span": [0, 38], "basis": "explicit"}]
      },
      "psychiatricMedication": [],
      "describesExperience": "yes",
      "experienceToldIn": {"narrative": true, "questionnaire": false},
      "tone": "pleasant",
      "experiencerLabels": [],
      "surroundingsAlive": {"value": false, "words": null, "evidence": []}
    }
  ],
  "nonExperiencerText": [],
  "textClaims": {"countries": [], "language": null},
  "background": {"religionStatements": [], "heritageStatements": []},
  "conditions": [],
  "abuseAndAssault": [],
  "provenance": {
    "exposures": [],
    "priorDevotion": [],
    "memory": [],
    "priorTellings": [],
    "tellingVaries": [],
    "reactions": [],
    "disclaimers": [],
    "naturalExplanations": [],
    "predispositions": [],
    "influenceStatements": []
  },
  "longingToReturn": [],
  "encounters": [
    {
      "encounterId": "1example_x_nde#1/e1",
      "episodeId": "1example_x_nde#1",
      "sameBeingAs": null,
      "label": "the man by the salt marsh",
      "perceivedBy": ["seen", "mind_to_mind"],
      "presence": "part_of_experience",
      "count": {"kind": "individual", "n": null},
      "identity": [
        {
          "words": ["a man in grey linen", "the Nazarene"],
          "category": "jesus",
          "name": null,
          "suggestedSubcategory": null,
          "tie": null,
          "when": "during",
          "how": ["knowing"],
          "certainty": "asserted",
          "hedgedElsewhere": false,
          "evidence": [
            {
              "source": {"kind": "narrative", "part": 0},
              "span": [120, 160],
              "basis": "explicit"
            }
          ]
        }
      ],
      "familiarity": {"value": "not_stated", "words": null, "evidence": []},
      "vital": null,
      "apparentSex": "male",
      "imageComparisons": [],
      "evidence": [
        {
          "source": {"kind": "narrative", "part": 0},
          "span": [120, 200],
          "basis": "explicit"
        }
      ]
    }
  ],
  "missingEpisodes": [],
  "doctrinalStatements": [],
  "jesusMentions": [
    {
      "words": "the Nazarene",
      "refersTo": "jesus",
      "kind": "encounter",
      "encounterId": "1example_x_nde#1/e1",
      "doctrineId": null,
      "episodeId": "1example_x_nde#1",
      "when": "during",
      "polarity": "affirmative",
      "evidence": [
        {
          "source": {"kind": "narrative", "part": 0},
          "span": [148, 160],
          "basis": "explicit"
        }
      ]
    }
  ],
  "passCMissing": {"encounters": [], "episodes": []},
  "withheld": {"passA": [], "passB": [], "passC": []},
  "needsPassARerun": false,
  "needsPassBRerun": false
}
```

### The header

| Field | Meaning |
|---|---|
| `accountId` | NDERF's account ID. Every file joins on it. |
| `coding.passA`, `passB`, `passC` | What coded each pass: its run, prompt version, model, effort, and tool version; `truncated`, any field whose copied words were cut to six; and `declined`, how many calls the model declined before one was accepted (`null` in runs from before this was logged). |
| `withheld.passA`, `passB`, `passC` | What each pass says it left out or softened, where, and why. Empty means nothing; `null` means the run's prompt didn't ask. |
| `needsPassARerun`, `needsPassBRerun` | A later pass found an experience, or a being, that an earlier pass missed. |

### From pass A

| Field | Meaning |
|---|---|
| `parts` | Each part of the page, how it relates to the others (`sole`, `first_telling`, `retelling`, `follow_up`, `separate_experience`), and which episodes it tells. |
| `episodes` | Each experience on the page, with an ID (`<account ID>#1`), a short label in the coder's words, and the eligibility fields: who reports it, the circumstance, child or adult and age, dates, tone, the experiencer's own labels, and more. Which episodes qualify is decided later, by rule ([`resolve/`](../resolve/)). |
| `nonExperiencerText` | Text on the page that isn't the experiencer's, such as an editor's note or a relative's addition. |
| `textClaims` | Country and language as the person states them. |
| `background` | Religion and heritage as the person states them, each with when it applied. |
| `conditions` | Mental health and neurodevelopmental conditions the person states, and sleep apnea; some raise a flag for conditions that can produce hallucinations. |
| `abuseAndAssault` | Abuse or assault another person did to the experiencer: its type, whether completed or attempted, its timing against each episode, childhood or adulthood, and who did it. `null` means the run's prompt didn't ask. |
| `provenance` | How the memory came to be told: earlier exposure to NDE accounts, earlier tellings, reactions, natural explanations offered, and more. |
| `longingToReturn` | A stated longing to return, with the episodes it concerns. |

### From pass B

| Field | Meaning |
|---|---|
| `encounters` | Every being met, in a pass A episode. `encounterId` is the episode ID plus `/e1`, `/e2`. `perceivedBy` says how (seen, heard, sensed, touched, mind to mind); `presence` whether it was physically there or part of the experience; `count`, one or a group. |
| `encounters[].identity` | Who the text says the being was, one claim per identity and timing: the words used (`words`, each at most six words), a `category` (one of twenty-eight, such as `jesus`, `mary`, `family`, or `being_of_light`), a canonical `name` for named figures, `when` it was known (`during` the experience or `after`), `how` (announced, recognized, by appearance, and so on), and `certainty` (`asserted`, `hedged`, or `resemblance`). |
| `encounters[].vital` | For people and animals: alive or dead at the time, and whether the experiencer knew. |
| `missingEpisodes` | Experiences pass B found a being in that pass A didn't list. |

### From pass C

| Field | Meaning |
|---|---|
| `doctrinalStatements` | Statements of doctrine (life after death, judgment, reincarnation, the divinity of Jesus, and others): who conveyed each, and in which episode. |
| `jesusMentions` | Every mention of Jesus or a title for him: the words, whether they refer to Jesus, what kind of mention it is (an encounter, a prayer, the person's faith, an idiom, a church's name, and others), when, and whether it affirms, denies, or asks. |
| `passCMissing` | Beings or experiences pass C needed that earlier passes didn't list. |

Every value carries `evidence`: the place (`narrative` of a part, or a numbered questionnaire
item), the character offsets (`span`, start and end), and whether it was stated (`explicit`) or
`inferred`. The definitions of every field are in
[DECISIONS.md, Area 3](../schema/DECISIONS.md#area-3-encounters) and the areas before it; the
fields that wait for later passes (Mary in detail, what beings look like, people in detail,
what beings do, and hostile beings and distress) are
listed in [`passes.ts`](../schema/passes.ts).

**Labels are private.** Episode and encounter labels, and `withheld` entries, describe the account, so
they stay in the private repository; the coded data published later will drop them.

## What was checked

- **The plumbing,** end to end against a stand-in for Claude Code
  ([`fixtures/fake-claude.mjs`](fixtures/fake-claude.mjs), [`run-pass.test.ts`](run-pass.test.ts)):
  pinning, the neutral key, the retry, rejection of another model's answer, resuming, and reruns
  of some pages.
- **The first real calls** (November 10, 2026), on an invented account with a probe pass
  ([`probe-pass.ts`](probe-pass.ts)), a small slice of the schema with a short prompt whose output
  isn't kept as data. They showed two fixes were needed: Claude Code's schema check knows only
  JSON Schema draft 7, so tuples are rewritten as fixed-length lists and formats dropped
  (`forClaudeCode`).
- **The pilots and the final practice runs** (November 20 to 22, 2026): each pass with both
  models on the fifty practice pages, compared with Claude's own earlier coding of them. The author
  didn't code those pages, so this measures consistency, not accuracy; the holdout, which the
  author codes, measures accuracy. The reviews are private, since they describe the pages.
- **An audit for silent changes** (December 31, 2026), at the author's request. Every accepted answer
  in those runs was rebuilt from the model's raw response with no differences, and no call was
  declined. It also found gaps, fixed the same day: the coder was never told to code sensitive
  content in full, and one rule gave privacy as its reason; a refusal could be logged as something
  else; and seven accounts had text the coder never saw (none in the practice set, holdout, or
  reserve). The prompt versions after those runs carry the changes.
- **Painful content,** on the invented accounts (December 31, 2026): both coding models returned
  everything a field asks for and declined and withheld nothing.

## Known limitations

- **Usage limits.** The author's plans reset in five-hour windows, so a full run takes weeks of
  windows, and the ChatGPT Plus plan may take months; a run stops cleanly at a limit and resumes.
- **The tools' versions aren't controlled.** A cloud session gets whatever version its image
  has; each account records the version that coded it, and the run's manifest lists them all.
- **Variation.** The same account coded twice can come back different; agreement between runs
  is measured like agreement between coders.
- **Data terms.** Coding through personal subscriptions sends the accounts through them, so each plan's
  setting for using conversations to train models has to be off. Claude's was confirmed off on November
  10, 2026. ChatGPT's ("Improve the model for everyone") is on by default; the author
  confirmed it off on December 31, 2026, before any account was sent.
- **`withheld` is the coder's own word.** An empty list means the coder says it left nothing out.
  The independent checks reach only so far: two questionnaire boxes for suicide attempts and
  overdoses, and a list of English words for abuse and assault.

## Files

| File | What it does |
|---|---|
| [`run-pass.ts`](run-pass.ts) | Runs a pass over a list of accounts: manifest, retries, logging, resuming. |
| [`coder.ts`](coder.ts), [`coders.ts`](coders.ts) | What any coding tool has to do, and which tool runs a model. |
| [`claude-code.ts`](claude-code.ts) | One call to Claude Code, and reading its result. |
| [`codex.ts`](codex.ts) | The same for Codex. |
| [`coder-input.ts`](coder-input.ts) | What the coder sees, and the neutral key. |
| [`locate.ts`](locate.ts) | Turns quotes into offsets. |
| [`pass-a.ts`](pass-a.ts), [`pass-b.ts`](pass-b.ts), [`pass-c.ts`](pass-c.ts) | Each pass's prompt, schema, input from earlier runs, and own checks. |
| [`probe-pass.ts`](probe-pass.ts) | The probe used for the first real calls. |
| [`runs.ts`](runs.ts) | Run lists: which run each page comes from. |
| [`join.ts`](join.ts) | The join into first-run records. |
| [`omissions.ts`](omissions.ts) | Compares the coder's suicide and overdose codes with the questionnaire's own boxes, and its abuse and assault entries with a word search. |
| [`fixtures/invented-accounts.ts`](fixtures/invented-accounts.ts) | Invented accounts with painful content, for `check:coder`. |
| [`fixtures/fake-claude.mjs`](fixtures/fake-claude.mjs), [`fixtures/fake-codex.mjs`](fixtures/fake-codex.mjs) | Stand-ins for Claude Code and Codex, for the tests. |

The command-line entry points are [`tools/run-pass.ts`](../tools/run-pass.ts),
[`tools/join.ts`](../tools/join.ts), [`tools/check-omissions.ts`](../tools/check-omissions.ts), and
[`tools/check-coder.ts`](../tools/check-coder.ts).
