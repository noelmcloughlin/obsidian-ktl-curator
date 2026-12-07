---
type: Service
id: https://w3id.org/ktl/curator/knowledge/services/edits-engine
title: Edits engine
description: "Pure string and object transforms for every write the review session makes: the five verbs' frontmatter and body edits, the log.md Curation and Deprecation lines, the repeated send-back hint, and the two Step-3 templates."
resource: src/edits.ts
isPartOf:
  - https://w3id.org/ktl/curator/knowledge/services/ktl-curator-plugin
dependsOn:
  - https://w3id.org/ktl/curator/knowledge/references/review-session
generated:
  by: process:ktl-librarian
  at: "2026-12-07T16:49:08Z"
status: draft
verified:
  - by: process:ktl-librarian
    at: "2026-10-15T23:47:44Z"
---

# Overview

`src/edits.ts` has no Obsidian dependency. The caller (`main.ts`) reads the current frontmatter and body and passes them through one of these functions. It then writes the result back with `processFrontMatter` for the frontmatter and `vault.process` for the body and `log.md`.

- `applyConfirm` appends the person's `verified` event, with an optional `revision` holding the `sha256:` digest of the `resource` as the person was shown it. `normalizeVerified` turns a bare mapping into a one-element list, never touches a prior event, and now keeps every other key an existing event already carries, `revision` among them, rather than dropping it. It removes `status: draft`. `applyStaleAfter` sets `stale_after`, in a separate call made only after the person accepts the proposed date.
- `sha256Revision` hex-digests a file's bytes with Web Crypto's `SHA-256` and returns them as `sha256:<hex>`, the `revision` value `applyConfirm` and `applyCorrected` take; the caller (`main.ts`) supplies it only when the concept's `resource` resolves to a file inside the vault, so a URL or a file outside the vault leaves `revision` unset and the plugin reads neither over the network.
- `applySendBack` sets `status: draft`. The body edit is separate: `appendOpenQuestion` creates the `## Open questions` heading if absent, or appends under it.
- `deleteOpenQuestionsSection` removes the whole `## Open questions` section, from its heading to the next heading of level two or above, and leaves one blank line where it was.
- `applyCorrected` replaces `generated`, appends a `verified` event with the same optional `revision` as `applyConfirm`, and removes `status: draft`. It replaces `generated` rather than appending to it, because `generated` records who produced the *current* content.
- `applyRetire` sets `status: deprecated`. When the person names a successor, it also sets `isReplacedBy: [<id>]` in place of any value already there; with none named, it removes any value an agent proposed.
- `applyLater` keeps or sets `status: draft`, and sets `stale_after` only if a date was given.
- `upsertCurationLine` finds or creates today's `## YYYY-MM-DD` heading in `log.md`, and updates the single `**Curation**` line for that curator that day. `parseCurationTally` reads a line's counts back, so the line round-trips: a later verb the same day reads the existing counts before incrementing.
- `readCurationTally` reads this curator's running tally for today back out of `log.md`, bounded to today's own heading, so the log rather than session state carries the count across a session boundary.
- `appendDeprecationLine` adds a `**Deprecation**` line right after the Curation line under today's heading when a concept is retired. It names the successor after "replaced by" when `applyRetire` recorded one.
- `repeatedSendBackHint` gives the repeated-mistake hint: two send-backs the same day whose notes share their first four words.
- `renderCurationPolicyTemplate` / `renderMissingPlaceholder` render the two Step-3 command templates.

## Open questions

- 2026-09-10, process:ktl-librarian: no real review session has been run against this bundle yet with these functions - the smoke-test fixtures exercise them, but a live Obsidian vault has not.
