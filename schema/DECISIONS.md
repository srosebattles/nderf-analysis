# Codebook decisions

Decisions behind [codebook-schema.ts](codebook-schema.ts) and
[area4-schema.ts](area4-schema.ts), schema v4 draft (November 2026). Areas 1 and 2 were first
decided from the data's structure and metadata (field coverage, questionnaire wording, menu
values, editor tags) before any account text was read, then revised after trial-coding practice
round 1 (fifty pages). Areas 3 and 4 were designed after that round was read. No account
outside the practice set has been read. **The practice pages were coded by Claude, not by the
project's author:** every comparison below with the "practice coding" sets Claude's runs beside
Claude's own earlier reading, so it shows consistency, not accuracy. The author's coding of the
holdout is the first check by a person. (Corrected December 31, 2026; some passages had called it hand
coding, and two READMEs had called it the author's.)

## Conventions

- **Three layers stay separate:** what the experiencer wrote, NDERF's editorial layer
  (classification, tags, summaries, the exceptional flag, Greyson score, the search site's
  AI-inferred country and age band), and our coding. NDERF's values are inputs and are never
  overwritten.
- **Missingness has three kinds:** "not asked" (the item isn't on that questionnaire form),
  "not stated," and "stated none."
- **Every coded value records its source** (narrative, a specific questionnaire item, a tag)
  and whether it was explicit or inferred, as character offsets into the private text.
- **The schema is written in zod,** the single source for both the TypeScript types and the
  runtime check. Every record, rule-based or LLM-coded, must pass it before it is written:
  objects are strict (an invented field fails), cross-field rules are refinements, and copied
  text is capped. A response that fails is retried once with the error fed back, then logged
  for review; nothing invalid is written.
- **Rule-based and LLM-coded values live in separate files,** so either can be redone without
  the other. Pre-registered rules (country, religion, eligibility) run on top of both and
  aren't stored.
- **The LLM sees only what the experiencer wrote,** not NDERF's classification, tags, or
  summary, so agreement with NDERF's labels can be measured.
- **The text is NDERF's public version, not what people submitted.** Most account text comes
  from the account pages on [www.nderf.org](https://www.nderf.org). Some recent accounts come
  instead from pages on NDERF's search application (search.nderf.org), because the static
  archive links there, doesn't list them, or links to a dead page; the scraper's SCHEMA.md and
  CHALLENGES.md describe how. NDERF states on its site that these public versions are lightly
  edited for clarity, that the original submissions are kept for research, and that the search
  application uses AI-assisted tools to present accounts. The original submissions were not
  requested, so every code describes what the person wrote as NDERF edited and posted it.
  Editing can change wording, capitalization (which the rule that a capitalized "Savior" means
  Jesus relies on), and translations, which make up about 14% of the archive; how much it
  changed can't be measured from the public pages. The 18 accounts whose text comes from the
  search application are marked (the derived file's `textSource`), and a sensitivity analysis
  leaves them out. The only other
  values taken from the search application are the search site's fields listed in Area 1, and
  NDERF's AI-inferred country and age band among them are kept separate and marked as NDERF's.
  NDERF's terms allow the accounts to be used for research but not redistributed, so no account
  text is published in full; very short quotations of six words or fewer are permitted.
- **The whole page is read** (December 31, 2026). On seven accounts the scraper found text under a
  heading it couldn't tie to a question and kept it in a field of its own (`other_text`), which
  nothing here read: from twenty characters of an account to more than 41,000. It now follows the
  narrative, under its heading, as soon as the accounts are loaded (`derive/load.ts`), so the
  coder, the word counts, the keyword counts, and the overlap check all see it. None of the seven is in
  the practice set, the holdout, or the reserve, and the text itself hasn't been read.
- **No account text in this repository.** The LLM's quotes are converted to offsets and dropped;
  raw responses stay in the private data repository. Strings copied from accounts are capped
  at six words. The cap is a limit, not a target: copy the term, name, or title as written,
  not the sentence around it. A check before each commit confirms that no five-word sequence
  from any narrative or free-text answer appears in our prose and code (which never hold
  copied text; examples are invented), and no seven-word sequence, one longer than the cap,
  appears in data files, which catches a passage split across several copied strings. NDERF's
  question wording and menu labels are form text, not account text, and may be quoted. The
  check leaves them out (`tools/form-text.ts`): they turn up inside responses wherever a menu
  label couldn't be split from the comment after it, and listing them would also show how
  often each option was picked.
- **The cap was raised from four words to six** (November 2026). Four-word sequences are
  already mostly unique to one account (69% in the practice pages, against
  95% for six), and the account ID is published with the coded data, so the
  cap was never what made the data hard to trace; what it guarantees is that we publish
  labels, not passages. Exact wording stays recoverable privately from evidence positions.
  Six words fits multi-word titles, chains of relatives, and church names that four cut off.
- **Coded data is published here, including the sensitive flags** (suicide attempt, overdose,
  recreational drugs, conditions that can produce hallucinations, other mental health
  conditions, psychiatric medication, and a longing to return after the experience, including
  suicidal thoughts tied to it). It describes accounts that are already public, in
  our words, not theirs. The coder writes to the private repository, and publishing is a separate
  step the author decides on later (December 31, 2026).

## Area 1: eligibility and provenance

- **Unit:** a page is one experiencer; it holds one or more episodes, and each submission on
  the page links to the episode(s) it describes.
- **Questionnaire form** is assigned from the items present, not from dates, because forms
  overlap in time (posting lags submission, and some accounts were reposted):

  | Form | What identifies it | Parts | First posted (5th–95th percentile) |
  |---|---|---|---|
  | none | no questionnaire | 220 | 1999–2022 |
  | A | no affiliation menu (an orientation field, or no religion item at all), no "deceased or religious spirits" item, "The experience included" checklist | 834 | 2001–2012 |
  | B | orientation field, spirits item, no checklist | 527 | 2004–2007 |
  | C | orientation field, spirits item, checklist | 1,490 | 2007–2011 |
  | D | affiliation menu, named-religious-figures item, before/after belief items | 1,452 | 2011–2017 |
  | E | menu and named-figures item, no checklist or before/after items | 1,026 | 2018–2025 |
  | F | short form: no spirits item; "deceased (or alive) beings" becomes "deceased beings" | 382 | 2025–2026 |
  | irregular | a questionnaire that fits none of these | 113 | |

  The counts are the parser's (`derive/questionnaire.ts`; `npm run check:derive` prints them);
  the posting years are from the earlier hand count and shift little. Seventy-three parts look
  like form E but have no named-figures item; they stay irregular (decided December 6, 2026).

  The checklist prints only the boxes a person ticked, so a submission with nothing ticked
  shows no checklist at all. Two rules follow (November 2026):
  - Form A is also known by what it lacks: a part that asks about deceased (or alive) beings,
    has no affiliation menu, and has none of the items about beings that every later form has
    is form A even with no checklist rows (eighty-six parts). Its checklist answers are
    "asked, nothing ticked," not "not asked."
  - Form B has no checklist, and form C with nothing ticked looks the same. A form B part first
    posted after form B's years (2004 to 2007) keeps its form and is flagged (twenty-seven
    parts): its checklist answers read "not asked" and may be "asked, nothing ticked."

  The affiliation menu and the named-figures item arrived together in form D, so comparisons
  of religion and named-figure encounters across forms are confounded with the prompt. Form is
  a stratification variable.
- **What counts as an NDE is decided by circumstance, not content.** The Greyson NDE Scale
  scores what the experience contained, and two of its sixteen items are encounter items, so
  gating on it (or on NDERF's labels, if they depend on it) would favor accounts with
  encounters. Neither is used as a filter. The other Greyson items also co-occur with
  encounters, so a reduced scale doesn't fix this either.
- **What counts is decided by circumstance, and the goal is ruling out induced experiences.**
  (Revised after trial-coding the first fifty practice accounts.) An experience counts if it
  happened during an illness, injury, or medical emergency, or under a threat to life with no
  injury (fear-death experiences count), and nothing else produced it. Recreational drugs,
  meditation or spiritual practice, sleep or dreams, and anesthesia with no reported
  complication are inducers: those experiences form the comparison group. Experiences with
  no threat and no inducer (premonitions, someone else's death) are excluded. We classify the
  reported event, not its credibility: a complication the experiencer reports counts.
- **Flagged, not excluded:** overdoses (alcohol counts as a drug, so alcohol poisoning is an
  overdose, and so is a clinician's dosing error such as too much anesthetic, since a drug in
  excess is the same confound; this holds for a drug taken for its effect too, so an experience during
  such an overdose qualifies, flagged, and isn't a drug experience: decided by the author January 1,
  2027, after the prompt had said both and the two coders split on it), suicide attempts, and a psychoactive medication given as the
  experience began during a real illness or injury (e.g. ketamine for a procedure).
  Sensitivity analyses drop flagged episodes. Where anesthesia ends and that flag begins
  (decided in the final practice runs, November 2026, when a procedure's ketamine after an
  injury was coded as both): a drug given while an illness or injury was itself threatening life
  is the flag, with no inducer; anesthesia for a procedure when nothing else threatened life is
  the inducer. The schema allows the flag only with no inducer. The resolver also sets the overdose flag when
  the life-threat item's cause menu ticks "Drug or medication overdose," since the coder may
  not read that menu and the cause is sometimes given nowhere else (pass A pilot, November
  2026).
- **Conditions that can produce hallucinations or delusions are recorded, and flagged, not
  excluded** (added while designing area 3). Each stated condition is a statement with:
  - its type: psychotic disorder (schizophrenia, schizoaffective, delusional disorder, brief
    psychosis); bipolar disorder; depression with psychotic features; delirium, including
    "ICU psychosis"; dementia; seizure disorder; sleep disorder with hallucinations
    (narcolepsy, sleep paralysis); substance-induced psychosis; other, where the text links
    a condition to hallucinations; or other mental health condition (depression, anxiety,
    PTSD, and the like);
  - when it applied: before the experience, at the time, present at the time but recognized
    later, began after, or not stated;
  - who said so: the experiencer, a clinician as reported, or family;
  - the basis: diagnosed, self-identified, or not stated ("I was diagnosed with" and "I'm
    pretty sure I have" are different claims);
  - the words.

  Recorded only when stated: never inferred from the experience's content, from a medication,
  or from someone calling the experience a hallucination. Physical illnesses are never
  conditions, nor is the illness or injury behind the experience, with one exception: sleep
  apnea is always recorded, outside the flag, because it is linked to sleep paralysis and so to
  perceived hostile presences; a sensitivity analysis can count it in the flag. A stated
  addiction, alcohol included, is a substance use disorder, outside the flag; calling oneself
  an alcoholic or an addict is enough, with no clinical term needed. (Both added after the pass
  A pilot, November 2026, which coded heart failure, a brain haemorrhage, and sleep apnea as
  conditions linked to hallucinations.) Delirium and seizure disorders are
  neurological rather than psychiatric but are the same confound; delirium is the standard
  skeptical explanation for experiences in intensive care. The flag is resolved per episode at
  analysis time from every type except "other mental health condition," present before or at
  the experience. A sensitivity analysis drops flagged episodes.
- **Neurodevelopmental conditions are recorded by the label used,** outside the flag: autism
  (including Asperger's, PDD-NOS, "on the spectrum"); ADHD (including ADD); intellectual
  disability or developmental delay (often a provisional childhood label); specific learning
  disability (dyslexia, dyscalculia); or other neurodevelopmental, with the words kept. They
  are not mental illnesses, so they don't go under "other mental health condition." Not
  lumped, because diagnostic boundaries have shifted (Asperger's folded into autism in DSM-5,
  2013; autism and ADHD couldn't be diagnosed together under DSM-IV; girls once diagnosed with
  ADHD are now often diagnosed autistic): the label as stated keeps that history, and analysis
  can group them, alongside the experiencer's age and the year, if it wants to. Co-occurring
  conditions are separate statements. Recording them changes nothing about eligibility or how
  the rest of an account is coded.
- **Psychiatric medication being taken at the time** is recorded (antipsychotic, mood
  stabilizer, antidepressant, sedative, or other, with the words), separately from a
  psychoactive medication given as the experience began. Explicit only.
- **Closeness to death is a covariate, not a gate:** bodily crisis, minor (fainting, a knock
  with brief unconsciousness, a near-drowning with no bodily event described, whoever got the
  person out), threat only, or unclear. Evidence for a bodily crisis must be a described bodily
  event, not experiential content; a bare "I died" with no physical event described is unclear.
  A bodily event the person reports counts even when nobody witnessed it ("I stopped breathing,"
  alone at night) or no injury was found afterward, since the event is classified as reported,
  not by its credibility. Cardiac arrest is flagged, with its basis (clinician or witness,
  checkbox, self-report, hedged, medically induced), for a strictest-definition sensitivity
  analysis. When several bases apply, the strongest the text gives is recorded: clinician or
  witness, then self-report, then checkbox, then hedged. Medically induced means stopped on
  purpose by clinicians, for surgery or to reset the heart's rhythm. A ticked clinical-death
  option records cardiac arrest at least as checkbox. (The near-drowning, unwitnessed-event,
  and basis rules were settled after the pass A pilot, November 2026.)
- **Pages with several experiences:** every experience of the experiencer's own is recorded,
  including later OBEs and dreams; other people's experiences described on the page are not.
  Only qualifying experiences count. A being counts for the person if it appears in any
  qualifying experience. Prior religion is resolved as of the first qualifying experience.
  Pages with more than one qualifying experience are flagged and dropped in a sensitivity
  analysis. A repeated identical experience is one episode, flagged recurrent. An experience
  the text only says happened is still an episode, marked as not describing it; a bare count
  with nothing to tell the experiences apart ("twice more since") is one episode, recurrent
  (pass A pilot, November 2026).
- **Which episodes qualify, as resolved** (November 22, 2026, after the final practice runs;
  `resolve/area1.ts`). Each episode falls in one of three sets:
  - primary (the qualifying experiences): firsthand (the experiencer, alone or with help); an
    illness or injury, or a threat to life with no injury; no inducer; timing during, in
    recovery afterward, or unclear (only "unrelated" excludes); and the experience described,
    fully or partly;
  - comparison: firsthand and described, with a known inducer (recreational drugs, meditation or
    practice, sleep or a dream, anesthesia with no complication), whatever the context or
    timing, since meditation and dreams come with no threat;
  - excluded, with every reason that applies: not firsthand (a relative, a clinician, someone
    else), no experience described, someone else's death, no threat, unrelated in time, or
    unclear. An unclear context or inducer, or an unknown reporter, is unclear and enters
    neither set: primary takes only experiences with no inducer, comparison only those with a
    known one.

  Flags, which never exclude: overdose, from the coded flag or from the life-threat item's
  "Drug or medication overdose" cause, set on the episodes of that part the questionnaire
  answers describe (none when that's unclear); a hallucination-linked condition, from a flagged
  type whose stated timing is earlier, concurrent, concurrent but recognized later, or missing
  (erring toward dropping more in the sensitivity analysis), on the episodes the
  statement names; a suicide attempt, as coded or from the same item's "Suicide attempt" cause,
  set like the overdose flag; a psychoactive medication at onset, and recurrence, as coded; and
  translation, from the language rules. The first qualifying episode, as of which
  prior religion, the experience date, and area 4's timing are resolved, is the earliest the text
  places in time: two episodes compare by year when both have one (the episode's own text date,
  or the background date of a part that holds only it), else by age when both have one; when the
  order can't be told, the one the page mentions first. Its gap is the first posting year minus
  its year. On the practice record: fifty-four primary episodes on forty-six of fifty pages (six
  with more than one), twelve comparison, thirty-one excluded.
- **The experience date is parsed by rule** from the Background field, which is free text in
  many formats (`derive/dates.ts`), to a year, month, and day with a precision and flags.
  Nothing is guessed: a date with no readable year stays unparsed (about 2% of the
  parts that have the field: "unknown," an age, "twenty years ago," a year in another
  calendar). The conventions, each recorded by a flag:
  - "3/4/1990" is read month first, since NDERF's forms are American, and flagged as
    ambiguous (about 520 parts). A first number over twelve makes it day first, and so does a
    month-first reading that would fall after the posting when the day-first reading doesn't.
  - A two-digit year is the latest century that keeps the experience before the posting.
  - A zero day or month means that part wasn't given.
  - A span ("1979 or 1980") takes its first year, as approximate. Several dates usually mean
    several episodes: the earliest year is kept, and the coder dates each episode from the text.
  - A date after the first posting is flagged, not corrected.
- **Posting dates** are NDERF's, from the index listings. A year before NDERF existed or after
  the crawl is a typo on a listing (one is dated 1009): it is kept as written, flagged, and
  never counts as the first posting.
- **The search site's fields** (NDERF's age band, its AI-inferred country, an experience date,
  the questionnaire's form version, and the Greyson score) are attached to an account only when
  its entry links to the account's own page, or, failing that, when exactly one account carries
  the entry's number and their postings are at most 365 days apart: the two sites'
  numbers don't always line up (`derive/search-site.ts`). That matches 778 accounts. The
  scraper's further matching by name finds pages the archive is missing; it isn't used to
  attach fields. The AI-inferred country keeps NDERF's value as given: a US state is the US, a
  town or a former country gets no code, and a blank, "unknown," or a single letter makes no
  claim.
- **Child** means twelve or younger at the experience; teens are not children for this
  purpose. A stated age is recorded when given. The concern behind it is how reliable small
  children are as narrators, and twelve is a convention, not a natural line. A number decides,
  and the schema checks that child agrees with a coded age. Without a number, the coder uses its
  best judgment from any cue in the text (being grown by then, married or working or at
  university, is no), and unclear is only for cases where either is plausible. Finer age bands
  were considered and rejected after the pass A pilot (November 2026): accounts with only "a
  kid," or a range across any line, would leave the same problem at every boundary.
- **Firsthand** means the experiencer, alone or with help (interviewed, transcribed, or typed by
  someone else). Reports by relatives or clinicians are not firsthand and are excluded from the
  primary analysis. Reporter is recorded per experience, since one page can mix both. A
  relative's relationship to the experiencer uses area 3's kinship parts (role, sex, side,
  link).
- **Gender** is copied from NDERF's structured field (no LLM needed).
- **Country** is recorded as claims with a role (origin, residence, experience location,
  unspecified) and a source. One country per person is resolved for the culture analysis:
  origin > unspecified (a plain "From X" tag) > residence. Experience location is recorded but
  never used, since where it happened says little about how someone was raised. Within a role,
  the experiencer's own statement > NDERF's tag > search-app quick facts > the search site's
  AI-inferred country. In the text, "I lived in" is residence and "grew up in" or "raised in"
  is origin (pass A pilot, November 2026). With no country from any of these, the person is "presumed US" (where
  tags and the AI country overlap, 88% of untagged accounts are US), unless
  the account was translated from another language, in which case it's unknown. The resolved
  country keeps its source, so stated, AI-inferred, and presumed US stay separate; stated US
  will be small, since Americans rarely say they're American. Culture is analyzed through
  country-level groupings defined in the pre-registration.
- **Country and language, as resolved** (November 22, 2026, after the final practice runs;
  `resolve/area1.ts`). Three refinements of the rule above:
  - NDERF's AI-inferred country is the last resort overall, used only when neither the person,
    a tag, nor the quick facts names a country in any role. Read literally, role came first, and
    the AI country carries no role of its own, so an AI guess would have outranked the person's
    own stated residence.
  - A claim that names no particular country (an unnamed regime, a town that can't be mapped) is
    skipped, and the next claim decides.
  - When the deciding claims (one role, one best source) name different countries, none is
    picked: the country is unknown, flagged, and the person isn't presumed American.

  The original language comes from the person's own words, else NDERF's tag, else it is
  presumed English; a page is translated when either says so, and every episode on it gets the
  translated flag. When a translation is stated but no language is named, the original language
  is left empty. A page that was translated, or whose original language isn't English, is never
  presumed US. On the practice record: five countries from the person's own words, eighteen
  from tags, seven from the AI country, eighteen presumed US, and two unknown (one conflict, one
  translated page naming no country).
- **Ethnicity** isn't asked anywhere by NDERF. Explicit heritage statements are coded in
  area 2; they are selective and can be prompted by the experience itself, so they supplement
  country and language rather than define groups.

## Area 2: religious background

- **Statements, then resolution.** Each explicit statement about the experiencer's religion is
  recorded with its tradition, kind (identification, upbringing, attendance, schooling, left), time,
  practice level, source, and context. Prior and current affiliation are resolved by rule.
- **Explicit only.** Never inferred from what was seen, country, heritage, vocabulary
  ("Allah"), or practices ("Mass," "the rosary," speaking in tongues), which risks
  misclassifying liturgical Protestants and eclectic private devotion. Attending a named
  church or group counts. Statements about other individuals aren't coded; statements about
  the household the person was raised in count as upbringing ("we were Lutheran," "my family
  practiced Catholicism").
- **Religious schooling is noted, but doesn't set an affiliation by itself** (decided by the author, January
  1, 2027, after the two coders split on a person raised Hindu who had gone to Catholic schools). Families
  often choose a school for other reasons. Anything else the person says about their religion counts as it
  would without the school. A sensitivity analysis counts schooling as attendance, to see whether the
  results change. Sunday school, catechism, and training for ministry are attendance (a detail drafted by
  Claude, for the author's review).
- **Religion is coded the same way at every age.** Children can have religious faith.
- **Upbringing counts as the person's religion** unless the menu or a statement places a
  different affiliation, or none, at the time of the experience. Lapsed, nominal, or
  non-practicing doesn't override it. "Left the church" with nothing else resolves to unknown.
  Precedence: menu (if informative) > explicit statements about before or at the experience >
  upbringing, resolved as of the first qualifying experience. "Do not know," "No comment,"
  and an untouched "Select" aren't informative, so statements and upbringing fill in (marked
  as such). "Other Christian" is informative and outranks upbringing. An affiliation or
  attendance stated for the same time as the menu answer is added to it (Catholic plus Edgar
  Cayce meetings). Conflicts are flagged, not silently resolved.
- **Categories.** Christian means Trinitarian: Catholic, Orthodox, Protestant, and
  Christian-unspecified. Latter-day Saints and Jehovah's Witnesses are separate categories;
  other non-Trinitarian groups (Christian Science, Oneness Pentecostals) share one. Protestants are coded by family (Lutheran, Baptist,
  Pentecostal, …) and by body only when named (LCMS, PCA); there is no evangelical/mainline
  split, since denominations don't map cleanly onto it. A bare "nondenominational" is the
  nondenominational Protestant family; self-labels with no church named ("born again,
  spirit-filled") are Christian-unspecified, with the wording kept. "Spiritual but not
  religious" goes with "nothing in particular (religious)." Pluralist answers that name no
  tradition ("truth in all traditions") are "several, unspecified"; named traditions are coded
  individually. A movement that grows out of one tradition goes under it (a Sai Baba devotee
  under Hindu); syncretic esoteric movements (Theosophy, Edgar Cayce, the Urantia Book) go
  under New Age.
- **Orientation is not affiliation.** Forms A–C's Liberal/Moderate/Conservative answer is kept
  as theological orientation. Form D's items on importance of religious life and belief in God
  before the experience are kept as their own variables. The words typed after the orientation
  are the person's own answer and the only affiliation those forms give, so a named affiliation
  or stance there is always coded ("Moderate Methodist," "Liberal agnostic"). A bare "none" or
  "nil" after it is not coded, so religion stays unknown unless something else on the page
  states it: it may mean only that the person had nothing to add, and leaving the data missing
  is better than miscoding it. (Pass A pilot, November 2026: the coder had been skipping the
  typed words.)
- **Comments on the menu answer** (pass A pilot, November 2026). One that only restates the
  menu ("same as before") is not a statement. One that only qualifies the menu's tradition (how
  often the person attended, how seriously they took it) is a statement with the menu's
  tradition, the comment as its term, and a practice level, so the practice is recorded.
- **Kinds, as the pilot showed them confused.** Upbringing is only the household the person
  was raised in; their own "I was never religious" or "Catholic out of family habit" is an
  identification. Leaving means leaving a religion, never a faith that grew stronger. A belief
  (in reincarnation, in an afterlife) is not a tradition and isn't recorded as a statement.
- **Statements prompted by the encounter** (offered to explain something in the experience,
  wherever they appear) are flagged, and a sensitivity analysis drops them from backfill.
  Flagging is by context, not by questionnaire item: the "consistent with your earthly
  beliefs" item is where people most naturally describe what they believed before. This
  matters most for forms A–C, where text is the only source of affiliation.
- **Resolving religion** (November 22, 2026, after the final practice runs; `resolve/area2.ts`).
  Prior religion is read as of the first qualifying episode, from the menu of the part that holds
  it; on a page with none, as of the earliest comparison episode, else the first episode, so
  comparison-group pages get a prior religion too.
  - Which statements speak for that time: those timed before or at the experience. Childhood
    statements count too when that experience happened in childhood; otherwise they, with any
    upbringing, are the fallback. A statement with no time given decides nothing. Religion now
    reads statements timed now, and those about the years after the experience only when none
    is timed now; it has no fallback.
  - Attendance sets an affiliation only when it names a church or group, so a bare "church"
    attended a few times leaves religion unknown.
  - A statement timed like an informative menu answer does one of three things. It
    adds its tradition, when one person can hold both (Catholic, plus a study circle on an
    esoteric author: Catholic and New Age). It narrows the menu's answer, when it names a
    specific version (Protestant made Baptist; Other Christian made a named church); a bare
    "Christian" never overrides a named church. Or it conflicts, when both can't be true of one
    person at one time: no religion against a religion; two different churches, Christian or
    non-Trinitarian (Catholic and Lutheran; Protestant and Jehovah's Witness); or two different
    kinds of no religion (agnostic and atheist). A conflict is flagged and the menu's answer is
    used. With no informative menu answer, the same test runs between the statements
    themselves.
  - Statements that conflict with each other keep what they agree on, flagged (decided by the author,
    January 1, 2027): agnostic and atheist leave no religion, with no kind given; Lutheran and Baptist leave
    Protestant. Those that agree on nothing (Catholic and Lutheran; no religion and a religion) leave
    religion unknown, or the menu's answer if it gave one. Before this, every such conflict left religion
    unknown, which lost people whose statements all said the same broad thing. It was noticed
    when one practice page changed from no religion to unknown between two runs. About half the archive has
    no menu to settle such a case.
  - "Other or several" with no text naming a tradition leaves religion unknown, as "Do not
    know," "No comment," an untouched "Select," and an unrecognized answer do (the first two
    keep their own status).
  - The practice level comes only from the statements about that time that give the resolved
    tradition, a comment qualifying the menu included, and stays empty when they disagree. The
    importance item stays its own variable.
  - A resolution is flagged when a statement offered to explain the experience decided it, and
    the resolver can run without such statements for the sensitivity analysis.

  On the practice record, prior religion matches the practice coding's resolution on all forty-eight
  pages where it settled one, with one conflict flagged. Both are Claude's work, so this shows that the
  rule does what was meant, not that it answers correctly.

## Area 3: encounters

What to capture is set out in [area3-requirements.md](area3-requirements.md); how it is modeled
is decided here. Designed one cluster at a time, after reading practice round 1, then
trial-coded on that round and revised. Everything below is in the schema (v4 draft).

### Identity: how and when a being was identified

- **Identity is a list of claims on each encounter,** not one field. One being can carry
  several identities (a figure called God throughout, whom a questionnaire answer then
  reasons was Jesus; a Theosophical master named together with the saint he is said to have
  been), and a single field would have to drop all but one. An empty list means the being was
  never identified.
- **Each claim records** the words used (copied, within the cap), the referent we code
  them as (vocabulary: next cluster), when, how, certainty, and evidence. Evidence already says
  whether the claim is in the narrative or in which questionnaire item, so "named only in the
  named-figures item" is computed, not coded.
- **One claim per referent per timing.** A name used throughout, plus one answer saying the
  being was recognized at once, is one claim, timed during. Recognized during and confirmed
  afterward from a photo is two claims.
- **When: during, after, or not stated, coded strictly.** During only when the text tells the
  act of identifying as part of the experience (knowing, recognizing, being told). After only
  when it places it later (didn't know at the time; a later article or photo). Otherwise not
  stated, including for relatives and for names simply used in telling the story ("then
  Jesus said"). Narratives are written in hindsight, and forcing a choice would push guesses
  toward during. A present-tense conviction ("I'm sure it was") doesn't say when it formed.
  Presuming that people known in life were recognized on sight is an analysis-time rule, not
  coding. Not stated is expected to be the largest group.
- **How,** one or more, and only when the text gives it as the way the person knew (describing
  a beard and a robe isn't saying the being was known by them):

  | How | Meaning | Timing |
  |---|---|---|
  | announced | the being, or another being, said or conveyed who it was | during only |
  | recognized | recognized as someone already familiar: known in life, or felt known | either |
  | appearance | by how it looked: features, wounds, likeness to a picture or statue; afterward, a photo seen later | either |
  | knowing | knew or felt who it was with no means given ("just knew," "felt it was") | either |
  | reasoned | worked out from doctrine, from what the being did, or from what happened | either |
  | told by a person | someone in ordinary life identified it (a relative, clergy, a psychic) | after only |
  | reading or media | from reading, TV, or film | after only |
  | not stated | no means given | either |

- **Certainty:** asserted; hedged ("I think," "might have been," "of some sort," either-or
  lists that offer two or three identities, or an "Uncertain" menu answer on the item whose comment
  gives the name); or resemblance only ("looked like," "reminded me of"), unless the person
  goes on to say it was that being. Resemblances are kept as claims, so hedged recognitions
  can be counted or dropped. "Felt it was" is how (knowing), not a hedge. A remark about the
  referent rather than the being met (that a figure from one tradition can look like one from
  another) is not a claim.
  - "I would describe it as" is a hedge: choosing a word, not saying who it was.
  - An identity offered as a question ("Was it my angel?") is a hedged claim.
  - A label marked as the experiencer's own word ("lights, which I called angels"; "angels,
    or whatever you'd call them") is hedged, with the words kept.
  - When passages differ, the claim takes the strongest certainty any of them states, and the
    hedged passages stay in evidence. A yes-or-no "hedged elsewhere" records that some passage
    was weaker, so the strictest Jesus rung can be reported both ways.
- **Kept out of identity:** priming before the experience (a devotional object addressed daily
  beforehand) and memories recovered after exposure (an encounter remembered only after a TV
  program). They describe how the expectation or memory came about, not how the being was
  identified, and belong to provenance (below).

### What counts as an encounter, and what one entry is

- **An encounter is any being the person perceives during an episode, by any means,** with
  one or more ways it was perceived: seen, heard, sensed as a presence, touched, or mind to
  mind. The person's own body never counts (a separate double of oneself is a question for the
  being categories). A being only credited with something in the experience and never
  perceived (a pull later put down to a deity's love; being sent back with nothing seen or
  heard) also gets an entry, marked "credited only," so it can be counted or dropped. Who sends
  people back is one of the roles. So does a being the experiencer only infers from something
  else (a crack of sound taken to be a demon's whip): a hedged claim, credited only.
  "Credited" means within the experience: a belief about something outside it (that God saved
  the person in the accident, or gave them words afterward) is not an encounter. A being in an
  experience mentioned only in passing ("there were angels on other occasions too") is perceived "not
  stated," which, like "credited only," stands alone (pass B pilot, November 2026).
- **A force isn't treated as a being unless the text gives it a will or a voice,** or calls it a being or
  presence. "A presence urging me to return" is an encounter; "I was pulled back" is
  not. The same goes for a hostile phenomenon with no agent (hail of light striking from every
  side): distressing content (torment), not orbs, unless the text gives it intent (it chases,
  mocks, speaks) or calls it a being. "Orb" then means orbs presented as beings.
- **Only literal reports are coded; similes are not encounters.** Figurative: "like," "as
  if," "as though," "seemed to," or "felt like" with nothing more, and stock metaphors ("the
  sea was calling me"). Literal: a plain statement that it happened, reported speech with
  content, or a described exchange. A literal report with a qualifier ("I think the trees
  were speaking") is a hedged claim. When it's truly unclear, nothing is coded, and the two
  models' disagreement shows the case. So "music like a choir of angels" describes a sound,
  while "I heard angels singing" claims angels (heard). A checkbox saying "beings" on a page
  with only a simile is a disagreement, computed like any other.
- **Something normally inanimate that communicates with the experiencer or acts toward
  them,** reported literally (an invented example: a stream that speaks and asks them to
  follow), is an encounter in its own category, among the controls. One passage can hold
  both kinds of report: "the river spoke to me" is coded, "the river seemed to wash me
  clean" is not (no "heals").
- **Surroundings described as alive or aware,** with nothing interacting with the experiencer
  ("everything there was alive"), are a yes-or-no flag on the episode, with the words and
  evidence, under the same literal-report test. They're a known motif, but not encounters.
- **People inside a scene the experiencer watches are not encounters:** a life review, a past
  life, a preview of the future. They're memories or visions, not beings met. Two exceptions:
  a figure in the scene who turns to the experiencer and interacts with them, and a being
  beside the experiencer who shows them the scene. A future child who greets the experiencer
  directly is met, and is an encounter.
- **Physical presence is coded, because some cases are ambiguous.** People in the physical
  setting are not of interest, but whether a person was really there or met within the
  experience isn't always clear. Each encounter is coded: physically present (perceived during
  the experience, usually from out of the body), part of the experience, or unclear. A living
  person can be either: a living friend glimpsed at work elsewhere in the building is
  physically present; a living spouse seen among figures beyond the light is part of the
  experience. A stranger met just after returning to the body and presented as more than
  ordinary is unclear. Another dying person's spirit seen leaving their body is part of the
  experience: the body is there, but what is seen can only be seen within the experience. A
  voice calling the experiencer's name just as they return is unclear unless the text says
  whose it was (a doctor's is physically present; one from the light is part of the
  experience). Ordinary perception before the experience starts or after it ends is
  not an encounter. This is separate from where an experiential being appears (a deceased
  relative standing by the bed versus an otherworldly place), which comes with descriptions.
- **One entry per individual given an identity or a description of its own;** the rest stay in
  a group entry with a count: an exact number, several, many, unspecified, or one or more (a
  voice written as "he/they"). A crowd with one known person singled out is two entries.
  Physically present people of one kind (medical staff) are one group entry.
- **Beings the text doesn't equate are separate entries,** even when they might be the same
  (a figure on a throne, a guide, and an ancestor who leads the way). Merging would be a
  judgment the text doesn't make; analysis can still read them together.
- **One entry per episode,** since episodes qualify separately, with an optional link only when
  the text says it was the same individual ("the same being," "him again"). "A being of light"
  in both episodes is the same kind of being, not necessarily the same one: no link.

### Checkbox answers, and where each encounter is reported

- **Menu answers to the being items are recorded by rule** in the derived file, per part: the
  option picked for "Did you see any beings in your experience?", "Did you see deceased or
  religious spirits?", the deceased (or alive) beings item, the mystical-being item, and the
  named-figures item, and whether the checklist's "Presence of unearthly beings" and "Presence
  of deceased persons" were ticked. These are fixed options, so no LLM is needed.
- **Encounters hold only what is described,** in the narrative or in an answer's comment. A box
  ticked with nothing described creates no encounter. Keeping the two independent lets their
  disagreement (King 2022, and Greyson's reply) be computed by comparing them: beings ticked
  but none described, or beings described where the item was answered "No."
- **Where an encounter is reported** (narrative only, questionnaire only and in which items, or
  both) is computed from its evidence, not coded.

### Who is encountered: categories

- **Every encounter gets at least one category, including unidentified beings.** Beings of
  light, a voice or felt presence with no form, guides, councils or robed figures, orbs,
  unrecognized humans, and other unidentified beings (an "entity" none of these describes)
  are identity claims in an "unidentified" group. A being of light later
  named Jesus is one encounter with two claims. "Never identified" means no claim outside the
  unidentified group. (This replaced a proposal to type unidentified beings only from their
  descriptions, which would have dropped categories the requirements ask for.)
- **The category list** is the one in [area3-requirements.md](area3-requirements.md), placed
  as follows:
  - Vital status and what the experiencer knew are attributes, not categories, so living and
    deceased people share categories.
  - Angels are their own category regardless of tradition (Michael is never filed as
    Catholic). Biblical figures are a shared category.
  - Clergy or religious the experiencer knew personally are a category under people, apart
    from saints and luminaries.
  - Living religious leaders not known personally are one category, regardless of tradition.
  - Children who died before birth (miscarried, stillborn, or aborted) and children not yet
    born are family, by role.
  - The experiencer's own double or higher self, appearing as a separate being, is a
    category. One's own body never counts. The category is for a being the experiencer
    identifies as themselves in some form, hedged when they waver ("it wasn't me, but I call
    it my higher self"); a being that only looks like them gets the representation
    "personal likeness," with whatever claim fits.
  - A person's "ghost" or "spirit" is an unrecognized human with vital status dead,
    since the word says so; one not described as human-shaped is an unidentified being.
  - Someone else's child met before conception (a friend's son) is a friend or acquaintance,
    type other, with the words; vital status and the later birth are recorded as for the
    experiencer's own future children.
  - An ordinary animal behaving with hostility is an animal (role: hostile beast); a monstrous
    or demonic beast is a hostile being.
  - Something normally inanimate that communicates or acts (sand, water, a tree) is an
    animate object or landscape, among the controls (extraterrestrials, folkloric beings,
    fictional characters, mechanical beings).
  - Anything else is "other," with the words kept.
- **Named figures get their subcategory from a pre-registered table, not from the model.** The
  model gives each named figure a canonical name (our spelling, not copied text, so variant
  spellings and titles of one figure group together). The table maps each name to a
  subcategory (early or medieval saint, Orthodox saint, post-Reformation Catholic saint,
  Protestant saint or luminary, biblical figure, a tradition's figures, non-religious
  historical figure) and to its traditions, which can be several (Jesus is also Isa; Mary,
  Maryam; Moses, Musa).
- **A saint is any departed Christian whom a Christian community holds in reverence,** with or
  without a calendar or canonization: Baptists, who have no sanctoral calendar, revere Billy
  Graham as surely as Rome has canonized Padre Pio. The coding prompt says so, since a model's
  default idea of a saint is Catholic (November 2026). Jesus claims stay as decided: the text
  names him, calls the figure the Son, or shows a marker unique to him, such as the wounds of
  the crucifixion.
- **Saints are grouped by when they lived and which split divides them, not by who canonized
  them.** An early or medieval saint is shared heritage: anyone who died before the East-West
  schism (1054), church fathers included, and Western saints who died between 1054 and the
  Reformation (about 1517), such as St. Francis, whom Protestants claim as fully as Catholics.
  Eastern saints who died after 1054 (Gregory Palamas, Seraphim of Sarov), or for the Oriental
  Orthodox after Chalcedon (451), are Orthodox saints; Western saints after about 1517 (Padre
  Pio) are post-Reformation Catholic saints; Protestant figures after about 1517 are Protestant
  saints or luminaries. Dating is by death, not canonization (Joan of Arc died in 1431 and was
  canonized in 1920). Figures near a line, and pre-Reformation figures only Protestants claim
  (Hus, Wycliffe), are decided once per name in the table. Which traditions claim a figure is
  the table's, not the subcategory's.
- **Whether a figure is religious or secular is decided once per name:** known mainly for
  faith (theologian, martyr, missionary) or commemorated on a church calendar counts as
  religious. A name not in the table gets the model's suggested subcategory, is flagged for
  review, and is added. The table's traditions feed the cross-tradition analysis.
- **The referent comes only from the text, never from the experiencer's background.** The term
  is always recorded. Coding a Christian's "God" as Christ because they are Christian would put
  prior religion into the encounter coding, and the cross-tradition comparison would partly
  measure our own assumption. "God" stays God. When the text gives grounds that the figure is
  Christ (the person equates them, the figure bears wounds, it is called the Son), that is a
  second claim, Jesus, with how it was established.

### People in detail: relationships

- **A relationship is built from parts, not one long list,** so counts can be as granular as
  needed (grandmothers versus grandfathers) without well over a hundred entries:
  - base role: parent, child, sibling, grandparent, grandchild, aunt or uncle, niece or nephew,
    cousin, spouse, partner, godparent, godchild, ancestor (unspecified), or relative
    (unspecified);
  - sex: female, male, or not stated, from a gendered word or pronouns in the text, never from
    a name;
  - greats: how many ("fifth great-grandfather" is five);
  - side: maternal, paternal, or not stated;
  - link: blood, half, step, in-law, adoptive, foster, by marriage, or former (an ex-spouse or
    ex-partner);
  - the words as written.

  Finer detail (a second cousin once removed) stays only in the words. Children who died
  before birth or were not yet born are children or siblings by role; the rest is vital
  status.
- **Friends and acquaintances get one or more types:** childhood friend, school friend or
  classmate, close friend, coworker, military comrade, neighbor, mentor or teacher,
  acquaintance, unspecified (just "my friend"), or other, with the words kept. Clinical or
  paid care is split by direction: their patient (the experiencer was their clinician or paid
  carer, as in many shared-death accounts) or their clinician or carer (the experiencer's own
  doctor, nurse, therapist, or paid carer). Anyone else known through work who isn't a
  coworker or mentor (a client, a customer, an employer) is "other professional." Unpaid care
  within a family stays with family, where closeness covers it; a chaplain is clergy. Medical
  staff seen at the scene are usually strangers: a group of unrecognized people, no tie. The friend
  types wait for the people pass; the first run codes the category, so its prompt says that the
  person's own clinician, or a patient they cared for, is a friend or acquaintance (pass B pilot,
  November 2026).
- **People known in life whose relationship isn't stated** ("people I knew") have their own
  category, since they could be family or friends. Like family and friends, they need vital
  status and never get a canonical name.
- **Clergy known personally get a religious role:** priest, pastor or minister, deacon, nun or
  religious sister, monk or religious brother, rabbi, imam, or other. A relative or friend who
  was also clergy stays family or friend, with the religious role recorded alongside. "Clergy
  known personally" means people known through that role: one's own pastor, a school chaplain,
  a sister who taught one.
- **Kinship words for beings never known in life don't make them family or friends.** Figures
  called friends known forever though never seen before, or a "soul family," are unidentified
  beings (robed figures, a council, or other), with the words kept. A specific relative never
  met, such as an ancestor, is still family.

### People in detail: vital status and what the experiencer knew

- **Vital status** records whether a person or animal was living when the experience happened. Everything
  the experiencer reports counts, including what they found out later. So if they met a friend they
  believed was alive, and then learned the friend had already died, the friend's status is dead.

  | Status | Used for |
  |---|---|
  | Alive | Someone living at the time. |
  | Dead | Someone who had been born and had died by then. |
  | Died before birth | A child who died by miscarriage, stillbirth, or abortion. Which of these it was is recorded if the account says. |
  | In the womb | A child whose mother was already pregnant then. |
  | Not yet conceived | A child conceived after the experience. |
  | Not yet born, timing unclear | A child born later, when the account doesn't say whether the pregnancy had begun. |
  | Not stated | The account doesn't say. |

  The names describe timing only. They don't say what the being is. That is why the codebook uses "died
  before birth" and not "never born," and "not yet conceived" and not "pre-existing soul." If the
  experiencer calls the child something like "a soul waiting to come," those words are kept with the
  encounter, and the status still records only the timing.
- **Peak in Darien cases: what the experiencer knew.** In a Peak in Darien case, the experiencer meets
  someone who has died, doesn't know about the death, and finds out only afterward. Such cases are much
  discussed because the experiencer had no reason to expect that person among the dead. To find them, the
  codebook records whether the experiencer knew of the death when the experience happened:
  - **Knew:** the account says so, or the death plainly comes earlier in their story.
  - **Didn't know:** only when the account says so. They learned of the death afterward, or were surprised
    to see the person because they believed them alive.
  - **Not stated:** anything else.

  For each Peak in Darien case, two more things are recorded as the account gives them: how the
  experiencer learned of the death (from family, from news or an obituary, from records or genealogy, or
  some other way), and whether the person died close to the experience or earlier.

  A similar case is kept separate: someone who was alive during the experience and died soon after. It has
  its own flag.
- **Future children:** whether the text reports that the child was later born, and whether
  anything foretold matched (a name, the sex).

### People in detail: familiarity, closeness, age, and living people

No questionnaire form asks about relatives, friends, or pets, and only one page in the archive
has an item on the age of the deceased, so all of this comes from the text.

- **Prior familiarity, for every encounter:** knew personally; knew of (from stories, photos,
  pictures, or teaching); claims no prior knowledge ("never heard of," "knew nothing about"),
  with the words kept; or not stated. Only from the text, never from the person's background:
  a Christian meeting Jesus is "not stated" unless the text says how they knew of him.
  Familiarity is about ordinary life. Meeting the being before in an earlier experience (a
  childhood vision, a meditation) is the link between episodes: the earlier experience is an
  episode of its own, with an encounter linked as the same being, and the episodes' dates or
  ages give the order. So "I knew the light from meditation" needs a small episode and a
  linked encounter.
- **A relative never met can be implied by kinship:** from three greats up
  (great-great-great-grandparent and beyond), "never met" is implied unless the text says
  they met. With fewer, the text decides; if it's silent, the relative is family with
  familiarity "not stated."
- **Closeness, for every relative and friend, only when stated:** whether they were a
  formative presence (raised the experiencer or shared their childhood household), and
  attachment language (closer than the role suggests, close, distant, or estranged or in
  conflict), with the words kept. Not limited to step-relations and in-laws: a grandparent who
  raised the experiencer is the same information. Estrangement is included because
  reconciliation is likely a theme of its own.
- **Time since death and apparent age, for deceased people and animals.** Time since death is
  a number of years or a range, stated or computed from dates in the text (marked as which),
  or else: shortly before (days or weeks), within a year, some years with no number, before
  the experiencer was born, or not stated. Apparent age: as when they died, younger, older (a
  child appearing grown), ageless, or not stated, with a stated age recorded when given. A
  child who died before birth and appears as an infant is "as when they died"; a toddler or
  older is "older." The question is whether they grew up in the afterlife.
- **Apparent condition, for the deceased,** only when the text contrasts it with life or
  death: healed or whole (walking when paralysed in life, well when they died ill), as at
  death (injured or ill), or not stated. A common motif that apparent age doesn't capture.
- **Living people met as part of the experience:** how the experiencer explains it (higher
  self, bilocation, a dream element, the person was also near death or ill at the time, other,
  or no explanation offered), with the words kept.

### Representation and place

- **Representation level, for every encounter, the most specific that applies:** not
  described (named or mentioned with no visual description, including voices and formless
  presences; the ways it was perceived say whether it was seen); light or formless (a light,
  glow, orb, mist, or energy with no figure); generic figure (no features specific to anyone:
  robes, a beard, a hood, a body of light); personal likeness (looking like a particular
  person or animal: a relative as they looked in life, or a being that looks like the
  experiencer); or iconographically specific (features tied to a particular
  figure, tradition, or role: wounds, a crown of thorns, a halo, wings, many arms, an animal
  head, a trident, a monastic habit, horns and a pitchfork). A bearded figure in a robe is
  generic.
- **Visual details: the words, plus a coded feature.** One entry per feature per encounter,
  with the words (up to six), the colors when stated (in the order described, so eyes that
  turn from grey to green keep both), how it was perceived (seen, felt, or heard: claws felt
  in the dark count), and evidence for every place it is mentioned. Representation is a
  visual judgment, so only seen details bear on it: a being with only felt details is still
  "not described. Features come from a starter list grouped by the figures they point to (Christ,
  angels, saints and clergy, South Asian traditions, hostile beings, general), plus "other"
  with the words kept. The list grows during trial coding and is frozen before the holdout.
  Two consistency rules: "not described" has no details, and "iconographically specific" needs
  at least one feature outside the general group (or "other"). What a feature points to is
  decided at analysis time by a fixed map, never by the coder, so the hostile group can be
  split into folkloric and scriptural imagery there. Expressions (smiling) belong to
  disposition; beings around a figure are encounters of their own.
- **The feature list so far.** Grouped for reading only; the analysis map is keyed on the pair
  of figure category and feature, because a feature can mean different things on different
  figures (a serpent under Mary's feet versus a serpent as the being; Michael's sword versus a
  sword piercing Mary's heart).
  - Christ: wounds, crown of thorns, cross, sacred heart, lamb.
  - Mary: mantle or veil, crown of stars, crescent moon, rosary, scapular, immaculate heart,
    holding an infant.
  - Christ and Mary: rays (from the heart, the hands, or around the figure).
  - Angels: wings, sword, trumpet, armor, scales.
  - Saints and clergy: halo, monastic habit, clerical dress.
  - South Asian traditions: many arms, animal head, blue skin, trident, rope or noose, ledger.
  - Buddhist: vase.
  - Hostile beings: horns, red skin, pitchfork, hooves, tail (folkloric); serpent, dragon,
    lion (scriptural); claws.
  - General: robe, beard, hood, throne, book, staff, crown, body of light; flowers, with a kind
    (rose, lily, lotus, other, or not stated) so one feature serves any figure; hair color, eye
    color, and skin tone (only as stated); face not visible; head covering; hands in prayer;
    blessing gesture; modern clothing; period clothing.
  - Other, with the words kept.

  Colors: white, black or dark, gold, silver, blue, red, purple, brown, grey, green, pale, tan
  or olive, blond, other. "Other" features are exempt from one-per-feature, since two can be
  unrelated (a lantern, and a ribbon tied to it). Whether clothing is unusual for a figure (modern dress on Jesus or Mary,
  but not on a deceased grandmother) is decided at analysis time, not by the coder.
- **Comparisons to images and media, for every encounter:** the kind (painting or picture,
  statue or icon, film or TV, book or illustration, or other), and the specific work if named
  (words kept) or "general" if not. This gives area 4 a direct measure of media influence.
- **Where the being appeared, more than one place allowed:** earthly surroundings (by the body
  or elsewhere on earth), transitional (a tunnel, darkness, a void), otherworldly, or unclear.
  Transitional can be folded into otherworldly at analysis for a two-way split.
- **Apparent sex, for every being:** female, male, neither or both, or not stated, from the
  description or pronouns; never from a name, and never from the pronouns conventionally used
  for God. Needed for Mary's first level (an unnamed radiant woman) and for unidentified beings.

### Mary, hostile beings, and animals

- **Mary's three levels, mostly computed.** Any encounter with a Mary claim is at least level
  two. Level three is a Mary encounter with confessional content, recorded as a list on any
  encounter where it appears: rosary, scapular, purgatory, novena, intercession (she prays
  for someone) or invocation (someone prays to her or asks her prayers), an apparition title,
  or other devotion, with the words kept. The traditions draw their line between intercession
  and invocation, so they're coded apart. Visible rosaries and scapulars also count through the
  visual features. Which traditions each item fits is decided in a pre-registered table (below),
  never by the coder. Titles need this most: "Mother of God" is not
  Catholic-specific (the Orthodox Theotokos; the Formula of Concord, Solid Declaration VIII),
  while apparition titles (Guadalupe, Fatima, Lourdes) are. Level one is computed from
  unidentified female beings who are part of the experience and interact with the
  experiencer (an action toward them, or some communication), so a passer-by in the scenery
  doesn't count. Unrecognized humans stay in: "a woman in white who comforted me" is the
  central case. Plus one coded flag for maternal language, with the words
  kept: the text describes her as motherly ("motherly," "like a mother"), or she addresses
  the experiencer as her child ("my son," "my child"). Tenderness alone (a caress) doesn't
  count. The flag lets the pre-registration define level one broadly (any such being) or
  narrowly (one with maternal language).
- **Hostile iconography types are coded directly for hostile beings,** more than one allowed:
  folkloric; scriptural (serpent, dragon, roaring lion, or a deceptive "angel of light," only
  when the text says a being of light deceived or turned hostile); shadow beings; mocking or
  grotesque human-like spirits; amorphous creatures; an unseen terrifying presence. The visual
  features hold the specifics. Coding the type directly also catches a comparison with no
  features listed (looking like a cartoon devil).
- **Animals:** role, one or more (own pet, someone else's pet, working or farm animal,
  scenery, animal-form guide, companion (stays with or comforts the experiencer, as a deer walking
  beside them), or hostile beast); species (dog, cat, horse, bird, small pet,
  reptile or amphibian, or other, with the words kept); and the pet's name if given. Whether
  the experiencer knew it had died is vital status; whether it communicated comes from the
  communication fields, which apply to every being.

### Disposition, actions, communication, and response

- **Disposition toward the experiencer, for every encounter, one or more:** loving, neutral or
  instructive, hostile, ambiguous and unsettling, or not stated (alone: a bystander, a figure
  who never notices them). More than one, because a being can change (stern, then loving).
- **Actions, one or more, each with evidence:** welcomes or greets; comforts or shows
  affection; guides or escorts; blocks the way; sends back or discusses returning; conveys a
  purpose or mission; reviews or judges the experiencer's life (a book, a ledger, weighing);
  forgives; teaches; reveals knowledge (theological, cosmic, or about the future); answers
  questions; heals; warns; gives instructions or requests (including Mary's); attacks or
  torments; rescues or protects; shows knowledge of earthly events since their death (a
  deceased relative mentioning a birth or a wedding that came after); or other.
  "Sends back" records every reason given: not your time, unfinished purpose, others need
  you, a mistake (the "wrong person" motif), offered a choice, or none given (alone). A being
  can give two (a choice, and a spouse who needs them). "Gives instructions or
  requests" records what was asked, one or more, with the words kept: pray; a specific devotion
  (the rosary, a novena); join, return to, or leave a church or religion; how to live; pass a
  message on to others; care for a particular person; a practical action, what to do now to
  survive or reach safety ("breathe," "go left"); or other. It applies to any being, so
  Mary's requests can be compared with Jesus's or a deceased relative's.
- **Communication mode, for every being:** spoken words, mind to mind, instant knowing,
  showing (images or scenes), no communication, or not stated, kept consistent with the ways
  the being was perceived. A voice placed in the head or mind ("as if inside my head," "in
  my mind," "telepathic," "without words") is mind to mind, even when the text says "heard,"
  which is just the ordinary verb; spoken words are a voice with no such marker. Both are
  recorded only when the text gives both modes.
- **The experiencer's denial that it was a being** is kept when they still describe an
  exchange with it ("I met no being, only the Presence," "it wasn't a person, more like…"),
  with the words. The encounter is coded as usual; non-dual accounts are likely to do this.
- **Denied identities** are kept on the encounter: "Are you God?" "No." Each records the
  category (and canonical name for a named figure), who denied it (the being or the
  experiencer), and the words. Claims stay positive; a Jesus denial is also a negated Jesus
  mention.
- **The experiencer's response, one or more:** awe, fear, awareness of sin, worship, love or
  joy, peace, or arguing or resisting (pleading to stay is common).
- **Names invoked against hostile beings,** for hostile encounters that are part of the
  experience or unclear, never physically present people (a human attacker at the scene):
  whether the experiencer invoked a name or prayed;
  which name (the words and the referent: Jesus, God, Mary, or other); and the effect
  (dispelled, no effect, or not stated). An invocation of Jesus also counts as a Jesus mention.
- **No separate check against King's (2024) six themes for Jesus encounters.** The actions
  record what each being did, so King's themes can be analyzed from them if wanted.

### Doctrinal statements

- **Doctrine is its own list, linked to encounters,** not nested inside them, so statements
  with no being and the experiencer's later commentary are kept apart rather than lost. The
  same proposition can appear twice: conveyed by a being during the experience, and again as
  the experiencer's own view in a later answer. Each statement records:
  - the doctrine, from a pre-registered list, or "other" with the words kept;
  - the stance: affirms, denies, or reinterprets (neither a clean yes nor a clean no: "the
    resurrection is spiritual, not bodily");
  - certainty: asserted or hedged ("I think," "or something like it"), as for identity claims;
  - the source: conveyed by a being during the experience (linked to that encounter), shown
    during the experience (a scene, no being speaking), understood during the experience with
    no being, the experiencer's own view before the experience, their own view afterward, or
    not stated. A before-and-after pair on one doctrine shows a changed belief directly;
  - evidence.

  "During" follows the strict rule for identity timing. Questionnaire items that begin "During
  your experience, did you gain information about…" don't decide it: answers often drift into
  present belief, so the text decides, and the evidence records the item for analysis.
- **Starter list:** life after death (only when stated as a claim, never inferred from the
  experience itself; denials and reinterpretations are the informative cases); virgin birth of Jesus; resurrection of Jesus; a general resurrection at
  the end of time (taught in classical forms of all three Abrahamic faiths, read non-literally
  by Reform Judaism and the Bahá'í Faith, hence "reinterprets"); exclusivism (Christ, or one
  faith, is the only way); religious pluralism (all religions lead to God or hold truth);
  religion as human-made or unnecessary (not the same as pluralism); reincarnation or past
  lives; pre-existence of souls (rejected by Christian orthodoxy, affirmed in LDS teaching and
  some New Age writing; it bears on children met before conception); universal salvation; the
  Trinity (statements about the Godhead itself; "Jesus was only a teacher" is the divinity of
  Jesus); divinity of Jesus; atonement; the self as divine; the departed
  are aware of people and events on earth (soul sleep, taught by Seventh-day Adventists and
  Jehovah's Witnesses, denies it outright); the departed pray or intercede for the living.
  Judgment after death, by God or a being ("reinterprets" covers "you judge yourself"); a
  final judgment at the end of time; hell exists; purgatory. Grows during trial coding; frozen
  before the holdout.
- **"Other" is only for claims about God, salvation, or the afterlife** that the list misses
  (an invented example: "only the gentle can stay here"). Moral and practical teachings stay
  in the encounter's actions (teaches; instructions on how to live), with their content
  uncoded.
- **What isn't a doctrinal statement** (November 2026, while drafting pass C's prompt). That God
  exists, or that the person believes in God, isn't one: it is on nearly every page and would
  fill "other." Personal devotion ("I sing to Jesus at dawn") isn't one either, unless it states a
  proposition on the list (that Jesus is God, that his death atoned for sin); it is a mention
  of the person's own faith.
- **One statement per doctrine, stance, source, being, and episode,** with every place it is
  stated in its evidence and the strongest certainty any passage states, as for identity claims.
  "Other" is exempt, since two claims under it can be unrelated (a being on one practice page
  conveyed two). A statement names its episode only when it was conveyed, shown, or understood
  in one; a view held before or after never does (November 2026, checked).
- **Hell is split into three things, kept apart:** what the experience contained (distressing
  content, on the episode, below), what the experiencer calls it (below), and the doctrine
  here, for stated propositions only. When a statement says what hell is like, it records the
  qualities stated, as many as apply, because they aren't exclusive: eternal; temporary or
  remedial; ends in annihilation; self-chosen; imposed or sentenced; torment; separation or
  absence of God or love; a state of mind. Describing a hellish place is not a doctrinal
  statement; interpreting it ("it was hell") is.
- **Encounters keep only content that belongs to the encounter:** Christ-specific content
  (wounds or the cross, forgiveness of sins, worship, reference to the Father, judgment) and
  revelation. Pluralist, exclusivist, and reincarnation claims live in the doctrine list.

### Distressing content and what the experiencer calls it

- **Each episode gets an overall tone:** pleasant, distressing, mixed (turned from one to the
  other), or neutral or unclear. "Mixed" needs a distressing phase that's described, a
  stretch of the experience; a moment's alarm (at seeing one's own body) inside a pleasant
  experience stays pleasant. Distress after returning to the body doesn't count.
- **Distressing content is described, never labeled "hell" by the coder,** using the three
  types of Greyson and Bush (1992), under neutral names, more than one allowed: frightening
  versions of the usual features (their "inverse" type: a tunnel or light experienced as
  terrifying); void or nothingness; torment or hostile beings (their "hellish" type). Hostile
  beings are also encounters; this covers distressing episodes with no beings at all.
- **The experiencer's own label for the experience or a place in it,** with the words kept:
  heaven or paradise, hell or hellish, purgatory, the void, other, or none; and when it was applied (during,
  afterward, or not stated). Torment content with no "hell" label is then countable: the
  cases a reader would call hellish where the experiencer declined the word.

### Every mention of Jesus

- **One list for the whole account, separate from encounters but linked to them,** so nested
  definitions can run from "any mention" down to "explicitly identified during the
  experience." Each entry records:
  - the words;
  - what it refers to: Jesus, ambiguous, or not Jesus (names only);
  - the kind: an encounter with Jesus (linked); talk about Jesus with another being (linked);
    prayer or invocation; the experiencer's own faith or belief; a doctrinal statement
    (linked); someone else's faith, words, or experience; an idiom or exclamation; the name of
    a church; the name of a person or place; or other;
  - when: before the experience, during, after, or not stated;
  - polarity: affirmative, negated, or a question;
  - evidence.

  One entry per kind, time, and place (the narrative or the questionnaire), with every passage
  as evidence, so a long encounter isn't dozens of rows; which items it appears in is still
  computed from the evidence. A mention made during an experience
  names its episode (a prayer said during it has no encounter to link to), and a linked
  encounter or doctrinal statement must be in the same episode. Every encounter with a Jesus
  claim has an affirmative mention linked to it, which keeps the nested definitions nested. Only the experiencer's text, never
  question wording: the named-figures item itself names Jesus, so a raw search of the pages
  would match every form D–F page.
- **A mention's timing follows what it links to** (November 2026, while building pass C). A
  mention linked to an encounter, or to a being's talk about Jesus, is timed during and names
  the encounter's episode, even when the being was identified later: the claim's own timing
  records that. A mention linked to a doctrinal statement takes the statement's timing: during,
  in its episode, for one conveyed, shown, or understood in the experience; before or after for
  the experiencer's own view; not stated when the statement's source isn't. A mention of an
  encounter with a Jesus claim is affirmative: a claim offered as a question ("Was it Jesus?")
  is a hedged claim, its certainty records the doubt, and otherwise the rule that every Jesus
  claim has an affirmative mention would fail. "Question" is for mentions such as asking a
  being whether Jesus sent it. A mention names its episode only when it is timed during. A
  mention inside a doctrinal statement is of that kind only, linked to it, and isn't recorded
  again as the person's own faith. All of this is checked, except the last, which is the
  prompt's.
- **Which words count.** Jesus, Christ, Isa, Yeshua, the Son (of God), the Lamb, and a
  capitalized "Savior" mean Jesus unless the text indicates otherwise. "Lord" and "Messiah"
  alone, and a lowercase "savior" (which can mean a human rescuer), are ambiguous unless the
  text ties them to Jesus ("the Lord Jesus"); "Messiah" in a Jewish account needn't mean Jesus.
  Where capitalization can't tell (the start of a sentence, all capitals), context decides,
  or the mention is ambiguous. Capitalization may be NDERF's or a translator's; the words are
  kept, so analysis can test the rule. Derived words (Christian, Christmas) don't count. In
  encounters, "the Lord" alone stays God with its words kept, and it also appears here as an
  ambiguous mention.
- **The text can also tie a title to someone else.** "The Lord" tied to a named non-Christian
  figure ("Lord Krishna") or to an impersonal Absolute ("Supreme Consciousness," "the
  Universe") refers to someone other than Jesus: it is recorded as not Jesus, under whatever
  kind fits (a person's or place's name is always not Jesus; the schema first allowed not
  Jesus only for names, and was corrected while drafting pass C's prompt, November 2026). Tied only to "God," it stays ambiguous,
  since a Christian's "God" can mean Christ. The experiencer's background never decides it.
- **New Age terms built on "Christ"** ("Christ consciousness," a "Christ self") are mentions
  of kind other, ambiguous: outside the Jesus-only rungs, counted in the ones with ambiguous
  titles. A being such a term names (a higher "Presence" that acts) is a self-double only if
  the text calls it the experiencer's self or higher self; otherwise it's "other," with the
  words, since recognizing the teaching behind the term takes outside knowledge.
- **Context, not the word, decides.** Jesús and Salvador are common given names, Isa is a
  common Muslim given name (and short for Isabel), Christ and "de Jesús" are surnames, and El
  Salvador is a country. Used for a person or a place, the word is recorded as the name of a
  person or place, referring to someone other than Jesus, and excluded from every rung of the
  ladder, like idioms and church names; and the person is coded as who they are: an uncle
  named Jesús is family, never Jesus. Recording names lets them be counted against the
  keyword hits, which can't tell a name from a reference. Yet "Jesús" in
  Spanish a translator left untranslated, or "Isa" in a Muslim's account, can mean Jesus
  himself. When context can't tell, the mention is ambiguous. No practice page has such a
  name, so the coding prompt needs an example.
- **Keyword hits, counted by rule** in the derived file, reproduce a naive search exactly.
  For each part and each pre-registered keyword: whole-word matches in the narrative (raw,
  including any editor's note inside it), in the experiencer's answers, and in NDERF's question
  wording. Two lists: narrow (Jesus, Christ, as King searched) and broad (adding Jesús, Cristo,
  Christos, Isa, Yeshua, Savior, Saviour, Messiah). Christos, like Jesús and Isa, is also a
  given name; the broad rung accepts such collisions and the coded rungs sort them out. Matching is whole words, case-insensitive, with
  accents kept distinct and possessives counted ("Christ" doesn't match "Christian"); the
  matcher is defined once, in the schema, and tested. Question wording matters: on every form
  D–F page the named-figures item says "for example: Jesus," so a search of the website's
  pages hits all of them. Like the rest of the derived file, this runs with the pipeline,
  not before the codebook is frozen.
- **Nested definitions, computed at analysis and pre-registered,** loosest to strictest: a
  website-style keyword search, question wording included (rule); a keyword search of the
  experiencer's own words (rule); every coded entry, names, idioms, and church names included;
  any affirmative mention of Jesus himself, with and without the ambiguous titles; a
  mention about the experience itself, in a qualifying episode; an encounter with a Jesus
  claim; the same, excluding resemblance only; the claim stated in the narrative; identified
  during the experience; announced or recognized during, and asserted. Miller's own frame,
  his first 141 cases, can probably be identified from NDERF's running numbers in the index
  metadata, and is read only after the codebook is frozen.

### Computed views (resolve/area3.ts)

Computed by pre-registered rules from the coded and derived records, never coded; defined in
code and tested, as the other areas' resolved views are.

- **Per encounter:** whether the being was never identified (no claim outside the
  unidentified group); where it was reported (narrative only, questionnaire only, or both, and
  which items), from the encounter's evidence and its claims'; and Mary's level: one (broad:
  an unidentified female being, part of the experience, who interacts with the experiencer;
  narrow: also with maternal language), two (a Mary
  claim), or three (a Mary claim with confessional content, from the list or a rosary or
  scapular among the visual details), with the strongest certainty among the Mary claims so
  resemblance-only can be dropped. Whether level-three content is Catholic-specific is a
  further step, using the pre-registered table.
- **Per account, the Jesus ladder:** which rungs it reaches. Keyword hits on the page and in
  the experiencer's own words (each for the narrow and broad lists); any coded entry; an
  affirmative mention of Jesus himself, and one about the experience in a qualifying episode
  (each with and without the ambiguous titles); then an encounter in a qualifying episode with
  a Jesus claim, narrowed step by step for the same claim (not resemblance only; stated in the
  narrative; identified during; announced or recognized, and asserted). The view checks that
  each rung implies the looser ones. The keyword rungs are mechanical and can disagree with
  the coded ones either way (a person's name; "the Lamb," which no keyword matches).

### For the coding prompt: mistakes an unguided model is likely to make

Each of these has a rule above; the coding prompt must state them explicitly, with examples,
and trial coding should check them.

- Treating "saint" as Roman Catholic: filing St. Francis or Augustine as Catholic, or a
  Protestant luminary (Bonhoeffer, Wilberforce) as a secular historical figure. Saints are
  grouped by when they lived; the table decides.
- Filing an archangel under a tradition (Michael as Catholic). Angels are their own category.
- Inferring the referent from the experiencer's religion (a Christian's "God" coded as Jesus).
  The referent comes only from the text.
- Timing identity as "during" because the story is told in sequence ("then Jesus said"). Only
  the act of identifying, told as part of the experience, makes it "during."
- Taking "felt it was" for a hedge. It is how the person knew (knowing), not uncertainty.
- Labeling distressing content "hell." The coder describes; only the experiencer's own label
  is recorded as one.
- Inferring a condition from strange content, a medication, or someone else calling the
  experience a hallucination.
- Counting question wording ("for example: Jesus, Muhammad, Buddha") as a mention of Jesus.
- Taking a person named Jesús, Isa, or Salvador (or a surname such as Christ) for Jesus, in a
  mention or an encounter; or, the other way, dismissing "Jesús" in untranslated Spanish, or
  "Isa" in a Muslim's account, as only a name.

### Choices made while writing the schema

These weren't settled in the clusters above; they were needed to write the schema. All ten
were reviewed and approved in November 2026, after trial coding.

- **Canonical names are never given to people known in ordinary life** (family, relatives
  never met, friends, clergy known personally, unrecognized humans), for privacy: their
  relationship identifies them. Nor are their personal names copied into any field: "my aunt,"
  never the aunt's name, in every pass (November 2026). Named figures and living religious leaders need one.
- **Vital status is required for people known in life and animals,** and optional for anyone
  else (a celebrity who had just died, say).
- **A relationship's link can be "not stated"** (a plain "a relative").
- **Menu answers that match no known option are "unrecognized,"** as with the religion menu.
- **Revelation is the action "reveals knowledge" with a kind** (theological, cosmic, or about
  the future), not a separate content marker, so it isn't coded twice.
- **Disposition needs at least one value ("not stated" included, since trial coding); the
  experiencer's response may be empty** (nothing stated), since many encounters, such as
  bystanders, have no stated response.
- **Consistency rules:** "credited only" stands alone and allows no communication; "spoken"
  needs "heard" among the ways perceived, and "mind to mind" needs "mind to mind"; "none,"
  "not stated," and an "unclear" place stand alone; one visual detail per feature ("other"
  excepted); a pleasant episode has no distressing content.
- **Names invoked are recorded exactly when the disposition includes hostile** and the
  encounter isn't physically present (narrowed after trial coding).
- **In a Peak in Darien case, when the death happened** is around the same time (hours or
  days from the experience), earlier, or not stated.
- **Condition statements name the episodes their timing is relative to.**

### Provenance: how the memory came to be told

- **Four questionnaire items are recorded by rule** in the derived file, per part: prior
  knowledge of NDEs ("Did you have any knowledge of near death experience (NDE) prior to your
  experience?"), whether it was shared ("Have you ever shared this experience with others?"),
  belief in its reality shortly after and now (definitely real, probably real, probably not
  real, definitely not real), and memory accuracy compared with other events of the time
  (more, as, or less accurately, with a fourth option for not knowing). Comments after the answers are read by the coder like any
  other text.
- **Exposure** is a coded statement linked to its episodes, limited to books, films, talks,
  accounts, and other media about NDEs, the afterlife, or spiritual beings (a religious
  upbringing is background; unrelated content, such as a survival tip from TV, isn't
  exposure): the medium (book, film or TV,
  article, talk or conference, another person's account, online, or other); the title if
  named, with the words kept, which gives area 4 a direct measure; the author, speaker, or
  presenter if named (public figures only: a friend who told their own experience is never
  named; a study group on an author's work names that author); when (before the
  experience, between the experience and this telling, or not stated); and whether the person
  says it changed how they understood or remembered the experience.
- **Devotion to a specific figure before the experience,** with the figure's category and
  canonical name (a statuette of a saint addressed daily beforehand), so prior devotion to a
  figure can be tested as a predictor of meeting it, more finely than affiliation.
- **Memory history,** each with a trigger where one applies (media, therapy or hypnosis,
  other people, spontaneous, or not stated): remembered all along; recovered later; or only
  later understood to have been an NDE. More than one can apply (part recovered and the whole
  recognized after the same TV program). Nothing stated: no entries. "Recovered later" needs
  explicit remembering ("then I remembered the rest"); understanding that grows over time
  isn't a memory event, and an ambiguous "the picture keeps filling in" isn't coded.
- **Prior tellings:** public (talks, podcasts, books, support groups such as IANDS, media,
  other, with the words kept), private only, or this is the first telling. Plus a flag when
  the person says their telling varies or their memory is uncertain. Coded only from words the
  person wrote: the shared-with-others item's Yes or No is recorded by rule and never becomes a
  telling on its own. When the person's words contradict that box, the words win at
  resolution, since the person may have misread the question (pass A pilot, November 2026).
  As resolved (November 22, 2026; `resolve/area1.ts`): any coded telling other than "this is the
  first" means the experience was shared before; a coded first telling alone means it wasn't;
  with no telling coded, the box of the part holding the first qualifying episode stands.
- **Reception:** others' reactions (dismissed as a hallucination, a dream, imagination, drugs
  or medication, demonic, or other; ridiculed; believed or supported; kept quiet for fear of a
  reaction; shock or disbelief; or other), each with who (a clinician, family, a friend,
  clergy, other, or not stated) and the listener's words as reported (required for "other").
  Doubt or disbelief with no reason given is dismissed, as other, and a mixed reaction is one
  entry for each part (pass A pilot, November 2026). Also disclaimers about the telling ("I
  know how this sounds"), with the words kept; and the experiencer's own natural
  explanations, with the words and a stance (considers, endorses, or rejects), plus an earlier
  stance when the text says it changed (accepted a hallucination explanation for years,
  rejects it now).
- **Whether prior knowledge shaped it, in the experiencer's view:** denies influence ("I'd
  read about NDEs, but it had no influence"), grants influence, or unsure, with the words.
  Likely common in answers to the prior-knowledge item, and distinct from a natural
  explanation.
- **Predispositions, explicit only:** meditation or contemplative practice; visionary or
  psychic experiences through life; or other; before the experience, after, both, or not
  stated, with the words. Lifelong experiences aren't discrete episodes, so the episode link
  can't hold them; a discrete earlier experience is still an episode.
- **A longing to return, after the experience (sensitive):** a longing to return; suicidal
  thoughts tied to returning; or an explicit denial of suicidal thoughts, with the words. Only
  after returning to the body: wanting to stay while still in the experience isn't one.
  Explicit only, never inferred, and published like the other sensitive flags. It's an
  aftereffect rather than part of the encounter question, kept because it's cheap and
  rarely recorded elsewhere.

### Abuse and assault (sensitive)

Decided by the author December 31, 2026, after an audit found that the codebook had no place for
sexual violence and that runs noted it unevenly. Three of the fifty practice pages report it, only
one of them as what caused the experience, and three more report only abuse of another or unstated
kind. (Until January 1, 2027, this said two and two, from a search for words that missed a page of
each.)

- **What is recorded:** abuse or assault another person did to the experiencer in life, one entry for
  each event or stretch of abuse: its type (sexual, physical, or unspecified); whether it was
  completed or attempted; its timing against every episode on the page (caused it, ongoing, before,
  after, or not stated); childhood or adulthood; and who did it (family, someone known, a stranger, or not
  stated), with the words and evidence.
- **Physical abuse and assault are recorded too,** not only sexual violence. Without them, an effect of
  sexual violence couldn't be told from an effect of being attacked.
- **Abuse of an unstated kind is recorded as that** ("an abusive home"). It could have been sexual or
  physical, so it belongs in neither group, and not among people who mention nothing either.
- **Verbal and emotional abuse, neglect, and bullying not described as physical or sexual aren't recorded**
  (decided by the author, January 1, 2027). The question is who people meet, and whether sexual violence
  differs from other violence. Milder and commoner experiences would dilute that small comparison group and
  make sexual violence look more distinctive than it is, while the few people left out change little
  among the thousands who mention no abuse. They also proved hard to code the same way twice. The cost: this
  study can't speak to them. Ring and Rosing (1990) found more childhood abuse of every kind they asked
  about, psychological abuse and neglect included, among people who had had NDEs; that concerns who has
  an NDE, not who is met in one.
- **Explicit only.** "Abusive" with no kind given is never taken as sexual.
- **The coder is told why it matters, not what we expect.** Pass A's prompt says that the study may
  compare accounts that mention abuse with accounts that don't, so that a case left out would count as
  an account without it. It doesn't say that beings are what would be compared, and passes B and C,
  which code beings, aren't told of the field at all: a coder who knew might see what it expected.
- **An independent check.** No questionnaire box covers this, so a fixed list of words is searched for in
  every coded page's own text, and a page that has one where the coder recorded nothing is read
  (`npm run check:omissions`; the list is `ABUSE_WORDS` in `pipeline/omissions.ts`). Before the freeze
  the search runs only on practice pages. There it finds four of the six pages above and no others. It can't
  find a case told in other words or another language, which is why it misses the other two; comparing
  the two coders' records can catch what only one of them left out.
- **Details drafted by Claude, for the author's review:** one event of two types gets two entries, which share
  one timing, since the attack as a whole is what the experience followed (Sol had split a rape from the
  strangling in the same attack);
  being held at knifepoint or gunpoint is physical, but a threat alone isn't recorded; rough play,
  children's included, isn't recorded unless the person calls it abuse or assault, even if the text
  doesn't say whether harm was meant; outside of play, unclear intent is recorded (decided by the
  author, January 1, 2027); a sexual act done to someone who is asleep, drugged, or unconscious is
  recorded, even if it was meant as a prank, since the rule on rough play could be read as leaving it
  out (decided by the author, January 1, 2027); abuse that began while the experience was already
  under way is dated "after," since the person had no such history when the experience began
  (decided by the author, January 1, 2027);
  childhood is
  under eighteen, and a stretch that ran on into adulthood is "both"; a spouse or partner is family; and
  war, accidents, medical treatment, past lives, and what a being did inside the experience are left
  out.
- **How it is analyzed** is in the exploratory tier, below. Whether this field is published along with
  the other coded data is the author's decision, not yet made.

## Area 4: influence from widely read accounts

Whether idiosyncratic details from widely read accounts turn up in later ones. Designed one
cluster at a time, like area 3 (November 2026). Its resolver and its trial coding are still to
come (see Open).

- **A follow-on study, with its table frozen with areas 1 to 3** (decided November 21, 2026,
  replacing "one project, one freeze, one coding run"). Area 4's details must be fixed before
  any coded results are seen, since areas 1 to 3's codes hold some of what it looks for (a
  group's count, named works, the words used for a being) and reading them would show whether
  details occur. So its table (the sources and their dates, the details and decoys, and the
  checklist wording) is frozen with the main codebook, before the full run of passes A to C.
  Everything else waits until areas 1 to 3 have been pre-registered, run, and analyzed: area
  4's own pre-registration, its pass's pilot and full run, its resolver, and its report. Pass D
  was always a pass of its own, so running it later costs no second run of the main passes, and
  the details computed from area 3's codes read the main run. Area 4 keeps its own schema
  module, its own output file (joined on account ID, so the main coded record doesn't grow),
  and its own pass (so the encounter coder never sees the list of details, which could prime
  it). Pass D's schema and prompt can still be refined after the freeze, but not the table's
  content.

- **Which sources qualify.** A source must be widely read (a bestseller-list run, a film, or
  major press coverage) and must be a single account with concrete content. Compilations and
  research books (Moody's *Life After Life*, Jeffrey Long's books) are recorded only as named
  exposures, never in the detail test. *Life After Life* is a composite of the generic features,
  which are excluded by definition, and Athappilly et al. (2006) already compared those
  features before and after 1975. A source must also have been first widely available while
  NDERF was active, after its first posting in 1999 (November 21, 2026), so that every source
  has accounts told before it, and no source needs a weaker comparison or its content checked
  against a book printed decades earlier.
- **Dates.** Each source has a date of first wide availability, confirmed in two independent
  sources, and dates for later boosts (a film, a bestseller-list peak). All of them are
  pre-registered. A source that first appeared on NDERF itself would be dated from that posting,
  with the book as a boost (Anita Moorjani's account was on NDERF in 2006, six years before
  *Dying to Be Me*, though her account was later dropped; see below). A source's own page, if it
  is in the corpus, is left out of its own test. A practice page that suggested a source is not:
  it stays in that source's counts, the table records it, and the write-up says the source was
  suggested by the practice set. (The one source a practice page suggested, the *Urantia Book*,
  has since been dropped as older than NDERF.)
- **What makes a detail idiosyncratic.** It must pass all five tests:
  - specific: a concrete thing or combination, not a category ("Jesus has a horse of many
    colors," not "animals in heaven"). Rejected from *Heaven Is for Real* as not specific
    enough: a dead relative recognized afterward from a photo of them young; a sibling lost in
    a miscarriage whom the experiencer didn't know about; Jesus's purple sash and white
    robe;
  - traceable to the source: not in scripture, standard liturgy or religious art, Moody,
    earlier sources on the list, or NDERF's question wording. The pearly gates (Revelation 21)
    fail for *90 Minutes in Heaven*; calling God "Papa" fails for *The Shack* ("Abba," Romans
    8:15), while its coined name "Elousia" passes;
  - confirmed: found in the source itself, or described specifically by two independent
    secondary sources, with the citations kept in the table;
  - recognizable from the text: a coder can say yes or no from the words on the page, without
    the experiencer naming the source;
  - expected to be rare: judged in advance, since measuring it in the corpus before the freeze
    would mean reading accounts. The accounts from before publication then measure it; a
    detail that turns out to be common shows no effect but weakens the test.
- **Scope:** any idiosyncratic detail, not only details about beings. Details about beings are
  reported separately, since they bear on the main question.
- **Sources kept and dropped** (November 2026). Dropped: *Dying to Be Me* (Moorjani) and *90
  Minutes in Heaven*, whose content is mostly ideas or scriptural images rather than concrete
  idiosyncratic details; mentions of them still count as other NDE media. Dropped as older
  than NDERF (November 21, 2026): *Embraced by the Light* (Eadie, 1992), first kept for some
  genuinely idiosyncratic images, two of which still lacked a second source; and the *Urantia
  Book* (1955), whose coined names were a word rule. *Saved by the Light* (Brinkley), also older,
  was dropped earlier because its best confirmed detail, a "cathedral of knowledge," isn't
  specific enough. An account that names any of them still records it, as other media.
- **The remaining sources are drafted and approved as a batch,** outside the repository, and
  written in only after approval.
- **Invented sources give the cleanest test.** When the content was made up, finding it later
  means it was borrowed or it's chance, never a shared real experience. Included:
  - *The Boy Who Came Back from Heaven* (2010), retracted by its subject in January 2015:
    believed when read, invented in fact. Not a withdrawal control, since copies kept
    circulating after 2015.
  - Three works of fiction: *The Shack* (2007; film 2017), *Harry Potter and the Deathly
    Hallows* (2007; film 2011), for its "King's Cross" chapter, and *The Five People You Meet
    in Heaven* (2003). In the code and tables the second is called *Deathly Hallows*, which is
    easier for a reader to place than the chapter's name. *Five People* has few accounts posted before it (about 200, before 2003).
    Its Blue Man also gives a second reading of blue skin, which the visual-feature map reads
    as Hindu imagery.

  Considered and left out: *What Dreams May Come* (film, 1998: released before NDERF's first
  posting, so nothing was told before it); *Coco* (built from Día de Muertos tradition, so
  borrowing and shared tradition can't be told apart); *The Good Place* (its core idea, deeds
  tallied for judgment, is traditional); *Soul* (too few accounts posted since 2020); and older
  classics such as *The Great Divorce* (nearly every experience comes after them, so there's
  no comparison group).
- **Believed versus invented** is pre-registered as a secondary, descriptive comparison: whether
  details from accounts that were believed when read (the Malarkey book included) turn up more
  often than details from fiction. Fiction's rates may be near zero.
- **Groups per source, by when the account was told and when the experience happened**
  (revised November 21, 2026). By posting date: told before the source's date (the baseline:
  nobody could have borrowed); told in the year after it, when a book reaches most of its
  first readers and borrowing would first show; and told later. Accounts told after the date
  also split by whether the experience came before it (only the telling could borrow) or after
  it (the experience itself, or the telling, could be shaped). The same year follows each boost
  (a film's release). The year after is a group of its own, never left out: an earlier rule
  dropped the first six months as belonging to neither side, which would have discarded the
  very period where borrowing would first appear. The posting date stands in for the telling:
  recent pages are posted within days of submission, and older pages' lag is unknown (NDERF's
  running numbers are on only 126 pages and don't follow submission order). The experience date
  is the page's first qualifying episode's.
- **Controls for general trends,** since questionnaire forms, who finds NDERF, and account length
  all changed over the same years:
  - wrong dates: each source's details are also tested at every other source's date, and should
    rise only at their own;
  - decoys: made-up details found in no source should stay flat;
  - questionnaire form: details found in the narrative are the main measure, with questionnaire
    answers secondary, compared within each form and adjusted for account length. Form D's
    named-figures item ("for example: Jesus, Muhammad, Buddha") arrived in 2011, a year after
    *Heaven Is for Real*; form C, posted from 2007 to 2011, crosses 2010 and gives a check
    within a single form.
- **The main test is pooled:** every source's details, lined up by time since that source's own
  date, compared with the wrong dates. Each source is also reported on its own, as description.
  Broad encounter rates (Jesus before and after 2010) are plotted against the source dates as
  description only: they aren't idiosyncratic, and form D arrived in those years too.
- **Which accounts:** exactly the main analysis's set (firsthand, qualifying episodes), with the
  same flags and sensitivity analyses, including the one that drops translated pages.
- **Three ways to find a detail; each detail gets exactly one, chosen in the table:**
  - computed from area 3's codes, when the first run's codes already record everything the
    detail needs (a group of exactly 150 angels is the count, on an encounter that has an
    angel claim; a named painting is in the image comparisons). This is blind by construction: the encounter coder fills
    those fields without knowing anyone looks for them;
  - a fixed word rule for coined words and phrases ("Elousia," "earthworm's-eye view"), counted like the
    Jesus keywords in the derived file, and only with the pipeline after the freeze. It also
    runs over the names area 3 copies for every being. Words are compared in lowercase, with
    apostrophes removed and hyphens separating words. A single rule word of eight letters or
    more may differ by up to two letters (an insertion, a deletion, a substitution, or two
    neighbors swapped), since misspellings and translations garble them; shorter words, and
    phrases of more than one word, must match exactly. Each rule lists the ordinary words within
    reach that never count, found once with a public English word list (dwyl/english-words), as
    was done for the *Urantia Book*'s coined names before that source was dropped; no remaining
    rule word is long enough to need it. The rule is defined once in code (`wordRuleHits`) and
    tested;
  - the model checklist, area 4's own pass, for the rest: details with no field and no unique
    word.
- **The checklist.** Each item describes its detail plainly and never names its source or says
  why it's there; items come in random order, mixed with decoys. Each hit records:
  - a full or partial match: every part of the combination, or only some. Only full matches
    count in the main test; partial ones are a sensitivity check;
  - whether it's the person's own experience or a mention of someone else's account. Only their
    own counts; mentions belong to the direct measure;
  - its episode: the pass runs after the main passes and receives their episode list, so hits
    can be checked against the qualifying rules. Passes A to C never see area 4's list;
  - evidence.
- **Decoys:** made-up details of the same kinds and specificity, each searched on the web first
  so that no known source has it, and pre-registered with the rest: five, against sixteen
  checklist details (planned at about one for every two; two were dropped, November 21, 2026). In the checklist only: that's where a coder's false positives arise, and an
  invented word would never turn up.
- **A hit counts when both coders find it,** for the same person and detail, each working from its own
  episodes, with "either coder" as a sensitivity check.
  Hits aren't reviewed by hand as part of the test.
- **Explicit mentions of media.** The main pass already codes exposures, comparisons to a named
  work, identities worked out from reading or media, and the person's own view of influence,
  and the prior-knowledge item is recorded by rule. Exposure's scope (NDEs, the afterlife,
  spiritual beings) leaves out fiction that isn't about those topics, so the area 4 pass adds:
  - its own list of every book, film, show, or other work the person names or compares their
    experience to, in any genre: the name (title or creator), the medium, whether they read or
    saw it or are comparing to it, the timing, and evidence. It is blind: it records all named
    media, not only the sources. Unnamed media count too when the person compares their
    experience to them ("just like the near-death books I'd read," "like the movies about
    heaven"), with the name left empty. Media used figuratively, for how something looked
    or felt, don't ("my life played like a movie"): that describes a life review's
    format, it's very common, and it isn't about influence;
  - on each checklist hit, whether the person ties it to a work nearby.

  Every account gets a flag, computed from that list rather than coded, for whether the person
  compares their experience to a book or film, on the source list or off it.
- **Names are matched to sources by rule,** against a pre-registered list of each source's
  titles, authors, subjects, and spelling variants, normalized like the named-figures lookup.
  The rule runs over the main pass's exposure titles, authors, and named works, and over area
  4's own list. Titles not on the list count as other media. The most-named titles over time
  are reported as exploratory only; none is added to the test after the freeze. A work tied to
  a source but public before it goes on the list as a related work, with its own date and no
  details: Akiane Kramarik's painting *Prince of Peace*, which the boy in *Heaven Is for Real*
  picked as the Jesus he saw, had been public for years before the book.
- **What the direct measure is used for:**
  - a validity check: an account naming a source before that source's date points to a dating
    or coding error and is flagged;
  - open versus unacknowledged borrowing: for each detail hit, whether the same account names
    that source anywhere (descriptive);
  - detail rates by stated exposure (names the source, names other NDE media, states none) and
    by the prior-knowledge answer (secondary; "states none" doesn't mean none, since exposure is
    coded only when explicit);
  - the cleanest single case, described: experienced before the source's date, told after it,
    the detail present, and the source named as read between the experience and the telling.
- **Naming the source doesn't remove a hit from the main test,** which asks whether details
  spread at all, acknowledged or not. Open and unacknowledged hits are reported side by side.
- **Output schema** (`area4-schema.ts`), in files of its own joined on account ID: the area 4
  pass's record (the checklist items in the random order shown, so a missing item fails
  validation; each hit's item, full or partial match, own experience or mention, episode, and
  any work it's tied to; and the list of named or compared-to media), checked against the main
  coded record from the same run; and the word-rule counts per part, in a derived file of their
  own. The prompt shows the coder neutral item codes, which the pipeline maps back to the
  table's ids, so no id hints at a source. The area 4 pass's JSON Schema is about 7 KB.

## What the first run codes, and what waits

Decided in November 2026, after a review of the whole plan. The schema is everything the
project wants to know; it is not all coded at once. The field list is in
[passes.ts](passes.ts), with tests.

- **The first run answers who was met, by whom, and under what circumstances, and codes
  whatever else needs every account.** It codes:
  - area 1: episodes, reporter, circumstance and its flags, child and age, dates, tone, the
    experiencer's own labels, whether the surroundings are reported as alive, every stated
    condition, abuse and assault, and psychiatric medication;
  - area 2: religion and heritage statements, and country and language claims;
  - encounters as a census: how each being was perceived, physical presence, count, every
    identity claim in full (with the relationship and any religious role), vital status and
    whether the experiencer knew, prior familiarity, apparent sex, comparisons to images and
    media, and links between episodes;
  - doctrinal statements, as a pass of their own that runs after the encounters. They need
    every account whenever they are coded, so waiting would save nothing, and the Jesus ladder
    reads them;
  - every mention of Jesus;
  - all of provenance: exposures, prior devotion, memory history, and the experiencer's own
    view of influence, which bear on area 4; and reception and telling (prior tellings, a
    telling that varies, reactions, disclaimers, natural explanations, predispositions, and a
    longing to return), which like doctrine needs every account whenever it is coded.

  Area 4's pass (D) also runs on every account, but as a follow-on study after areas 1 to 3 are
  analyzed, with its table frozen now (area 4, above).
- **Everything else waits for a later pass, and every later pass runs only on the accounts the
  first run flags.** Each coder's later passes run on the accounts its own first run flags, since they
  add detail to its own encounters (December 31, 2026; until then either model's flag would do). That
  is the test for waiting: detail that can be coded on a fraction of the accounts waits, and
  anything that needs every account is in the first run.

  | Later pass | Codes | Runs on accounts with |
  |---|---|---|
  | Mary in detail | confessional content, maternal language | a Mary claim, or an unidentified female being who is part of the experience |
  | What beings look like | representation, visual details, places | any encounter |
  | People in detail | time since death, apparent age and condition, how a death was learned, a death soon after, future children, how a living person's presence is explained, friend types, closeness, animal details | a person known in life, a relative never met, a child not yet born, or an animal |
  | What beings do | disposition, actions, communication, response, Christ-specific content, denials | any encounter |
  | Hostile beings and distress | hostile iconography, names invoked, distressing content | a hostile-being claim, or an episode whose tone is distressing or mixed |

- **Why.** Every pass in the first run needs a prompt, a pilot, and a check on the practice pages
  before the freeze, so each field kept out of it is less to get right before anything can
  run. On the five full trial records, the fields that wait came to about 30% of
  the output, and they carry most of the encounter's cross-field rules. Token cost is the
  smaller saving.
- **The designs are frozen now; the prompts come later.** The later passes' fields, lists, and
  tables (the Marian table, the visual-feature map) are frozen with the codebook, so nothing
  the first run shows can shape them. Each pass's prompt is written and piloted on the
  practice set when that pass is run.
- **A later pass adds to the first run's encounters and never adds or removes one.** It is
  given the first run's episodes and encounters, as area 4's pass is given the episode list. A
  being it thinks the first run missed is logged, not added, so the census stays the first
  run's.
- **A pass also codes what its computed views read.** Mary's levels read whether she interacts
  (actions, communication) and whether a rosary or scapular is seen (visual details), so the
  Marian pass codes those for its own encounters. The rule for names invoked reads disposition,
  so the hostile pass codes it. The pass that owns such a field, when it runs, leaves those
  entries as coded.
- **Mary's level two comes from the first run** (a Mary claim). Levels one and three need the
  Marian pass.
- **Models.** A later pass may have to use models released after the first run. Every pass
  records its own, and the write-up says which coded what.
- **Area 4's blue-skin detail moved to the checklist.** It was computed from the blue-skin
  visual feature, which now waits, and area 4 reads only the first run's codes and its own pass. Its
  checklist wording, approved before it was written into the table, leaves out deities and
  other religious figures and a color explained by the manner of death, as the computed rule
  did. The detail about a group of 150 angels stays computed: it reads the count.

## How the coding runs

Decided in November 2026, after a prototype and a probe on the practice pages
([pipeline/](../pipeline/README.md)).

- **On the project author's own subscriptions,** Claude models through Claude Code and, since December
  31, 2026, an OpenAI model through Codex (the last item in this section), not through the
  paid API. What follows was decided for Claude Code. One fresh Claude Code process codes one account for one pass, so nothing carries
  over between accounts. The coding prompt replaces Claude Code's own; tools, settings, and
  customizations are off, and nothing is saved by Claude Code. The model is pinned, and a call
  any other model served is rejected. The answer is constrained to the pass's JSON Schema and
  validated again with zod. The Claude Code version is recorded for each account rather than
  controlled (decided November 20, 2026): a cloud session gets whatever version its image has,
  so a run of several weeks can't hold one. What decides the coding (prompt, schema, model,
  effort) is fixed for a run, and the write-up says which versions coded what, as it does for
  models. A usage limit pauses a run, to be resumed when the plan resets; it never moves it to the paid
  API (January 1, 2027). Each tool's login is checked before a run starts, and nothing is sent unless
  it is a subscription. Using the API would take a decision by the author, recorded as an amendment.
- **The first run is three passes, A to C, and area 4's pass D follows later** (area 4,
  above), each one fresh call per account, in this order:

  | Pass | Codes | Given |
  |---|---|---|
  | A | parts and episodes; eligibility (reporter, circumstance, child and age, dates, tone, the experiencer's own labels, surroundings reported as alive, psychiatric medication); text that isn't the experiencer's; country and language in the text; religion and heritage statements; stated conditions; abuse and assault; all of provenance; a longing to return | the account |
  | B | the encounters, as a census | the account and A's episodes |
  | C | doctrinal statements and every mention of Jesus | the account, A's episodes, and B's encounters |
  | D | area 4's checklist and list of media, after areas 1 to 3 are analyzed | the account and A's episodes |

  Mentions of Jesus are coded with doctrine, not with the encounters, because a mention can
  point to a doctrinal statement as well as to an encounter. Pass A is the largest; it would be
  split in two, with provenance as its own pass, only if its pilot shows the need, since every
  pass reads the whole account again.
- **Passes B to D run on every page and every episode** (November 2026), including dreams,
  induced experiences, and pages whose only experiences are excluded (premonitions, someone
  else's death, contact from the dead). Induced experiences are the comparison group;
  which experiences qualify is a pre-registered rule applied at analysis to pass A's codes, so
  the coding doesn't decide it; and the pages that could be skipped are few (going by NDERF's
  own labels, under 2%), so a second rule for which pages get the later passes isn't
  worth it.
- **Pass B is given the same coder's episodes** from its own pass A. Through December 2026 the plan
  gave the second model the main coder's episodes, so that encounters could be compared one by one.
  Now that both coders code everything on their own (December 31, 2026), each uses its own, and the two
  are compared person by person instead.
  Pass B can't add an episode: a being in an experience pass A left out is noted, with its
  evidence, and the page goes on a list to rerun pass A. The first-run encounter leaves out the
  fields that wait (passes.ts) and the cross-field rules that read them; the rules it keeps
  (credited only stands alone, one claim per referent per timing, vital status for people known
  in life and animals, the identity claim's own rules) are shared code with the full schema.
- **Pass C is given the same coder's episodes and encounters** (November 2026; its own since December
  31, 2026): each episode's ID and label, and each encounter's ID, label, and
  the categories of its identity claims, so the coder can link a title such as "the Lord" to the
  right being and knows which encounters carry a Jesus claim, each of which needs a linked
  mention. It runs on every page, since most doctrine is the experiencer's own view and many
  mentions involve no being. Neither doctrinal statements nor mentions read a field that waits,
  so pass C uses the full schema's. Like pass B, it can't add to an earlier pass: a statement or
  mention that would need a being pass B didn't record (one that conveys a doctrine) or an
  experience pass A didn't list is left out, the being or experience is noted with its evidence,
  and the page goes on the list to rerun pass B or pass A, with every later pass rerun after it.
  Before an answer is accepted, the pipeline checks that statements and mentions link only to
  listed episodes and encounters, in their own episode, and that every encounter with a Jesus
  claim has its mention, so the retry can fix them. A mention that calls a listed being Jesus
  when pass B gave it no Jesus claim is kept as coded, linked to that being; the passes then
  disagree on the main outcome, so the first-run record flags the page and lists it for a pass
  B rerun.
- **The first-run record** (November 2026). The full schema's single top-level record was
  written as one model answer holding everything; under separate passes no such answer exists, so
  it is replaced, for coding, by a first-run record: passes A to C joined (pass D's area 4
  record is kept apart, joined on account ID), laid out like the full schema, with a header giving each pass's run, model, effort, prompt
  version, Claude Code version, and any copies cut to the cap. Each pass's own rules are checked
  again, and so are the links between passes: every encounter is in one of pass A's episodes;
  statements and mentions link only to real episodes and encounters, in the same episode; and
  every encounter with a Jesus claim has an affirmative mention of kind encounter linked to it.
  The later passes attach to it by episode or encounter ID; the rest of the full schema stays
  the specification that is frozen and pre-registered, and supplies the building blocks.
  - Each coder has its own, built from its own three passes (December 31, 2026). The two are never
    merged.
  - It is private, since it holds the episode and encounter labels; publishing coded data is a
    later export that drops them.
  - A page that lacks a pass, or fails the checks, isn't joined and goes on a rerun list. A page
    where a later pass found something an earlier pass left out (an experience, a being, or a
    being called Jesus with no Jesus claim from pass B) is joined, flagged, and listed for a rerun
    of the earlier pass, and every pass after it reruns too. Whether a later pass's record fits the
    earlier one's is judged page by page (January 1, 2027): a page whose earlier pass was rerun is
    listed until its later passes are rerun too, and the pages the rerun didn't touch stay joined. Runs
    by two different coders are refused, even when their run IDs agree, before any page is sent and again
    at the join.
- **A rerun can cover only some pages** (November 22, 2026, after a pass A prompt change in the
  final practice runs touched four pages). It is a run of its own; a later pass and the join take
  it and the run it patches as a list, each page from the newest run that attempted it, and each
  joined page's header names the run and prompt version that coded it. So pages of one record
  file can come from different prompt versions, and the header says which.
- **Labels carry episodes and encounters from pass to pass.** Pass A gives each episode, and pass
  B each encounter, a short label in the coder's own words ("the car accident at nine"), so a
  later pass knows which is which. Labels describe the account, so they stay in the private
  raw output and are never published with the coded data.
- **Each pass's prompt is plain text in the repository:** a shared file of conventions
  (`prompts/common.md`) and one file per pass, sent unchanged as the system prompt and
  fingerprinted in every run's log. The prompt is the same for every account, so it is cached;
  what changes per account (area 4's shuffled checklist) goes in with the account. The schema
  already gives the coder every field and allowed value, so a prompt explains only what the
  schema can't: what counts, what doesn't, and values whose meaning isn't plain from their
  names, with invented examples. A test checks that every field and value a prompt names
  exists in the schema, so a prompt can't go stale silently. Prompts are drafted by Claude, reviewed
  by the author, piloted on the practice pages against Claude's own practice coding, and frozen with the
  codebook. A skill (Claude Code's packaged instructions) was considered and set aside: it is
  loaded through Claude Code's own machinery, so the exact text the coder received couldn't be
  stated, and it would mean turning customizations back on.
- **Sensitive content is coded in full** (December 31, 2026). The author's concern was that a coder
  might decide for itself that privacy outranks accuracy on some account, and say nothing. Until then
  no prompt told it otherwise, and pass B's rule on personal names gave "so that nobody can be
  identified" as its reason. Now:
  - the shared prompt says that the answer goes to a private repository, that publishing any of it is
    a separate decision the author makes later, and that privacy, sensitivity, and who might be upset
    are never the coder's reasons to leave something out or word it vaguely;
  - the rule on personal names stays, with its real use stated: the study asks who someone was to the
    person, not what they were called. It covers names and nothing else;
  - each pass must give a list, `withheld`, of anything it left out or softened for a reason other
    than a rule: what, where, and why. It is joined with the record, private like the labels. A run
    from before the field existed has null there, not an empty list;
  - the coder's suicide and overdose codes are compared with the questionnaire's own boxes, which it
    doesn't decide (`npm run check:omissions`), and both models are tried on invented accounts with
    painful content after any prompt change (`npm run check:coder`).
- **A refusal is recorded as a refusal** (December 31, 2026). Claude Code by default answers a declined
  request with another model, which the pipeline would have logged as the wrong model's answer. That
  switch is off. A declined call is counted in the log and in the joined record even when the retry is
  accepted, and a page no call would code is listed by the join as declined, with its reason.
- **Pages that never get coded** (December 31, 2026; drafted by Claude, for the author's review). A page
  with no record from some pass is rerun once. If it still has none, it can't count in any rate, so
  the write-up reports how many such pages there are, by reason, and how many of them have the
  questionnaire's suicide or overdose box ticked. No page is dropped without being counted there. Beside
  each coder's own results, the tests are repeated on the pages both coders coded, each still applying
  its own eligibility codes, so that a difference in which pages were coded can be told from a difference
  in how they were read (suggested in review, January 1, 2027).
- **The OpenAI coder gets what Claude gets, and nothing else** (December 31, 2026). Codex adds a good deal
  to a prompt by default: its own instructions, skills, permission rules, the machine's folder and time
  zone, and tools. `pipeline/codex.ts` takes all of it out. This was checked by pointing Codex 0.180.0
  at a stand-in server with the real prompts and reading what it sent: our prompt without its final line
  break, the account text exactly, no tools, and the same answer shape (with one JSON Schema keyword
  written another way). Codex says when OpenAI sends a call to another model; such a call is rejected and
  counted as declined, like a refusal. API keys are kept out of its reach, so the plan pays.
- **Copied text over the cap is cut on the retry** (pass A pilot, November 2026). A first
  answer with a copy over six words is retried with the problem listed, as before. If the
  retry's only remaining problem is copies over the cap, the pipeline keeps each one's first six
  words, keeps the record, and lists the fields it cut with the account's log line, so analysis
  can check or drop them; evidence offsets still point to the exact words. Before this, one
  practice page in fifty was lost to the cap.
- **Evidence is located from quotes.** The coder gives, for each piece of evidence, the place
  (narrative or questionnaire item) and a short exact quote; the pipeline finds the quote,
  stores character offsets, and drops it (Conventions, above). Text that isn't the
  experiencer's is given by its opening and closing words.

## Pre-registration, the holdout, and the two models' disagreements

Decided November 22, 2026, before the hypotheses.

- **Where:** OSF Registries, with its template for analyses of existing data, whose section on
  what the authors already know of the data holds the disclosures (the practice set, the
  overlap check's matches, and anything else logged as seen before the freeze). The
  registration is the frozen, dated plan. The write-up, in the project author's voice, is
  published separately on this repository's GitHub Pages: free to differ in form and to add
  exploratory work, it links to the registration and says plainly where the analysis departed
  from the plan, and why. It quotes no account.
- **The holdout is the coding's accuracy check on pages nobody tuned the prompts on,** run
  before the full run as a go/no-go check. After the freeze, both coders code the holdout, and
  the project's author hand-codes its main outcomes without seeing any model's codes for those
  pages: which episodes qualify, prior religion, who was met with any Jesus claims, and the Jesus
  mentions. Each coder's agreement with the author is reported as its accuracy. One rule holds for
  both coders (decided by the author, January 1, 2027): if either falls short of a bar stated in the
  registration on a main outcome, the prompt they share is fixed once, for both, the
  change is recorded as a dated amendment before any analysis is run, and a fresh practice round
  checks the fix. The holdout pages are then coded and analyzed with every other page. The bar,
  and how many of the two hundred pages are hand-coded, are set with the analysis plan.
- **How the author codes by hand** (January 1, 2027; drafted by Claude, for the author's review).
  `npm run hand-code` shows one page at a time, with the same passages the models are given and the main
  outcomes' questions beside it, and saves the answers privately.
  - It never reads or shows a model's answers. It numbers pages instead of naming them, because an account's
    ID holds NDERF's own classification.
  - The author answers what happened, and the rule that judges the models' codes decides what qualifies.
  - A button finds words that can mean Jesus. It is a plain word search, offered because a single
    mention is easy to miss on a long page. It decides nothing, and the write-up says it was used.
  - The holdout opens only after the freeze and once the registration's link is given; the reserve, only
    after the holdout has been compared. A page's answers lock when it is compared, and the holdout is
    compared only when all of it is finished.
  - The author can code the first twenty pages a second time, kept apart from the first, to measure their
    own consistency. A second person's codes can be kept the same way.
- **What the holdout comparison counts** (January 1, 2027; drafted by Claude, for the author's review).
  The unit is the page, as `npm run score:hand-codes` calculates it:
  - *Jesus claims:* whether anyone met in any of the page's experiences is claimed to be Jesus, with any
    certainty. Counting every experience, qualifying or not, gives the check more pages to judge by; the
    figure for qualifying experiences alone is shown beside it.
  - *A claim the author accepts* is one on a page where the author's own codes, made blind, also have a
    Jesus claim. Nobody looks at a model's claim afterward and decides to allow it.
  - *Which experiences qualify:* the same number of qualifying experiences. Experiences aren't matched
    one to one, so two coders could agree on the number and mean different ones. Their labels are printed
    wherever the numbers differ.
  - *Prior religion:* the same set of religion families (Catholic, Protestant, Hindu, and so on).
  - Mentions of Jesus, and everyone else met, are reported without a bar.
- **A reserve for a failed holdout check** (December 6, 2026). The 100 pages just above the
  holdout in ranking.json are set aside now, unread. They are used only if the holdout
  check fails: after the prompt is fixed and a practice round checks the fix, the author
  hand-codes the reserve's main outcomes without seeing any model's codes, and both coders code it on
  the fixed prompt and are held to the same bar. Both full runs then go ahead whatever the reserve
  shows. Each coder's accuracy is the reserve's, reported beside its results, and a coder that still
  falls short is said to. If the reserve isn't needed, its pages are
  coded and analyzed with every other page. Since the holdout will hold only a few dozen
  pages with a Jesus claim, every agreement figure is reported with its 95% Wilson
  interval; the bar applies to the figure itself.
- **Two coders, each coding every account** (decided by the author, December 31, 2026). One is a Claude
  model run through Claude Code, the larger of the two piloted in November. The other is OpenAI's GPT
  Sol, run through Codex. Both work at high effort, with the same prompts, schema, and checks. The exact
  models are named in the registration, after both have done the practice pages. This replaces the plan
  of December 6, 2026, in which a smaller Claude model coded a random tenth.
  - **Why:** two models from one company may share blind spots, so their agreement says less. And a tenth
    is too few for rare outcomes: if one person in a hundred reports Mary, a tenth of the accounts holds
    about four of them.
  - **Neither coder is primary.** Every registered test is run on each coder's data and both results
    are reported, side by side. The two datasets are never merged or averaged, and where the results
    differ the write-up says so.
  - **Each works alone,** from its own episodes through its own joined record, on its own schedule.
    Neither is shown the other's work.
  - **What it can't show:** Claude drafted the codebook and the prompts, so the two coders are
    independent in reading the accounts, not in what they were told to look for. The author's coding
    of the holdout stays the only check by a person, and both coders are graded on it.
- **Results wait for both** (decided by the author, December 31, 2026). Until both coders have finished
  every account, nobody looks at outcomes, in either dataset. Only what keeps a run going is read: the
  logs, refusals, and rerun lists. The holdout comparison is the exception, since it decides whether
  the runs start.
- **The order of coding** (December 31, 2026; drafted by Claude, for the author's review). After the
  holdout, each coder takes the accounts in the order of `samples/ranking.json`, which is random. If a
  plan's limits or a retired model ever ends a run early, the pages it reached are a random sample. The
  pages it coded may not be: whether a page gets coded could depend on its length, its content, or a
  refusal. So the write-up reports both, the pages reached and the pages coded, and why the rest have no
  record (suggested in review, January 1, 2027).
- **If a model changes.** If a newer model is released before the holdout check, the author may
  switch to it, recorded as a dated amendment before the check, and the check then runs on the
  new model; any prompt change that the switch needs goes through a practice round first. After
  the holdout check, the models don't change, since the check measures these models with these
  prompts. If a model is retired before its run finishes, its replacement codes the holdout with
  the same prompts and is checked against the author's hand codes there, and the switch is
  reported as a departure from the registration. OpenAI took older models off ChatGPT plans in
  both October and December 2026, so this may well happen to the Sol run. Each run's private manifest records the exact
  model and usage.
- **The two coders' disagreements are measured, not settled.** Agreement is reported for every
  account, field by field, comparing what each says of the person: which experiences qualify, prior
  religion, who was met. Nothing is adjudicated or recoded from it, nor from the holdout comparison.
  Settling disagreements by hand would happen after coded results exist, and would miss errors both
  coders share. Pages where only one coder recorded a suicide attempt, an overdose, abuse, or a
  condition are listed (`npm run check:omissions -- <data> --records <one> --against <other>`): they
  show where a coder may have left something out, and change no code. In area 4 a hit counts only when
  both coders find it.
- **Three tiers of questions** (November 29, 2026). Primary questions are few and fixed exactly
  in the registration, at the freeze. Secondary questions are stated predictions, reported whatever the
  result. Exploratory questions are described with no prediction. Each is labelled in the
  registration.
- **The framing.** The study asks whether apologetic arguments built on NDE content, such as
  Miller's, hold up against base rates in what submitters wrote. It doesn't take up the opposite
  claim, that findings fitting conditioning show there is no afterlife (revised December 6, 2026,
  to the author's own caveat). The competing explanations are named before any
  result is seen (cultural conditioning; Catholic or Orthodox-style realism; Protestant-style
  realism; divine accommodation; God starting people on a search; non-Christians reluctant to
  report), with what each predicts, and with what the data can't separate: accommodation
  predicts the same frequencies as conditioning, and reluctance to report can be named but not
  measured.
- **Both versions of conditioning are registered, each with its own prediction for Mary.**
  Priming (people meet whom they were primed to meet) predicts more Marian figures, named or not,
  among Catholics and Orthodox than among Protestants and the unaffiliated. Reading a shared core
  through one's own framework predicts unidentified radiant women who interact with the
  experiencer at similar rates in every group, with Catholics and Orthodox naming them Mary more
  often. Telling the two apart needs Mary's first level, so the Marian pass is piloted and run on
  its flagged accounts before the analysis.
- **The primary questions:** the rate of Jesus encounters across the dataset against Miller's 18%;
  Jesus claims among people who weren't Christian before the experience, the
  unaffiliated included, against other religions' figures among Christians, within a table crossing prior affiliation with the largest religion
  of the person's country, the unaffiliated set aside (the non-Christian person in a
  non-Christian country cell declared descriptive and underpowered in advance, with
  "insufficient data" a possible result); and Mary (question 3, below). Both are tested in both
  directions, with the author's expectations stated in the prose (below). In the
  cross-tradition comparison (December 6, 2026), "another religion's figure" is a named figure
  the pre-registered table gives no Christian home, so Old Testament figures such as Moses never
  count. Latter-day Saints, Jehovah's Witnesses, other non-Trinitarian groups, and New Age stay
  non-Christian everywhere, but in the comparison of Jesus claims they are reported as a group of
  their own rather than among the non-Christians: they follow Jesus, or speak of
  Christ, so counting them would treat Jesus appearing to his own followers as an appearance
  outside his tradition.
- **What each primary question tests, and how its result is read** (December 6, 2026). Each
  primary question has one confirmatory measure; every other version (other rungs of the
  Jesus ladder; hedged and resemblance-only Mary claims) is reported beside it as a
  robustness check. The three questions test separate claims, so no correction is made
  across them. Ratios are odds ratios from the registered logistic regressions.
  - Question 1 (Miller's 18%): the share of people with a qualifying experience who
    report an encounter with a Jesus claim of any certainty. How it is read is set out under
    "Miller's figures, matched," below.
  - Question 2 (figures crossing traditions): among people whose country's largest religion
    is Christianity (country from the person, NDERF's tags, or the search app's quick
    facts), the share of non-Christians with a Jesus claim, against the share of Christians
    with a claim naming a figure the named-figures table gives no Christian home.
    Non-Christians are people who weren't Christian before the experience: other religions and
    the unaffiliated together, since many unaffiliated people were raised Christian and "no
    Christian background" would be the wrong phrase for them. Other religions alone and the
    unaffiliated alone are each reported beside it as robustness checks (decided December 7,
    2026, after the power estimate showed that other religions alone would leave the comparison
    little power). Latter-day Saints, Jehovah's Witnesses, other non-Trinitarian groups, and New
    Age are reported separately and are in neither share. Miller's premise, that Jesus crosses traditions more
    readily than other traditions' figures do, is supported if the odds ratio's 95%
    interval lies above 1, and counts against it if the interval lies below 1; an interval
    that includes 1 shows no difference either way. In countries where Christianity is the
    largest religion, non-Christians see images of Jesus everywhere and Christians rarely see
    other traditions' figures, so conditioning predicts the same imbalance: a result above 1
    supports Miller's premise but doesn't separate realism from conditioning. Only
    non-Christians in countries where Christianity isn't the largest religion could, and that
    group is reported descriptively.
  - Question 3 (Mary): the share of people with an explicit, asserted Mary claim, Catholics
    against Protestants, with the Orthodox, the unaffiliated, and Christians who name no
    church reported beside them. As a robustness check rather than a test, the same shares
    and the same Catholic-against-Protestant odds ratio are also reported counting hedged
    identifications and resemblances, beside the asserted-only result; conclusions rest on
    the asserted-only measure. The Orthodox are left out of the test whatever their
    number: NDERF's religion menu has no Orthodox option (they would answer "Other
    Christian"), so they can be identified only when they name their church in a comment or
    in the account, their number can't be known before coding, and it is expected to be
    small. Since their devotion to Mary is as strong as Catholics', each Orthodox Mary claim
    is listed individually. Mary is relatively rare if the share among everyone with a
    qualifying experience has a 95% interval whose upper end is below 1%.
    Catholics report her markedly more often if the odds ratio's 95% interval
    (Catholics against Protestants) lies entirely above 2, and not markedly more often if it
    lies entirely below 2; otherwise the result is inconclusive. The framework version of
    conditioning predicts that unidentified women who interact with the experiencer (Mary's
    first level, broad definition) appear at similar rates among Catholics and Protestants.
    Similar means the 90% interval of that odds ratio lies within 0.5 to 2 (an
    equivalence test at the 5% level). The priming prediction assumes Catholics are
    primed to expect Mary at death; the secondary comparison of Catholics who state a prior
    devotion to her with other Catholics is the only check of that assumption.
- **The author's stated expectations** (November 30, 2026), registered so that no reading of
  the results can be called an afterthought. Jesus encounters probably track prior religion. If
  they don't, that would be very significant, since neither version of conditioning explains it
  easily. If they do, that isn't necessarily a problem for realism: Jesus might make himself
  known more readily to people who already follow him, or be recognized more readily by them.
  This reading joins the named explanations. The registration also says plainly that tracking
  can't decide among conditioning, accommodation, and this reading, since all three predict it,
  and that "recognized more readily" predicts the same pattern as the framework version of
  conditioning (beings left unidentified by non-Christians, the same kind named Jesus by
  Christians), so the data can't separate those two either. Mary encounters are expected to be
  relatively rare; if conditioning were the whole story, Catholics should report her
  markedly more often, so her relative absence would point away from it.
- **The secondary questions** (November 30, 2026), each reported whatever the result:
  - Creedal doctrine: fewer than 1% of people with a qualifying experience report the
    experience itself conveying, showing, or teaching any of six creedal doctrines (the virgin
    birth, the resurrection of Jesus, a general resurrection, a final judgment, the Trinity, the
    divinity of Jesus), checked separately for affirming and for denying or reinterpreting, and
    holding if the upper end of the 95% interval is below 1%. Each doctrine is also
    reported alone, and people's own views before or after are reported with no threshold: the
    practice set showed them on several pages of fifty, all as views held afterward, and none
    from an experience.
  - The dead against the living (revised December 6, 2026), counted by experiencer, as Kelly
    (2001, Death Studies 25, 229 to 249) counts cases. Among people with a qualifying
    experience: those who met at least one dead person they knew in life, against those who met
    at least one living person they knew in life, met as part of the experience (physically
    present and unclear presence left out). Someone who met both counts on each side, and how
    many met both is reported. The share is the first count over the sum of the two. Only
    people known personally (prior familiarity "knew personally") with vital status dead or
    alive count; ancestors never met, children who died before birth or weren't yet born, and
    people whose vital status isn't stated are left out of both counts and reported separately.
    Expected: three-quarters. Kelly's counts put it at about 74% to 87% (74 of 553 cases
    with deceased people; 11 of the 274 in her study sample with living people, a sample built
    from all 74 plus 200 others, so the living count can't be scaled exactly). The prediction
    holds if the 95% interval's lower end is above two-thirds. Between one-half and
    two-thirds, the dead predominate but less than expected. Below one-half, with living people
    as common as the dead, weighs toward hallucination and against realist readings. The
    author's earlier recollection of over 90% from hospital interviews (probably Osis and
    Haraldsson's surveys of doctors and nurses) isn't used: secondary summaries of that work
    give lower figures, and it measures deathbed visions as clinicians reported them. Two
    explanations besides realism are named: people leaving out living people they met, knowing
    such encounters would be taken for hallucination; and the questionnaire, whose items ask
    about deceased beings. The dead-versus-living share is also computed from the narrative
    alone: an encounter counts only if the person describes it in their free-text account, not
    only in their answers to the questionnaire. The two shares are reported side by side, as the
    Jesus results are, because several questionnaire forms ask directly about the dead ("Did you
    see deceased or religious spirits?" and the item on deceased or living beings), which may
    raise the share of the dead.
  - Animals: dead against living animals the person knew; every case where the person didn't
    know the animal had died, listed and read; and the ratio of dead pets to dead people, set
    beside a UK figure as context only: in Hyland (2026), *PLoS One* 21(1): e0339213, a quota
    sample of 975 UK adults from online panels (March 2024), 32.6% had lost a pet and 81.9%
    a person, about two-fifths as many. It counts people bereaved, not deaths, and a UK
    panel is a loose benchmark for a mostly American corpus.
  - How and when Jesus is identified, by prior affiliation, expecting non-Christians to skew
    toward identifying him afterward; people whose religion changed after the experience are
    flagged.
  - Mary among Catholics who state a prior devotion to her, against other Catholics, a measure
    flagged as weak since it's coded only when stated. No country-level Marian group: devotion
    varies more within countries than between them, so the person's own affiliation carries it
    (December 6, 2026).
  - Non-religious historical figures in fewer than 1% of accounts, mostly hedged or as
    resemblances; extraterrestrials, folkloric beings, and mechanical beings as negative
    controls, no different across affiliations, with folkloric and mechanical beings each in
    under 1% of people with a qualifying experience (the upper end of the 95%
    interval). How often extraterrestrials appear isn't predicted: NDERF sends UFO reports to
    its sister site OBERF, so their frequency here partly reflects that routing.
  - Miller's two further claims (above).
- **Decided before writing the registration** (December 6, 2026):
  - Country, for the cross table only: a country's figure comes from the person, NDERF's tags,
    or the search app's quick facts. Pages whose country is presumed US or guessed by NDERF's AI
    are left out of this table, counted, and added back in a sensitivity analysis: presuming US
    is weakest for exactly the non-Christians the table is about, and an AI guess made from the
    account could carry its religion into the country. Every other use of country keeps every
    page. Countries are sorted by their largest religion, the unaffiliated set aside: Christian
    or not. On Pew's figures this puts every Western country, the most secular included, on the
    Christian side and India, China, and Iran on the other, and no country changes side between
    2010 and 2020; the 2010 figures are used. It differs from a cut at a fifth of the population
    Christian only for a few countries NDERF rarely tags (Hong Kong, Christian; Nigeria and
    Lebanon, not).
  - Regions: Pew's six, or the UN's standard regions if the frozen Pew file doesn't list
    membership, for description only. It doesn't (Appendix B gives only regional totals), so
    the table carries the UN's M49 regions and sub-regions (December 7, 2026).
  - The country table is built from Pew Research Center, How the Global Religious Landscape
    Changed From 2010 to 2020 (June 2025), Appendix B, a public file anyone can check. Built
    December 7, 2026, before the freeze: `tables/countries.json`, by
    `tools/build-country-table.ts`, readable in [tables/COUNTRIES.md](tables/COUNTRIES.md). Its
    tests confirm that no country changes side between 2010 and 2020, and that every country
    NDERF's tags and quick facts can name is in it. A place the appendix doesn't list, which a
    person might name, takes its side from Pew's December 2012 report, The Global Religious
    Landscape (its 2010 figures), where that report lists it; otherwise from the latest census;
    otherwise from the country it belongs to (decided December 7, 2026, before any coding). The
    CIA World Factbook, the fallback first planned, had been retired by then. That settles
    forty-one places: thirty-two from Pew's 2012 report (Bonaire and Sint Maarten through the
    Netherlands Antilles, which they belonged to until October 2010), three from Australia's 2021
    census (Christmas Island and the Cocos Islands, mostly Muslim, the only two on the
    non-Christian side; Norfolk Island), and six from the country they belong to or, for the
    Holy See, as the Catholic Church's seat. Seven places with no permanent population have no
    side.
  - The fifty practice pages are left out of the primary and secondary tests, since they shaped
    the prompts and some expectations, and kept in descriptive totals. Area 4 keeps its own rule.
  - What a person reports only in a questionnaire answer counts like the narrative: an answer's
    comment is their own words. The narrative-only figure is shown beside every Jesus result, and
    questionnaire form is adjusted for, since the named-figures item that arrived in 2011 names
    Jesus.
  - The holdout check: the author hand-codes all 200 holdout pages' main outcomes. The full run
    goes ahead if, for Jesus claims, each coder finds at least 9 in 10 of the author's and at
    least 9 in 10 of its own are ones the author accepts; and if it agrees with the author on at
    least 90% of pages for which episodes qualify and for prior religion. Cohen's kappa is
    reported alongside, not used as the bar.
  - Every rate gets a 95% Wilson interval.
  - The tested comparisons are logistic regressions of whether each person reports the
    encounter on their group, adjusted for account length (the logarithm of one plus the number
    of words in the narrative, since four accounts have none), the year the account was first
    posted (as a number), questionnaire form, and translation (flagged or not). Year and form
    overlap, since the forms followed one another in time; that makes their own coefficients
    imprecise but doesn't affect the comparison between groups, and their coefficients aren't
    interpreted. The raw rates are shown beside them. Rare categories are reported as case
    listings, and rates of stigmatized content, such as hostile beings, as floors.
  - No length cutoff: the main results use every account. A second run of the same tests leaves
    out accounts with under 100 words of narrative and is reported beside them.
  - A power estimate is drafted for the author to check, from the religion menu's counts and
    published base rates, never from our own codes. It changes no test; it shows which
    comparisons can show little, backing the cells declared descriptive. Drafted December 7,
    2026: [prereg/power-estimate.md](../prereg/power-estimate.md), by `tools/power-estimate.ts`.
- **The exploratory tier** describes, with no prediction, and uses only the first run and the
  Marian and people passes, which both run before the analysis: the rates of each kind of
  relationship (parents, grandparents, siblings, children, spouses and partners, other
  relatives, ancestors never met, children who died before birth or weren't yet born, the dead
  not known to be dead, friends by type, patients and military comrades among them); which
  species appear; pets met alongside their owners; animals in children's experiences; tone and
  the person's own labels; the comparison group of drug, dream, and meditation experiences; and
  Jesus rates by posting year. Anything needing the appearance, conduct, or hostile-and-distress
  passes (how beings look, what they do, the kinds of distressing content) goes to a second
  write-up.
- **Abuse, assault, and who is met** (exploratory; December 31, 2026). Two questions from the author,
  with no prediction registered, since how many accounts report abuse isn't known: are people who report
  sexual violence less likely to meet any being, and more likely to meet a female relative?
  - The group is people with a qualifying experience that the sexual violence caused, came before, or
    was ongoing during. Violence that came later, began while the experience was already under way, or
    has no stated timing is counted apart.
  - Attempted and completed assaults are counted together, and the result is also given without the
    attempts. Assault that caused the experience is also reported apart from earlier abuse, and abuse by
    family apart from the rest.
  - The comparisons are with people who report physical abuse or assault and no sexual violence, and with
    people who mention no abuse at all. People who report abuse of an unstated kind and no sexual violence
    are left out of both, and counted. So nobody is on both sides, even when one attack was coded under two
    types. The second group includes people who had such a history and didn't say so.
  - For someone in the group, only beings met in qualifying experiences during or after the violence
    count. Someone may also describe an earlier experience, and who they met then can't be an effect
    of what came later. (This and the rule before it were corrected in review, January 1, 2027.)
  - Women are compared with women and men with men, since both the violence and the relatives met may
    differ by gender.
  - A being counts only as part of the experience. People physically present, an attacker among them,
    don't count.
  - Every figure is given with its count and its 95% Wilson interval. Two of the fifty practice pages fall in the group, which would
    mean about 170 people, but anything from about 50 to 570 fits, and even at 170 only gaps of about
    eleven points or more could be seen reliably.
  - The rules for the group and the comparisons are written as code before the freeze.
- **The sex of the beings met, by the experiencer's own sex** (exploratory; January 1, 2027). A question
  from the author, with no prediction registered: do men and women report different proportions of female
  and male beings? Both coders already record what it needs, so it takes no further coding.
  - For each person with a qualifying experience, the measure is the share of female beings among the
    beings they describe as female or male. Women's shares are then compared with men's. The
    experiencer's sex is NDERF's own field, and people without it are left out and counted.
  - Three kinds of beings are reported apart: figures known by name, such as Jesus and Mary; relatives and
    others known in life; and everyone else. The last is the clearest test, since nothing about who those
    beings are settles their sex beforehand.
  - Animals are left out, and so are people physically present, such as a surgeon.
  - Many beings have no stated sex. How many is reported beside every figure, for women and men
    separately, since the two may differ in how often they mention it.
  - A group counts as one being, because the codebook doesn't record how many of each sex it held. So
    whether a crowd seemed balanced can't be asked without a later pass.
  - It compares what people report. It can't show that anyone misjudged a proportion, since there is no
    true count to compare with. Misjudging is well documented elsewhere: people shown a grid of faces
    overestimate whichever sex is in the minority (Khaw, Kranton, and Huettel, 2021), and listeners of
    both sexes overestimate women's share of a conversation (Cutler and Scott, 1990).
- **Miller's figures, matched** (November 30, 2026). Miller read 141 consecutive NDERF cases, a
  fifth of which brought up Jesus; after setting aside drug experiences, dreams and visions,
  attempts at leaving the body on purpose, and cases with warning signs (signs of mental illness,
  self-contradiction, authors selling books), 18 of the remaining 100 claimed to see Jesus,
  meaning a distinct being recognized by appearance or by knowing, not a light taken for him.
  - His 18% is matched by the share of people with a qualifying experience who report an
    encounter with a Jesus claim of any certainty. His warning signs aren't exclusions here, so a
    sensitivity analysis approximates them by dropping pages with a hallucination-linked
    condition or a public telling in a book. His fifth of all 141 is matched by the same rung over
    every page, and by the rung for any affirmative mention of Jesus, since "brought up" may be
    broader than "saw."
  - The registered prediction is that his figure doesn't replicate: the whole dataset's 95%
    interval lies entirely below 18%. His own 18 of 100 has a 95% Wilson
    interval of 11.7% to 26.7%, so an interval below 11.7% is also reported as the
    stronger reading, a gap his sample size can't explain.
  - How each result is read. An interval that includes 18% or lies above it supports
    Miller's figure. An interval entirely below 18% but reaching above 11.7%
    means the rate across the archive is lower than Miller reported, by a gap that chance
    alone in a sample of 100 could produce, so it doesn't show that his reading or his culling
    inflated the figure. An interval entirely below 11.7% means a gap his sample size
    can't explain, pointing to differences in definitions, in his culling, or in the years his
    141 cases come from (1999 to 2002), which the comparison within his 141 cases then examines.
  - Other published NDERF figures, given as context and used in the power estimate, not as
    tests. Jeffrey Long has said in an interview that about 7% of experiencers
    interact with Jesus, with no method given (Guideposts,
    https://guideposts.org/articles/?p=13851). Hiller (2020), a pilot posted on NDERF's
    research pages, found Jesus in 13% of the 62 most recently archived accounts
    (https://nderf.org/NDERF/Research/relbeings.htm). Tressoldi and Long (2023) found Jesus in
    14.8% of 303 accounts describing God, a sample found by keyword search and so not
    the whole archive. None defines a Jesus encounter as this study does.
  - His cases (decided November 30, 2026). The book gives no date or list, but it quotes eight of
    them as Jesus encounters, by number: 37, 40, 41, 53, 61, 67, 92, and 122. The registration
    assumes his 141 are NDERF's first 141 cases, and keeps two readings of his numbers: his own
    count through the cases in posting order, or NDERF's running numbers (four of his eight
    aren't running numbers in today's index, which may mean his own count or pages withdrawn
    since). Today's index keeps only about half of the running numbers 1 to 141, and by
    posting the first 141 run from January 1999 to June 2002. After the freeze, the passages he
    quotes are looked for in the accounts at those eight positions under each reading; if they're there, the frame is confirmed, and if not, it's dropped and only the
    dataset-wide test stands. Pages withdrawn or reformatted since shrink the 141, and how many
    is reported. Our codes are then set beside his as two coders with different definitions,
    never as a check of either: our rate over the 141 against his fifth, our rate among the
    qualifying ones against his 18%, and, case by case, whether each of his eight carries
    a Jesus claim in our codes. The earliest pages mostly predate the named-figures item, so the
    narrative-only rung is reported too.
  - Stated as support for his argument: an interval that includes 18% or lies above it.
    Two secondary questions test his other claims. Against Kenneth Ring's expectation, as Miller reports
    it, that a light is simply read as Jesus, Jesus encounters are mostly a distinct being identified
    during the experience, by recognition, appearance, or knowing, rather than a being of light
    named afterward (from each claim's timing and means, and whether the same encounter carries a
    being-of-light claim). And within NDERF, the Jesus rate is set beside the rates of meeting
    deceased people and of a life review, the latter read by rule from the questionnaire's item
    on scenes from the past (the derived file's `contentItems.pastScenes`, added December 6,
    2026), which also gives a check against published life-review rates. Miller doesn't say how
    he counted life reviews. The questionnaire item likely overstates them: King (2022) found
    that about a third of NDERF submitters who chose its strongest option described no life
    review in their narrative. Since the Jesus rate comes from coded text, the comparison tilts
    against Miller's claim, and the registration says so.
  - His five explanations join the framing: his first is realism; his second and third are the
    two versions of conditioning; his fourth is accommodation; his fifth, deceptive spirits, is
    named, with the note that it predicts what realism does.

## Pre-registered tables

Built before the holdout is read and frozen with the codebook. The coder never classifies;
these tables do, at analysis time. Each lives in `schema/tables/`, validated and tested.

### Marian titles and confessional content (`tables/marian.ts`)

- **Each item lists how well it fits each tradition,** not a yes/no "Catholic-specific," and a
  mismatch is computed against the experiencer's own tradition from area 2. "Catholic-specific"
  is just the items that fit Catholics alone. This handles cases a yes/no can't: an Orthodox
  experiencer meeting Mary as intercessor isn't a mismatch, but meeting the Immaculate
  Conception is; a Muslim meeting the Virgin Mary isn't one at all.
- **Columns,** aligned with area 2: Catholic, Eastern Orthodox, Oriental Orthodox, Lutheran,
  Anglican, Reformed, Methodist, other Protestant, Muslim. Reformed and Methodist are their own
  columns because their classical teaching differs from other Protestants' (Ever-Virgin).
- **Each cell is one of three values:**
  - yes: the tradition's teaching holds or allows it, and its clergy and best-educated laity
    normally hold it ("Mother of God" for Lutherans and Anglicans);
  - official only: its confessions, formularies, or classical divines hold or allow it, but
    it's disputed even among clergy and educated laity today (Ever-Virgin for Lutherans,
    Anglicans, Reformed, and Methodists: the Smalcald Articles and the Formula of Concord;
    Pearson's *Exposition of the Creed*; the Second Helvetic Confession; Wesley's *Letter to a
    Roman Catholic*);
  - no: rejected, or foreign to the tradition's teaching and practice.

  Minority movements (Anglo-Catholic use of the rosary) don't change a cell. "Holds or allows"
  because a mismatch is about what a tradition excludes, not what it requires: Mary praying for
  a particular person fits Lutheran and Anglican teaching, while invoking her doesn't.
- **The mismatch is pre-registered both ways:** official only counted as compatible (the
  confessional view) and as a mismatch (the lived-religion view).
- **Matching:** content kinds come from the encounter's coded content (a rosary seen counts);
  titles are matched, whole words and case-insensitive, in the words of Mary claims and of
  apparition titles. Every matching entry counts, so "Our Lady of Guadalupe" is both "Our
  Lady" and Guadalupe. An encounter is a mismatch if any item it matches is rejected by the
  experiencer's tradition.
- **Area 2 traditions map to columns;** where area 2 leaves it open (Orthodox with no branch,
  Protestant with no family, a bare "Christian"), every candidate column is tried and an item
  is a mismatch only if all of them reject it. For traditions with no column (Hindu,
  Latter-day Saints, unaffiliated), the table doesn't apply: Mary in those accounts is a
  cross-tradition question.
- **Titles and devotions the table doesn't cover** are added before the freeze. After it, they
  are reported as unclassified and never counted as a mismatch, with a sensitivity check that
  counts them.
- **Judgment calls recorded in the table's notes:** a bare "immaculate" is left out (Orthodox
  hymnody and some Anglican divines use it of her); Co-Redemptrix stays Catholic despite *Mater
  Populi Fidelis* (2025) calling it always inappropriate, since it's Catholic devotional
  language either way and nearly every account predates the note; Zeitoun fits Oriental
  Orthodox (approved by the Coptic Church) and isn't foreign to Catholics; "Our Lady" fits
  Muslims too (Sayyidatuna Maryam); Ever-Virgin is "no" for Muslims (the Qur'an affirms the
  virginal conception and her chastity but says nothing of afterward).

### Named figures (`tables/named-figures.ts`)

- **Maps each canonical name to a subcategory and home traditions;** the coder writes the name
  and only suggests a subcategory. It covers named figures, living religious leaders, named
  angels, and named hostile beings (angels and hostile beings keep their own categories and
  take only a name and homes from it). A readable view, generated from the table and checked
  by a test, is in [tables/NAMED_FIGURES.md](tables/NAMED_FIGURES.md).
- **Columns:** canonical name; aliases; kind; subcategory; year of death (or alive, unknown,
  or not applicable); homes; note.
- **Homes** are the traditions in whose mainstream teaching or devotion the figure is revered,
  using the same columns as the Marian table plus the non-Trinitarian families, Jewish, Sunni,
  Shia, Hindu, Buddhist, Sikh, Baha'i, Chinese folk or Taoist, New Age, and secular. A figure is
  outside the experiencer's tradition when none of the area 2 candidate columns is among its
  homes; unaffiliated experiencers are reported separately.
- **Shared-heritage saints get their homes from the two splits:** died before Chalcedon (451),
  every Christian column; 451 to 1054, Catholic, Eastern Orthodox, and Protestants (not
  Oriental Orthodox: Leo the Great); Western saints from 1054 to about 1517, Catholic and
  Protestants (not Orthodox: Francis of Assisi).
- **Living religious leader or named figure is decided by the year of death** against the
  experience's date, not by the coder (Padre Pio is a living religious leader for experiences
  before 1968, a saint after).
- **Religious or secular, decided once per name:** known mainly for faith, or on a church
  calendar, is religious (Bach, C. S. Lewis, Wilberforce, Martin Luther King Jr.); otherwise
  secular (Gandhi).
- **Ambiguous names** ("Saint Teresa," "Sai Baba," a bare "Francis" or "Joseph") resolve to no
  one: the coder writes the full name, and context decides.
- **The coder sees the canonical names,** not subcategories or homes, and uses one when it's the
  same person; otherwise writes the name as the text gives it, in standard form.
- **Names not in the table:** before the freeze, they're added. After it, they're classified by
  these written rules without looking at the experiencer's background, in a logged addendum,
  and every analysis is reported with and without them. Living status is checked again at the
  freeze.

### Visual features (`tables/visual-features.ts`)

- **What each coded feature points to, keyed on the figure and the feature together,** so a
  serpent under Mary's feet is Marian imagery, a lamb that is an animal is just a lamb, and a
  dragon beside St. George is his. A descriptive variable for three uses: iconography from
  another tradition, whether iconography matches the claim, and what an unidentified being's
  iconography suggests. It never touches the Jesus ladder. A review view is in
  [tables/VISUAL_FEATURES.md](tables/VISUAL_FEATURES.md).
- **It points to:** Christ; Mary; angel; Christian saint or clergy; monastic (Christian or
  Buddhist); Hindu; Yama; Buddhist (the vase); Buddhist or Hindu (the lotus); folkloric devil;
  scriptural devil; holy in general (the halo, and rays on anyone but Jesus and Mary);
  judgment (scales, a ledger); unclear; or nothing (the general features). The finer set is
  kept; a roll-up to traditions can be computed from it.
- **The figure is its most specific claim:** Mary, Jesus, God, angel, named figures (by the
  named-figures table: Hindu deity, Yama, Buddhist figure, Christian saint, other), hostile
  being, animal, a person known in life, unidentified. Resemblance-only claims don't count,
  since a resemblance usually comes from the iconography itself ("looked like an angel"
  because of the wings), which would make the comparison circular.
- **A known person's own clothes and objects point to nothing** (a deceased aunt's habit, a
  grandfather's cross, a relative holding a baby), and **an animal's own parts point to
  nothing** (a deer's horns, a dog's tail, a bird's wings).
- **Ambiguous combinations are "unclear,"** never a guess: a veil, a crescent moon, or an
  infant on an unidentified being; a serpent, dragon, or lion beside one; many arms, an animal
  head, or blue skin on a hostile being; and any feature coded "other," which only its words
  describe.
- **Flowers follow their kind:** a lotus is Buddhist or Hindu on any figure, roses on Mary are
  Marian, anything else points to nothing.

### Area 4's sources and details (`tables/media-sources.ts`)

- **Each source records:** how readers met it (as a true account or as fiction) and whether it
  was invented; its date of first wide availability and any later boosts, each with two
  independent citations; the titles and people that identify it when an account names it;
  its own NDERF page, if any, to leave out of its own test; and its details. A related work
  has a date and names but no details.
- **Each detail records:** its route (computed from area 3, a word rule, or the checklist); its
  full and partial matches, which for checklist details are the wording the coder sees and so
  never name a source; whether it is about beings; why it passes the traceability test, and
  which parts fail on their own; and two independent citations. A citation is listed only
  after the page has been read in full. A detail still waiting for its second source can be
  listed with one, with a note of what remains to check; none may remain at the freeze, which
  a check enforces.
- **Dates are a year, a month, or a day;** a cut falls on the stated period's first day. When
  sources disagree, the earlier date is used, so nothing counted as told before could have
  borrowed.
- **Names match as whole words** after the named-figures normalization, so a field that adds words
  around a title (a subtitle, or the word "film") still names its source. Ambiguous names ("Heaven Is Real," also the Newsweek cover story
  for *Proof of Heaven*) resolve to no source. A test checks that no checklist wording names a
  source. A review view, generated from the table and checked by a test, is in
  [tables/MEDIA_SOURCES.md](tables/MEDIA_SOURCES.md).
- **The overlap check can reveal the corpus.** It reports how many accounts contain each
  five-word sequence of our wording, so when that wording describes a detail, a match tells us
  something about accounts that are otherwise unread until the freeze. So details are approved
  before their wording first goes through the check; after that, a match can change only the
  wording, never whether a detail stays; and every such match is logged privately and
  disclosed in the pre-registration.
- **Approved:** *Heaven Is for Real* (six details) and its related work, Akiane Kramarik's
  *Prince of Peace*; then, as a batch, *The Boy Who Came Back from Heaven* (two), *Proof of
  Heaven* (three), *The Shack* (four), *Deathly Hallows* (two), and *The Five People You Meet
  in Heaven* (two). *Embraced by the Light* (three) and the *Urantia Book* (one word rule) were
  approved in that batch and dropped on November 21, 2026, as older than NDERF.
- **Decoys** are in the table too (`DECOYS`), each with the nearest things a web search found
  (NDERF's own sites excluded from the search) and the date it was searched. Approved: a name
  tag in a script the person can read but doesn't know, a white hedgehog as a guide, and a man
  who won't put down his hockey stick (all three suggested by the project's author); dark
  figures carrying empty birdcages and a bicycle in the tunnel. A staircase of folded paper and a
  giant moth of light that speaks in colors were approved and then dropped by the project's
  author (November 21, 2026). Rejected for having a source
  after all: a freckled Jesus (the hadith of the Night Journey
  describes Jesus with freckles), a white salamander as a guide (the forged "Salamander
  Letter"), and light codes received as keys (New Age writing already calls light codes
  keys).

## Open

Designed and written in: areas 1 to 4, the schema (v4 draft) with area 4's module, and the four
pre-registered tables (Marian, named figures, visual features, and area 4's sources and
details). Built since: the prompts for passes A to C (pass A 0.13-draft, pass B 0.5-draft, pass C
0.3-draft), piloted with both coding models on the fifty practice pages, with a final practice
round on pass A 0.11-draft and pass B 0.4-draft (three clauses added since, on sexual acts against
someone asleep or unconscious, on dating abuse, and on children who died before birth, were each
tested by themselves rather than in another full round); the first-run record that joins them; and the resolvers for areas 1 and 2 (which
episodes qualify, country, language, and religion; `resolve/area1.ts`, `resolve/area2.ts`);
and, on December 7, 2026, the country table and the power estimate's draft (both above).
Areas 1 to 3 were trial-coded on practice round 1 (all fifty pages in notes, five as full JSON
records in the private repository) and the snags settled.

Not built yet:

- The full rules-only derived file, which is generated at the freeze. Its code is built and
  tested (`derive/`): one record per account, validated against the schema, with the questionnaire
  (form, items asked, menu answers, the religion field, the life-threat item, and lengths;
  the life-threat item's severity is also read where a page prints a bare "Clinical death,"
  which the pass A pilot turned up and which adds a severity to 470 parts),
  dates, NDERF's editorial layer and search-site fields, and the country and language claims in
  NDERF's tags. `npm run check:derive` builds every record and reports how well the rules read
  the pages, without showing which options were picked. The Jesus keyword counts
  (`derive/keywords.ts`, December 7, 2026) are null in the record until the full run
  (`npm run derive -- <data> --all`), which refuses while the schema version is a draft; area
  4's word-rule counts also run only after the freeze, into a file of their own. Decided
  (November 2026): before the freeze, records are written only for the practice pages, to the
  private repository (`npm run derive -- <data> --practice` writes `derived/practice.jsonl`
  there), since the records hold per-account answers to the items about beings, which are
  close to outcomes. The full file is generated at the freeze, with the pipeline, and published
  in this repository (decided December 6, 2026).
- The pre-registration of areas 1 to 3.
- After areas 1 to 3 are analyzed: area 4's pre-registration, pass D's pilot and full run, and
  area 4's resolver (area 4, above). Its table is frozen with areas 1 to 3.

To settle before the freeze:

- The exact models: one Claude model and one GPT Sol model, each coding every account (see "Two
  coders," in the pre-registration section above), named after both have done the practice pages.
- The option that runs every account, in ranking order. Only the practice pages can be run now.
- Living status in the named-figures table was rechecked December 7, 2026: the six living
  figures (the Dalai Lama, Mata Amritanandamayi, Leo XIV, Bartholomew I, Kirill, and Tawadros
  II) are all alive. It's checked once more when the codebook is frozen, and names added after it
  are logged in an addendum.
