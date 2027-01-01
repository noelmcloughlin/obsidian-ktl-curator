// edits.ts - pure string/object transforms for every write the review
// session makes. Frontmatter transforms operate on the parsed object (the
// caller writes it back via processFrontMatter); body transforms operate on
// the raw markdown text (the caller writes it back via vault.process). No
// Obsidian, no Date.now() - `now`/`today` are parameters so every transform
// is reproducible under plain Node.

export interface VerifiedEvent {
  by: string;
  at: string; // ISO 8601 UTC, e.g. "2026-09-08T14:00:00Z"
  revision?: string; // the state of the source the event checked
  [key: string]: unknown; // any other key an event carries is kept as written
}

/** A frontmatter line that opens a key: its indent and list marks, the key,
 *  the value after it, and the carriage return of a Windows line ending. */
const KEY_LINE_RE = /^(\s*(?:- )*)([^\s:]+):(?: (.*?))?(\r?)$/;

/** Puts quotes around each `at:` time of a frontmatter block that Obsidian
 *  wrote, and around a refutation's plain `reason`. Obsidian leaves the quotes
 *  out. A YAML reader then takes the time for a date and a reason such as `no`
 *  for a boolean, and KTL's gate refuses the concept (conventions rules 2 and
 *  10). Every other line comes back as it is. */
export function quoteEvents(raw: string): string {
  let top = ""; // the top-level key the line is under
  let textUnder = -1; // the column of a key whose value is a block of text
  return raw
    .split("\n")
    .map((line) => {
      const column = line.search(/\S/);
      if (textUnder >= 0 && (column === -1 || column > textUnder)) return line;
      textUnder = -1;
      const m = line.match(KEY_LINE_RE);
      if (!m) return line;
      const [lead, key, value, end] = [m[1] ?? "", m[2] ?? "", m[3] ?? "", m[4] ?? ""];
      if (!lead) top = key;
      if (/^[|>][-+\d]*$/.test(value)) textUnder = lead.length;
      else if (key === "at" && /^\d{4}-\d{2}-\d{2}\S*$/.test(value)) return `${lead}at: "${value}"${end}`;
      else if (key === "reason" && top === "refuted" && /^[^"'\s]/.test(value) && !/\s#/.test(value))
        return `${lead}reason: "${value.replace(/["\\]/g, "\\$&")}"${end}`;
      return line;
    })
    .join("\n");
}

/** A person's text on one line, as a bullet and a `reason` need it: each run
 *  of white space and control characters is one space, and the characters that
 *  a YAML reader or KTL's gate refuses are left out. */
export function oneLine(text: string): string {
  return text
    .replace(/[\p{Cs}\ufffe\uffff\u{10ffff}]/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

/** The first sentence of a person's text, on one line, or all of the text
 *  where no sentence ends in a space. The `?` of a web address ends none. */
export function firstSentence(text: string): string {
  let first = "";
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(oneLine(text))) {
    first += segment;
    if (segment.endsWith(" ")) break;
  }
  return first.trim();
}

/** Bare `verified: {by, at}` becomes a one-element list; a missing key
 *  becomes an empty list. Never mutates an existing event: every key it
 *  carries, such as `revision`, comes through. */
export function normalizeVerified(raw: unknown): VerifiedEvent[] {
  const asEvent = (v: unknown): VerifiedEvent | null => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const obj = v as Record<string, unknown>;
    const by = obj["by"];
    const at = obj["at"];
    if (typeof by !== "string") return null;
    const atStr = typeof at === "string" ? at : at instanceof Date ? at.toISOString() : "";
    return { ...obj, by, at: atStr };
  };
  if (raw === undefined) return [];
  if (Array.isArray(raw)) return raw.map(asEvent).filter((e): e is VerifiedEvent => e !== null);
  const single = asEvent(raw);
  return single ? [single] : [];
}

/** The person's new event, with the state of the source they checked when
 *  the caller knows it. */
function humanEvent(curatorId: string, now: string, revision?: string): VerifiedEvent {
  return revision ? { by: `human:${curatorId}`, at: now, revision } : { by: `human:${curatorId}`, at: now };
}

/** A `revision` for a source file: `sha256:` and the hex digest of its bytes,
 *  the form the skills' report compares with the file as committed. */
export async function sha256Revision(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `sha256:${hex}`;
}

/** Confirm: append the person's verified event (existing events untouched,
 *  bare mapping normalized to a list first), delete `status` if it was
 *  `draft`. `revision` is the state of the concept's `resource` as the person
 *  was shown it; leave it out when unknown. `stale_after` is set by the caller
 *  only after the date is accepted (a separate call to `applyStaleAfter`),
 *  per §6.3. */
export function applyConfirm(
  fm: Record<string, unknown>,
  curatorId: string,
  now: string,
  revision?: string
): Record<string, unknown> {
  const next = { ...fm };
  const events = normalizeVerified(fm["verified"]);
  events.push(humanEvent(curatorId, now, revision));
  next["verified"] = events;
  if (next["status"] === "draft") delete next["status"];
  return next;
}

export function applyStaleAfter(fm: Record<string, unknown>, staleAfter: string): Record<string, unknown> {
  return { ...fm, stale_after: staleAfter };
}

/** Wrong - send back: content untouched, `status: draft` set (added if
 *  absent). A `reason` says what the person found wrong, and their `refuted`
 *  event then joins those the concept holds, each kept as written. Leave it
 *  out for a note that only asks for more, which refutes nothing. The body
 *  edit (append the Open questions bullet) is separate - see
 *  `appendOpenQuestion`. */
export function applySendBack(
  fm: Record<string, unknown>,
  curatorId: string,
  now: string,
  reason?: string
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...fm };
  if (reason) {
    const held: unknown = fm["refuted"] ?? [];
    next["refuted"] = [...(Array.isArray(held) ? (held as unknown[]) : [held]), { by: `human:${curatorId}`, at: now, reason }];
  }
  next["status"] = "draft";
  return next;
}

/** Wrong - I corrected it: `generated` is REPLACED (not appended, it records
 *  who produced the current content), a verified event is appended, with
 *  `revision` as for Confirm, and `status: draft` is removed. The frontmatter
 *  fact itself was already edited by the person in the editor - this only
 *  records the provenance. */
export function applyCorrected(
  fm: Record<string, unknown>,
  curatorId: string,
  now: string,
  revision?: string
): Record<string, unknown> {
  const next = { ...fm };
  next["generated"] = { by: `human:${curatorId}`, at: now };
  const events = normalizeVerified(fm["verified"]);
  events.push(humanEvent(curatorId, now, revision));
  next["verified"] = events;
  if (next["status"] === "draft") delete next["status"];
  return next;
}

/** Retire: `status: deprecated`, and when the person names a successor, its
 *  path from the bundle's root as `superseded_by`, the key OKF 0.3 gives a
 *  retired concept. Any value already there goes, and any `isReplacedBy`, so
 *  that the two cannot name different concepts. Nothing else changes. */
export function applyRetire(fm: Record<string, unknown>, successorPath?: string): Record<string, unknown> {
  const next: Record<string, unknown> = { ...fm, status: "deprecated" };
  if (successorPath) next["superseded_by"] = `/${successorPath}`;
  else delete next["superseded_by"];
  delete next["isReplacedBy"];
  return next;
}

/** Later: keep/set `status: draft`; `stale_after` only if a date was typed. */
export function applyLater(fm: Record<string, unknown>, staleAfter?: string): Record<string, unknown> {
  const next: Record<string, unknown> = { ...fm, status: "draft" };
  if (staleAfter) next["stale_after"] = staleAfter;
  return next;
}

const OPEN_QUESTIONS_HEADING = "## Open questions";
const HEADING_LINE_RE = /^##\s+Open questions\s*$/;

/** Appends a dated, attributed bullet under `## Open questions`, creating the
 *  heading at the end of the body if it is absent. A note typed on several
 *  lines is one bullet, since each bullet there opens with a date and an
 *  actor (KTL's conventions, rule 4). */
export function appendOpenQuestion(body: string, curatorId: string, dateOnly: string, note: string): string {
  const bullet = `- ${dateOnly}, human:${curatorId}: ${oneLine(note)}`;
  const lines = body.split("\n");
  const headingIdx = lines.findIndex((line) => HEADING_LINE_RE.test(line.trim()));
  if (headingIdx === -1) {
    const trimmed = body.replace(/\s+$/, "");
    const sep = trimmed.length ? "\n\n" : "";
    return `${trimmed}${sep}${OPEN_QUESTIONS_HEADING}\n\n${bullet}\n`;
  }
  // Insert after the heading's trailing blank line(s), i.e. before the next
  // heading of level <= 2 or end of file, appending after the last bullet.
  let insertAt = lines.length;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^#{1,2}\s+/.test(lines[i] ?? "")) {
      insertAt = i;
      break;
    }
  }
  // Trim trailing blank lines within the section before appending, then
  // ensure exactly one blank line separates the new bullet block if the
  // section had no bullets yet.
  while (insertAt > headingIdx + 1 && (lines[insertAt - 1] ?? "").trim() === "") insertAt--;
  const before = lines.slice(0, insertAt);
  const after = lines.slice(insertAt);
  const sectionHadContent = insertAt > headingIdx + 1;
  const inserted = sectionHadContent ? [bullet] : ["", bullet];
  const needsTrailingBlank = after.length > 0 && (after[0] ?? "").trim() !== "";
  return [...before, ...inserted, ...(needsTrailingBlank ? [""] : []), ...after].join("\n");
}

/** Deletes the entire `## Open questions` section (heading through the line
 *  before the next heading of level <= 2, or end of file). */
export function deleteOpenQuestionsSection(body: string): string {
  const lines = body.split("\n");
  const headingIdx = lines.findIndex((line) => HEADING_LINE_RE.test(line.trim()));
  if (headingIdx === -1) return body;
  let endIdx = lines.length;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^#{1,2}\s+/.test(lines[i] ?? "")) {
      endIdx = i;
      break;
    }
  }
  const before = lines.slice(0, headingIdx);
  const after = lines.slice(endIdx);
  while (before.length > 0 && (before.at(-1) ?? "").trim() === "") before.pop();
  // One blank line between what was above the section and what was below it:
  // two would leave the concept failing markdownlint's MD012 in a bundle that
  // lints, having been tidied by a verb the person pressed.
  return [...before, ...(before.length && after.length ? [""] : []), ...after].join("\n");
}

const DAY_HEADING_RE = /^## (\d{4}-\d{2}-\d{2})\s*$/;
const CURATION_LINE_RE = (curatorId: string) => new RegExp(`^\\* \\*\\*Curation\\*\\*: human:${escapeRe(curatorId)} `);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface CurationTally {
  confirmed: number;
  sentBack: number;
  corrected: number;
  retired: number;
  gapsRecorded?: number;
  repeatedSendBackNote?: string;
}

/** Reverses `renderCurationLine` for this plugin's own output, so a verb can
 *  read the day's running tally back out of log.md before incrementing it -
 *  the log is the source of truth, not in-memory session state, since a
 *  person may close the laptop between verbs. Null when the line isn't in
 *  the shape this plugin writes (hand-edited, or from another tool). */
export function parseCurationTally(line: string): CurationTally | null {
  const m = line.match(
    /^\* \*\*Curation\*\*: human:\S+ confirmed (\d+), sent back (\d+), corrected (\d+), retired (\d+)(?:, recorded (\d+) gaps?)?\.(?:\s+(-\s.*))?$/
  );
  if (!m) return null;
  const tally: CurationTally = {
    confirmed: parseInt(m[1]!, 10),
    sentBack: parseInt(m[2]!, 10),
    corrected: parseInt(m[3]!, 10),
    retired: parseInt(m[4]!, 10),
  };
  if (m[5]) tally.gapsRecorded = parseInt(m[5], 10);
  return tally;
}

/**
 * This curator's running tally for `today`, read back out of `log.md` - the
 * log is the source of truth across a session boundary, since a person may
 * press one verb and close the laptop.
 *
 * Bounded to today's own `## YYYY-MM-DD` section: without that, a curator
 * whose first verb of the day follows an earlier day's Curation line would
 * resume from *that* day's counts.
 */
export function readCurationTally(log: string, today: string, curatorId: string): CurationTally {
  const empty: CurationTally = { confirmed: 0, sentBack: 0, corrected: 0, retired: 0 };
  const lines = log.split("\n");
  const headingIdx = lines.findIndex((l) => {
    const m = l.match(DAY_HEADING_RE);
    return m && m[1] === today;
  });
  if (headingIdx === -1) return empty;
  const curationRe = CURATION_LINE_RE(curatorId);
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i] ?? "")) break;
    if (curationRe.test(lines[i] ?? "")) return parseCurationTally(lines[i] ?? "") ?? empty;
  }
  return empty;
}

function renderCurationLine(curatorId: string, tally: CurationTally): string {
  const parts = [
    `confirmed ${tally.confirmed}`,
    `sent back ${tally.sentBack}`,
    `corrected ${tally.corrected}`,
    `retired ${tally.retired}`,
  ];
  if (tally.gapsRecorded) parts.push(`recorded ${tally.gapsRecorded} gap${tally.gapsRecorded === 1 ? "" : "s"}`);
  let line = `* **Curation**: human:${curatorId} ${parts.join(", ")}.`;
  if (tally.repeatedSendBackNote) line += ` ${tally.repeatedSendBackNote}`;
  return line;
}

/** Upserts today's `## YYYY-MM-DD` heading at the top of log.md and this
 *  curator's single `**Curation**` line under it (§6.5). A second curator's
 *  line the same day is untouched; other days' headings are untouched and
 *  stay below (this heading is prepended if new - newest first). */
export function upsertCurationLine(log: string, today: string, curatorId: string, tally: CurationTally): string {
  const lines = log.split("\n");
  const headingIdx = lines.findIndex((l) => {
    const m = l.match(DAY_HEADING_RE);
    return m && m[1] === today;
  });
  const curationRe = CURATION_LINE_RE(curatorId);
  const newLine = renderCurationLine(curatorId, tally);

  if (headingIdx === -1) {
    const block = [`## ${today}`, "", newLine, ""];
    if (lines.length === 1 && lines[0] === "") return block.join("\n").trimEnd() + "\n";
    // Newest first: insert before the first existing day heading that is
    // older than today, rather than always at the top - a log already
    // holding a later date must keep it above this one.
    const insertAt = lines.findIndex((l) => {
      const m = l.match(DAY_HEADING_RE);
      return m && m[1]! < today;
    });
    if (insertAt === -1) return [...lines, ...block].join("\n").trimEnd() + "\n";
    return [...lines.slice(0, insertAt), ...block, ...lines.slice(insertAt)].join("\n");
  }

  let sectionEnd = lines.length;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i] ?? "")) {
      sectionEnd = i;
      break;
    }
  }
  const existingLineIdx = lines.findIndex((l, i) => i > headingIdx && i < sectionEnd && curationRe.test(l));
  if (existingLineIdx !== -1) {
    lines[existingLineIdx] = newLine;
    return lines.join("\n");
  }
  const before = lines.slice(0, headingIdx + 1);
  const section = lines.slice(headingIdx + 1, sectionEnd);
  while (section.length > 0 && (section[0] ?? "").trim() === "") section.shift();
  const after = lines.slice(sectionEnd);
  return [...before, "", newLine, ...section, ...after].join("\n");
}

/** Adds a `**Deprecation**` line immediately after the Curation line under
 *  today's heading (log already has today's heading by the time Retire is
 *  logged, since the Curation upsert runs first). With a successor, the line
 *  reads `replaced by [Title](path)` before the reason, so a reader finds the
 *  successor from the log (SPEC 5.3). */
export function appendDeprecationLine(
  log: string,
  today: string,
  title: string,
  path: string,
  reason: string,
  successor?: { title: string; path: string }
): string {
  const lines = log.split("\n");
  const headingIdx = lines.findIndex((l) => {
    const m = l.match(DAY_HEADING_RE);
    return m && m[1] === today;
  });
  const replaced = successor ? `replaced by [${successor.title}](${successor.path}) - ` : "";
  const stop = /[.!?]$/.test(reason) ? "" : ".";
  const depLine = `* **Deprecation**: [${title}](${path}) retired - ${replaced}${reason}${stop}`;
  if (headingIdx === -1) return [`## ${today}`, "", depLine, "", ...lines].join("\n");
  let insertAt = headingIdx + 1;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === "") continue;
    if (!/^##\s+/.test(lines[i] ?? "")) insertAt = i + 1;
    else break;
  }
  const before = lines.slice(0, insertAt);
  const after = lines.slice(insertAt);
  return [...before, depLine, ...after].join("\n");
}

/** The repeated-mistake hint: two send-backs the same day sharing the first
 *  four words of their note. */
export function repeatedSendBackHint(notes: string[]): string | null {
  const firstFour = (n: string) => n.trim().split(/\s+/).slice(0, 4).join(" ").toLowerCase();
  const counts = new Map<string, number>();
  for (const n of notes) {
    const key = firstFour(n);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const repeats = [...counts.values()].filter((c) => c > 1);
  if (repeats.length === 0) return null;
  const total = repeats.reduce((a, b) => a + b, 0);
  return `- ${total} similar send-backs; check the librarian's instructions.`;
}

/** Renders the curation-policy concept template (review-session.md): a draft
 *  the session wrote, so its author is `process:ktl-curator` and no `verified`
 *  event is recorded. The person's Confirm is what records them. */
export function renderCurationPolicyTemplate(baseIri: string, now: string): string {
  return `---
type: Policy
id: ${baseIri}policies/knowledge-curation
title: Knowledge curation policy
description: How often each kind of concept in this bundle is re-confirmed by a person, and who does it.
status: draft
generated:
  by: process:ktl-curator
  at: "${now}"
---

# Who curates

<team or people, plain names - link to Person/Organization concepts if they exist>

# How often a person re-confirms

| Kind of concept | Re-confirm every |
| --- | --- |
| Services, datasets, tables, metrics, attested computations | 6 months |
| Policies, playbooks, tutorials, references, documents, people, organizations | 12 months |
| Glossary terms, explanations | 24 months |

The ktl-curator skill proposes \`stale_after\` from this table when a person confirms a concept. Change the table, not the skill.

# What "confirmed" means here

A named person opened the concept's source and agreed the concept still says what the source says. Automation re-checking that a file still exists is recorded separately and is not confirmation.
`;
}

/** Renders a placeholder concept for something the person reports missing
 *  (review-session.md, "Recording something missing"). The session is the
 *  author, so the librarian may fill it; the open question is the person's
 *  when they have an id, else the session's. */
export function renderMissingPlaceholder(
  baseIri: string,
  type: string,
  slug: string,
  title: string,
  curatorId: string | null,
  now: string,
  dateOnly: string,
  hint: string
): string {
  const asker = curatorId ? `human:${curatorId}` : "process:ktl-curator";
  return `---
type: ${type}
id: ${baseIri}${slug}
title: ${JSON.stringify(title)}
description: Placeholder - not yet derived from the repository.
status: draft
generated:
  by: process:ktl-curator
  at: "${now}"
---

## Open questions

- ${dateOnly}, ${asker}: reported missing. ${hint}
`;
}
