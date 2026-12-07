# prompts/: the coder's instructions

Plain text, sent unchanged as the system prompt: [`common.md`](common.md) first, then the pass's
own file. Every run records a SHA-256 fingerprint of the exact text it sent.

| File | Pass | Version |
|---|---|---|
| [`common.md`](common.md) | conventions for every pass: how an account is laid out, evidence, copied words, and the rules that hold everywhere | |
| [`pass-a.md`](pass-a.md) | A: episodes, eligibility, background, and provenance | 0.5-draft |
| [`pass-b.md`](pass-b.md) | B: every being met | 0.3-draft |
| [`pass-c.md`](pass-c.md) | C: doctrinal statements and every mention of Jesus | 0.2-draft |

The versions live in each pass's code ([`pipeline/pass-a.ts`](../pipeline/pass-a.ts) and the
others) and lose "draft" at the freeze.

A prompt explains only what the schema can't: what counts, what doesn't, and values whose
meaning isn't plain from their names. The schema already gives the coder every field and
allowed value. A test checks that every field and value a prompt names exists in the schema, so a
prompt can't go stale silently. Every example in a prompt is invented and worded unusually, and
the overlap check confirms that none matches an account.

Prompts are drafted with Claude, reviewed by the author, piloted on the practice pages against
the author's hand-coding, and frozen with the codebook. Editing one changes its fingerprint, so
a run can't resume across the change.
