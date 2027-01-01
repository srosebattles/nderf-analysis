# schema/: the codebook

What every record holds, and why. The codebook is written as [zod](https://zod.dev) schemas: one
definition gives both the TypeScript types and the check every record must pass before it is
written. Every decision behind it, dated, is in [DECISIONS.md](DECISIONS.md).

Schema version `v4-draft`. "Draft" is dropped at the freeze.

## Files

| File | What it holds |
|---|---|
| [DECISIONS.md](DECISIONS.md) | Every decision and its reason, by area, dated: the definitions the registration is written from. Its last section, "Open," lists what is left. |
| [`codebook-schema.ts`](codebook-schema.ts) | The full codebook for areas 1 to 3: the derived record (rules), the coded record (the model), and the resolved views (pre-registered rules). Also the cap on copied words (`MAX_COPIED_WORDS`, six) and the Jesus keywords. |
| [`area4-schema.ts`](area4-schema.ts) | Area 4's records: its own coding pass and its word-rule counts. |
| [`hand-code.ts`](hand-code.ts) | The author's own codes for a page, done by hand ([tools/](../tools/#coding-by-hand)), and how the codebook's categories fold into the broader kinds they tick. |
| [`first-run.ts`](first-run.ts) | What passes A to C return, the form the coder is shown (quotes in place of offsets), and the first-run record that joins them. |
| [`passes.ts`](passes.ts) | Which fields wait for a later pass (Mary in detail, what beings look like, people in detail, what beings do, hostile beings and distress), and which accounts each runs on. |
| [area3-requirements.md](area3-requirements.md) | Early requirements for area 3, gathered from design conversations before the schema was written. Kept as a record; DECISIONS supersedes it. |
| [`tables/`](tables/) | The pre-registered tables (below). |

## How the schema is used

- **Objects are strict.** A field the schema doesn't name fails validation, which catches a
  model inventing one.
- **Rules across fields are refinements,** checked with the shape: a pleasant episode has no
  distressing content; a mention made during an experience names its episode.
- **The model sees only the shape.** Each pass's JSON Schema is generated from these
  definitions (`z.toJSONSchema`), so the model is told every field and allowed value; the
  cross-field rules are checked afterward, and a failed answer is retried with the problems
  listed.
- **Missing values have three kinds:** not asked, not stated, and stated none (`finding` in
  `codebook-schema.ts`).

Reading the schema without writing TypeScript: each field has a comment above or beside it,
and `z.enum([...])` lists the values a field allows.

## The pre-registered tables

Fixed before the holdout is read and frozen with the codebook. The coder never classifies with
them; it records what the text says, and the tables classify at analysis time. Each `.md` file is
a readable view generated from the source, and a test fails if they drift apart.

| Table | Source | Readable view | What it decides |
|---|---|---|---|
| Marian titles and confessional content | [`marian.ts`](tables/marian.ts) | | Which traditions each title of Mary, and each item of confessional content, fits. |
| Named figures | [`named-figures.ts`](tables/named-figures.ts) | [NAMED_FIGURES.md](tables/NAMED_FIGURES.md) | Each named figure's subcategory and home traditions, and whether a religious leader is living. |
| Visual features | [`visual-features.ts`](tables/visual-features.ts) | [VISUAL_FEATURES.md](tables/VISUAL_FEATURES.md) | What a coded visual feature points to, for each kind of figure. |
| Area 4's sources and details | [`media-sources.ts`](tables/media-sources.ts) | [MEDIA_SOURCES.md](tables/MEDIA_SOURCES.md) | The widely read books, their dates, and each one's distinctive details. |
| Countries | [`countries.ts`](tables/countries.ts), [`countries.json`](tables/countries.json) | [COUNTRIES.md](tables/COUNTRIES.md) | Each country's religious composition (Pew, 2010 and 2020), whether its largest religion is Christianity, and its UN region. |

[`traditions.ts`](tables/traditions.ts) holds the tradition columns the tables share. The rules
behind each table are in [DECISIONS.md, "Pre-registered tables"](DECISIONS.md#pre-registered-tables),
and the country table's in its pre-registration section.
