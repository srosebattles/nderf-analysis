# derive/: the derived file, by rule

One record per account, built by rules alone, with no model: which questionnaire form each part
used, the menu option picked on each tracked item, dates, lengths, and NDERF's own labels, tags,
and search-site fields. The rules read NDERF's form text (question wording and menu labels) and
where a menu answer sits at the start of a response. They never interpret what a person wrote:
a comment after a menu answer is left for the coder.

Until the freeze, records are written only for the fifty practice pages, into the private data
repository. The full file is generated at the freeze and published in this repository. Both
the timing and the publishing are decided in [DECISIONS.md, "Open"](../schema/DECISIONS.md#open).

## Files

| File | What it does |
|---|---|
| [`account.ts`](account.ts) | Builds one record from a parsed account; the entry point. |
| [`questionnaire.ts`](questionnaire.ts) | Assigns each part's questionnaire form, lists the items it asked, and parses the menu answers. |
| [`dates.ts`](dates.ts) | Reads the experience date as entered (free text in many formats), NDERF's posting dates, and gender. |
| [`editorial.ts`](editorial.ts) | NDERF's classification and tags, and the countries and languages the tags name. |
| [`search-site.ts`](search-site.ts) | The fields NDERF's search site adds for its newest thousand or so accounts. |
| [`keywords.ts`](keywords.ts) | The Jesus keyword counts, run only at the freeze. |
| [`input.ts`](input.ts), [`load.ts`](load.ts) | The scraper's record format, and reading it from the data repository. Text the scraper couldn't tie to a question is joined to the narrative here, so that every reader sees the whole page. |

Each has a test file beside it, built on invented accounts.

```bash
npm run derive -- <path to nderf-raw-data> --practice   # writes derived/practice.jsonl there
npm run check:derive -- <path to nderf-raw-data>        # how well the rules read every page
```

`--all` builds every account with the keyword counts and refuses while the schema version is a
draft. `check:derive` builds every record and prints counts of forms, blanks, and answers no
rule recognizes, never which options were picked.

## Reading a derived record

An invented record for the invented account `1example_x_nde`, as the rules would build it: one
part, on form D, with a few menu answers. It is valid against the schema (`DerivedRecord` in
[codebook-schema.ts](../schema/codebook-schema.ts)).

```json
{
  "accountId": "1example_x_nde",
  "sourceSha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "deriveVersion": "0.2",
  "textSource": "archive",
  "nderf": {
    "classificationRaw": {"page": "Probable NDE", "listings": ["Probable NDE"], "searchSite": []},
    "classificationTokens": ["probable_nde"],
    "classificationHedged": false,
    "exceptional": false,
    "tagsRaw": ["From Norway. Original in Norwegian, translated to English."],
    "contentWarning": false,
    "nonWesternLabel": false,
    "greysonScore": 12,
    "ageBand": "Adult",
    "countryAi": "Norway",
    "experienceDate": null,
    "formVersion": null
  },
  "posting": {"firstPosted": "2012-04-02", "allPosted": ["2012-04-02"], "submitted": null, "flags": []},
  "parts": [
    {
      "index": 0,
      "questionnaire": {
        "form": "D",
        "itemsAsked": {
          "religionField": "affiliation_menu",
          "namedReligiousFigures": true,
          "deceasedOrReligiousSpirits": true,
          "deceasedBeings": "deceased_or_alive",
          "mysticalBeing": false,
          "anyBeings": true,
          "experienceIncludedChecklist": false,
          "lifeThreat": true
        },
        "flags": []
      },
      "lifeThreat": {
        "status": "present",
        "value": {"answer": "yes", "causes": ["Illness"], "severity": "clinical_death"},
        "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 0}, "basis": "explicit"}]
      },
      "beingItems": {
        "anyBeings": {
          "status": "present",
          "value": "neither",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 1}, "basis": "explicit"}]
        },
        "deceasedOrReligiousSpirits": {
          "status": "present",
          "value": "no",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 2}, "basis": "explicit"}]
        },
        "deceasedBeings": {
          "status": "present",
          "value": "no",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 3}, "basis": "explicit"}]
        },
        "mysticalBeing": {"status": "not_asked"},
        "namedReligiousFigures": {
          "status": "present",
          "value": "no",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 5}, "basis": "explicit"}]
        },
        "checklistUnearthlyBeings": {"status": "not_asked"},
        "checklistDeceasedPersons": {"status": "not_asked"}
      },
      "provenanceItems": {
        "priorNdeKnowledge": {"status": "not_asked"},
        "sharedWithOthers": {"status": "not_asked"},
        "realityShortlyAfter": {"status": "not_asked"},
        "realityNow": {"status": "not_asked"},
        "memoryAccuracy": {"status": "not_asked"}
      },
      "contentItems": {"pastScenes": {"status": "not_asked"}},
      "jesusKeywordHits": null,
      "backgroundDate": {
        "raw": "3/14/1987",
        "year": 1987,
        "month": 3,
        "day": 14,
        "precision": "day",
        "flags": []
      },
      "gender": "Female",
      "religionField": {
        "prior": {
          "status": "present",
          "value": {
            "format": "menu",
            "option": "christian_protestant",
            "tradition": {"family": "protestant", "protestantFamily": "unspecified", "body": null},
            "hasFreeText": false
          },
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 4}, "basis": "explicit"}]
        },
        "now": {"status": "not_asked"},
        "practicesChanged": {"status": "not_asked"},
        "priorImportance": {
          "status": "present",
          "value": "moderately",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 6}, "basis": "explicit"}]
        },
        "priorBeliefInGod": {
          "status": "present",
          "value": "definitely",
          "evidence": [{"source": {"kind": "qa", "part": 0, "qaIndex": 7}, "basis": "explicit"}]
        },
        "priorBeliefInAfterlife": {"status": "not_asked"}
      },
      "lengths": {"narrativeWords": 5, "questionnaireFreeTextWords": 0, "totalWords": 5}
    }
  ],
  "tagClaims": {
    "countries": [
      {
        "country": "NO",
        "raw": "Norway",
        "role": "unspecified",
        "source": "nderf_tag",
        "evidence": [{"source": {"kind": "tag", "listingIndex": 0}, "basis": "explicit"}]
      },
      {
        "country": "NO",
        "raw": "Norway",
        "role": "unspecified",
        "source": "nderf_country_ai",
        "evidence": [{"source": {"kind": "search_listing", "field": "COUNTRY_AI"}, "basis": "inferred"}]
      }
    ],
    "language": {
      "originalLanguage": "no",
      "translated": "yes",
      "translator": null,
      "source": "nderf_tag",
      "evidence": [{"source": {"kind": "tag", "listingIndex": 0}, "basis": "explicit"}]
    }
  },
  "lengths": {"narrativeWords": 5, "questionnaireFreeTextWords": 0, "totalWords": 5}
}
```

### The account

| Field | Meaning |
|---|---|
| `accountId` | NDERF's account ID, which is also the page's name on nderf.org. Every file joins on it. |
| `sourceSha256` | A fingerprint (SHA-256) of the page as downloaded. If the page changes, coded offsets may no longer line up. |
| `deriveVersion` | The version of these rules. |
| `textSource` | Where the text came from: NDERF's static archive (`archive`) or its search application (`search_app`), which holds eighteen accounts. A sensitivity analysis leaves the latter out. |
| `nderf` | NDERF's editorial layer, kept as it is and never used to decide what qualifies (below). |
| `posting` | When NDERF posted the account (`firstPosted`, and every date in `allPosted`), and for the search application's pages the date it was submitted. `flags` marks an impossible year. |
| `parts` | One entry per part of the page (below). |
| `tagClaims` | Countries and language as NDERF states them: in its editor tags, its search app's quick facts, or its search site's AI-inferred country. `source` says which; the AI guess is `basis: "inferred"`. The person's own statements are coded separately. |
| `lengths` | Word counts for the whole account: narrative, free text in the questionnaire, and both. |

### NDERF's editorial layer (`nderf`)

| Field | Meaning |
|---|---|
| `classificationRaw` | NDERF's label for the page, as written on the page, in its listings, and on its search site. |
| `classificationTokens` | The same, split into fixed values: "Probable NDE; Drug Experience" becomes `probable_nde` and `drug`. |
| `classificationHedged` | NDERF wrote an either-or label, such as "NDE vs. Dream." |
| `exceptional` | On NDERF's list of exceptional accounts. |
| `tagsRaw` | NDERF's one-line editor notes, as written. |
| `contentWarning`, `nonWesternLabel` | NDERF's own warning and its "non-Western" label. Neither is a variable of ours. |
| `greysonScore`, `ageBand`, `countryAi`, `experienceDate`, `formVersion` | The search site's fields, for about 780 recent accounts; `null` elsewhere. The country is NDERF's AI guess. |

### Each part (`parts[]`)

| Field | Meaning |
|---|---|
| `index` | The part's position on the page, from 0. |
| `questionnaire.form` | Which version of NDERF's questionnaire the part used (`none`, `A` to `F`, or `irregular`), assigned from the items present, never from dates. The forms are defined in [DECISIONS.md, Area 1](../schema/DECISIONS.md#area-1-eligibility-and-provenance). |
| `questionnaire.itemsAsked` | Which tracked items were on the form. Whether they were asked, not what was answered. |
| `lifeThreat` | The answer to the item on a life-threatening event, with the causes and severity some forms add. |
| `beingItems` | The menu answers to the items about beings (saw them, sensed them, neither, and so on). A ticked box is not an encounter: encounters come only from what the person describes, so the two can be compared. |
| `provenanceItems` | Fixed answers about prior knowledge of NDEs, sharing the experience, how real it seemed then and now, and how well it is remembered. |
| `contentItems.pastScenes` | The life-review item from the Greyson scale. |
| `jesusKeywordHits` | Whole-word counts of the pre-registered Jesus keywords in the narrative, the person's answers, and NDERF's question wording. `null` until the freeze. |
| `backgroundDate` | The experience date as the person entered it (`raw`, at most six words), read into a year, month, and day, with how precise it is and `flags` for anything doubtful. |
| `gender` | The Background field as written. |
| `religionField` | The religion menu, prior and now, and on some forms three earlier items: how much religion mattered, whether God exists, and whether an afterlife does (`priorImportance`, `priorBeliefInGod`, `priorBeliefInAfterlife`). `value.tradition` maps the menu option onto the project's traditions. |
| `lengths` | Word counts for this part. |

### Findings and evidence

Most answers are a *finding*, which keeps three kinds of missing apart:

- `{"status": "present", "value": ..., "evidence": [...]}`: an answer was read.
- `{"status": "stated_none", "evidence": [...]}`: the person said there was none.
- `{"status": "not_stated"}`: nothing was said.
- `{"status": "not_asked"}`: the item wasn't on this part's form.

Evidence names where a value was read: `{"kind": "qa", "part": 0, "qaIndex": 4}` is the fifth
question-and-answer item of the first part, as the scraper numbers them. `basis` is `explicit`
for what is stated and `inferred` for a guess, such as NDERF's AI country. The derived record
points to items, not words, so it holds no offsets.

## What the derived record can't tell you

- **What a person meant.** Only menu answers are read; comments, which often qualify an answer,
  are for the coder.
- **Whether items are comparable across forms.** NDERF revised its questionnaire several times,
  and an item missing from a form reads `not_asked`, not "no."
- **Anything about NDERF's labels except that NDERF gave them.** Its classification, tags, and
  AI-inferred country are NDERF's judgments, kept so they can be compared with the coding.
