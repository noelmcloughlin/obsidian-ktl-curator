# For the curious: what gets computed, and what it rests on

[Install](install.md) and [Using it](using.md) say everything you need to use KTL Curator. This page says how each label is computed, what the plugin leaves to others, and where the bundle can live.

## The trust labels, and the fields they come from

Every label is arithmetic over frontmatter, computed afresh on each refresh and never stored:

| Label | Rule |
|---|---|
| Confirmed by a person | a `verified` event by a person, `human:<id>`, and the concept is not edited since |
| Checked by automation only | a `verified` event not older than the last edit, and none by a person |
| Nobody has checked this yet | neither of those. It reads *edited since automation last checked it* when automation checked an earlier text |
| Still a draft | `status: draft`, and no `human:` `verified` event |
| Reopened | `status: draft` on a concept a person confirmed; a send-back or a question set it. The confirmation still counts, so the rung stays |
| Refuted | a `refuted` event, by a person or by automation, with no later edit of the concept. It shows beside the tier and does not move it, and a later confirmation does not end it. An event whose `at` does not read as a time stands after any edit, and so does each event beside a `generated` or `revised` without such an `at` |
| Retired | `status: deprecated`. Counted once, then excluded from every other label and the queue. Names its successor from `superseded_by`, or else from `isReplacedBy` |
| Edited since a person last confirmed it | `generated.at`, or a later `revised.at`, later than the newest `human:` `verified[].at`; the two times compared whole, never by day. On a concept with no `generated`, the older `timestamp` takes its place |
| Past its review date / due soon | `stale_after` against the time now; a bare date is that day at 00:00 UTC |
| *N* other concepts rely on this | concepts whose typed relations target this concept's `id`, across every configured bundle; each relying concept counts once, and a retired concept counts for none and is counted for none |
| Doesn't fit the known vocabulary | `type` outside the classes listed under *Settings → Type vocabulary*: the pinned LOKF schema's, plus a domain vocabulary's where a bundle has one. Cosmetic; it never moves a concept into the queue |

A `verified` event counts when its `by` names an actor, such as `human:ada` or `process:ktl-librarian`, and its `at` reads as a time, such as `2026-09-08` or `2026-09-08T14:00:00Z`. None counts beside a `generated` or `revised` without such an `at`.

Confirmed by a person, edited since confirmed, checked by automation only, nobody has checked and retired partition the bundle: every concept is counted under exactly one, so the five add up to the total. The other labels overlap them. The rules, with every parsing edge case, are in `references/trust-fields.md` in the `ktl-curator` skill: a bare `verified` mapping, an exact `## Open questions` heading versus a passing mention in prose, cross-bundle relation targets. This plugin implements that document and does not relax or restate it.

## What this plugin leaves to others

Three things are left to others. Schema validation is [KTL Registrar](https://w3id.org/ktl/registrar/)'s, at the tier below. A concept's tier and its *N rely on this* count are only as accurate as the bundle is well-formed. So keep the bundle schema-valid with KTL Registrar in the editor, or with `lokf validate` or the **librarian** in CI. Deriving concepts from a repository is the **librarian**'s. Checking a claim against its source is yours: the plugin puts the two side by side and asks, and proposes no correction.

## Where this fits: the "human-confirmed" tier

The companion [Knowledge Trust Ladder](https://w3id.org/ktl/) (KTL) project describes [four levels of trust](https://w3id.org/ktl/docs/how-it-works/#four-levels-of-checking) a claim in a bundle can earn:

- **schema-valid**: the frontmatter is well-formed and its relations resolve;
- **source-consistent**: an agent re-checked it against its source;
- **human-confirmed**: a named person vouches for it;
- **proven-in-use**: a reader's question was answered from it.

Each proves less than its name suggests, and only the third yields a claim someone has agreed to stand behind. This plugin is that third tier in the editor: the `ktl-curator` skill's review session, available without an agent in the loop.

This plugin never loads or calls a skill, an agent or another plugin, and KTL Registrar, one tier below, is equally independent: neither plugin detects whether the other is installed.

## Where the bundle lives, host by host

The skills' page [The bundle in Obsidian](https://w3id.org/ktl/docs/obsidian/#where-the-bundle-lives-host-by-host) describes the layouts: a code repository, a vault kept in git, a shared drive, and many hosts in one vault. The layout decides whether the review card can open a source. In a code repository the sources sit above the bundle's vault, so the card shows them as a path with a copy button. With several repositories' bundles linked into one vault and listed under *Bundle root folders*, the sources sit inside the vault and the card opens them side by side. Obsidian Sync does not carry such links.

## On the feedback file

`.lokf/feedback.md`, where the **docent** records what the bundle could not answer, lives beside `knowledge/`, not inside it. If the vault is the bundle itself, a `knowledge_bundle/` folder opened as its own vault, the file sits one level above the vault. If the vault is a repository root, the file is inside a dot-folder Obsidian never indexes. Either way the report says "not reachable from this vault" rather than a false "none". Set *Settings → Feedback* only for the rare layout where the file is reachable.
