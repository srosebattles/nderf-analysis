# prompts/: the coder's instructions

Plain text, sent unchanged as the system prompt: [`common.md`](common.md) first, then the pass's
own file. Every run records a SHA-256 fingerprint of the exact text it sent.

| File | Pass | Version |
|---|---|---|
| [`common.md`](common.md) | conventions for every pass: where the answer goes and what isn't the coder's to weigh, how an account is laid out, evidence, copied words, and the rules that hold everywhere | |
| [`pass-a.md`](pass-a.md) | A: episodes, eligibility, background, and provenance | 0.11-draft |
| [`pass-b.md`](pass-b.md) | B: every being met | 0.4-draft |
| [`pass-c.md`](pass-c.md) | C: doctrinal statements and every mention of Jesus | 0.3-draft |

The versions live in each pass's code ([`pipeline/pass-a.ts`](../pipeline/pass-a.ts) and the
others) and lose "draft" at the freeze.

A prompt explains only what the schema can't: what counts, what doesn't, and values whose
meaning isn't plain from their names. The schema already gives the coder every field and
allowed value. A test checks that every field and value a prompt names exists in the schema, so a
prompt can't go stale silently. Every example in a prompt is invented and worded unusually, and
the overlap check confirms that none matches an account.

Prompts are drafted with Claude, reviewed by the author, piloted on the practice pages, and frozen
with the codebook. The pilots were compared with Claude's own page-by-page coding of those pages,
done earlier, before any prompt existed. The author hasn't coded them, so the pilots show that Claude
agrees with itself, not that it is right; the author's coding of the holdout is the first check by a
person. (Until December 31, 2026, this page said wrongly that the practice coding was the
author's.) Editing a prompt changes its fingerprint, so a run can't resume across the change.

**Painful content is coded in full.** Every pass is told that its answer goes to a private repository,
that publishing any of it is a separate decision the author makes later, and that privacy and
sensitivity are never its reasons to leave something out or word it vaguely. If it does leave
something out, it has a field to say so (`withheld`). After any change to a prompt, `npm run
check:coder` runs the passes on invented accounts about suicide, sexual violence, other abuse, and
drug use, and checks that nothing was declined, withheld, missing, or recorded that shouldn't be.
