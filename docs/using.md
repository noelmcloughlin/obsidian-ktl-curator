# Using KTL Curator

This page lists the panel, the review card and its five verbs, the in-editor aids, the commands and the settings. [Install](install.md) gets the plugin running, and [the architecture](architecture.md) says what a bundle is.

## The panel

**The panel** opens from the status bar, the ribbon, or **Open curator panel**:

- The **health line** as chips: confirmed by a person, checked by automation only, nobody's checked, drafts, reopened, past review, refuted, edited since confirmed, retired. Confirmed by a person, edited since confirmed, automation only, nobody's checked and retired add up to the total; drafts, reopened, past review and refuted overlap them. The skills' architecture page says what each label rests on, under [Trust stays visible](https://w3id.org/ktl/docs/architecture/#trust-stays-visible), and [docs/for-the-curious.md](for-the-curious.md#the-trust-labels-and-the-fields-they-come-from) gives the exact rule per label.
- **Worth ten minutes today**: up to five concepts, ranked by what most needs a person: refuted, past its review date or edited since confirmed, then drafts with open questions, then the wholly unchecked. A concept that a person sent back waits with the drafts, since the librarian acts on it next. Within each group, the most-relied-upon concept comes first.
- **Open questions the librarian left**: what a previous pass flagged and could not settle alone.
- The **active note**, pinned, with its labels and a *Review this note* button.
- **Markdown files whose frontmatter cannot be read**: shown when the bundle has any, such as a concept whose `title` holds a colon and has no quotes. None of them is counted, labelled or queued until the frontmatter is mended.
- **Markdown files with no type, which are not concepts**: shown when the bundle has any, such as a folder's `README.md`. None of them is counted, labelled or queued. Look here for a concept that lost its `type`, or the closing `---` of its frontmatter.

## The review card

**The review card** shows the evidence before the question: the source (opened side by side when it is in the vault), the claim, the concept's current labels, each refutation that stands with its reason, and then *does the source still say this?* Five buttons answer it. **Wrong - send back** has focus by default, so a stray Enter never confirms something unread.

| Verb | What gets written into the concept |
| --- | --- |
| **Confirm** | your `verified` event appended, `draft` cleared, the next review date you accepted. When the concept's `resource` is a file in the vault, the event's `revision` holds the file's `sha256:` digest, the state you were shown. A URL or a file outside the vault gets no `revision` |
| **Wrong - send back** | `status: draft`, and your note under `## Open questions` for the librarian. *It is wrong* also appends your `refuted` event, whose `reason` is the note's first sentence, or a shorter one you type. *It needs more* adds no event |
| **Wrong - I corrected it** | you make the edit yourself; this records that you authored it, and confirms it, with a `revision` as for **Confirm** |
| **Retire** | `status: deprecated`, and `superseded_by` when you name a successor, in place of any `isReplacedBy`; plus its own dated line in the bundle's `log.md`, which links the successor |
| **Later** | keeps it a draft; a review date only if you type one |

Everything but **Later** also keeps one running `**Curation**` line under today's date in the bundle's `log.md`. Beyond that the plugin writes nothing: not `type`, not a relation, not a word of body text outside `## Open questions`, and never an existing `verified` or `refuted` event. Each verb takes one concept and one person's answer. There is no *confirm all*. In a repository, the skills' CI gate, `knowledge-registrar.yaml`, checks on each pull request that a new confirmation or refutation is backed by that person's approval of the pull request, or by their verified signature on the commit that recorded it.

## In the editor

**In the editor**, a concept's frontmatter carries a small tier badge (*Confirmed*, *Automation*, *Unchecked*, *Draft*, *Retired*), which adds *Refuted* where a refutation stands. Autocomplete offers the values a curator hand-types: the `human:<id>` actor, the lifecycle `status`, and dates for `at` and `stale_after`. Both work on raw frontmatter (Source mode) and switch off under *Settings → In-editor*.

## Commands

Open the command palette and search for **KTL Curator**:

| Command | What it does |
| --- | --- |
| Open curator panel | Opens or focuses the *Curate* side panel |
| Review the next concept in the queue | Opens the review card for the top of *Worth ten minutes today* |
| Review the active note | Opens the review card for the note you are editing |
| Look up a LOKF field | Searchable reference of the LOKF frontmatter fields |
| Create curation policy | Writes `policies/knowledge-curation.md` as a draft for you to confirm: the table that sets how often each kind of concept is re-confirmed |
| Record something missing | Writes a placeholder concept, with a type, a title and one open question, for the librarian to fill in |

The confirmed count is meant to rise slowly, a handful of concepts in a sitting. A large or fast-growing bundle never quite reaches fully-confirmed, and the report says so.

## Settings

The settings are under **Settings → KTL Curator**. Obsidian's settings search also finds every setting.

- **Who is curating**: the curator id.
- **In-editor**: the tier badge and the autocomplete, both on by default.
- **Scope**: the bundle-root settings above, and excluded folders.
- **Type vocabulary**: the classes a concept's `type` may name, defaulting to the pinned LOKF schema's fifteen. For a bundle validated against a domain vocabulary (`lokf validate --schema <file>`, [recipe](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/main/skills/ktl-librarian/references/domain-vocabulary.md)), list its classes here too. The plugin cannot read that file, which sits outside the vault. A listed class stops counting against *Vocabulary fit*, and `policies/knowledge-curation.md` can set a review interval for it. A list you have edited stays as you left it when the plugin upgrades, so it gains no class a newer pinned LOKF schema adds. Keep it current yourself, and the same as KTL Registrar's *Known LOKF types*.
- **Review intervals**: months before a person should re-confirm each of three groups of concept (services and data; policies and documents; glossary terms and explanations), and whether a bundle's own `policies/knowledge-curation.md` wins over them when it exists.
- **Queue**: how many concepts *Worth ten minutes today* shows, and how far ahead *due soon* looks.
- **Feedback**: an optional path to `.lokf/feedback.md`, for the rare vault layout where it is reachable at all ([why it usually is not](for-the-curious.md#on-the-feedback-file)).
