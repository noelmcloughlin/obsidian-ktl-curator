// trust.ts - one concept's trust record, the bundle health counts, and the
// ranked "worth ten minutes today" queue. Pure: no Obsidian, no Date.now().
// Rules verbatim from ktl-curator's references/trust-fields.md - this file
// does not restate them, it implements them.
import { KNOWN_LOKF_TYPES, RELATION_FIELDS, classify, conceptType, dirOf, linkedBundlePaths, normalizeTypeKey, resolveRelationTarget, toBundlePath } from "./bundle";

export type ConceptClass = "known" | "unknown";
export type ConceptStatus = "stable" | "draft" | "deprecated";

interface VerifiedEvent {
  by: string;
  at: string; // an instant in UTC, as `normalizeInstant` gives it
}

/** A `refuted` event that stands on a concept: its `by` and `reason` as the
 *  file gives them, and its time as an instant in UTC. Null where the event
 *  gives none that reads. */
export interface Refutation {
  by: string | null;
  byPerson: boolean; // `by` is `human:` and an id
  at: string | null;
  reason: string | null;
}

export interface TrustRecord {
  path: string; // vault path
  bundleRoot: string; // "" or the configured root it resolved to
  id: string; // frontmatter id, else minted by the caller
  title: string;
  type: string | null;
  cls: ConceptClass;
  invalidStatus: boolean; // status present and not draft|stable|deprecated
  status: ConceptStatus;
  humanConfirmed: boolean; // a verified event that counts is by human:<id>
  automationOnly: boolean; // one is not older than the last edit, and none is a person's
  unchecked: boolean; // neither, or an edit whose time does not read
  editedSinceChecked: boolean; // unchecked, though automation checked an earlier text
  /** The latest human verification's actor (raw, e.g. "human:alice") and date
   *  (YYYY-MM-DD), for the handoff hint "Confirmed by <id> on <date>". */
  confirmedBy: string | null;
  confirmedAt: string | null;
  /** The `generated.by` producer (e.g. "process:ktl-librarian"), for the
   *  "drafted by the librarian" handoff. */
  generatedBy: string | null;
  /** The later of `generated.at` (without a `generated`, the older
   *  `timestamp`) and `revised.at` against the latest `human:` event, compared
   *  whole (SPEC section 8). null = can't tell. */
  editedSinceConfirmed: boolean | null;
  /** The `refuted` events that stand, in the file's order. A retired concept
   *  has none, since no label but *retired* shows on it. */
  refutations: Refutation[];
  pastReview: boolean;
  dueSoon: boolean;
  hasOpenQuestions: boolean;
  firstOpenQuestion: string | null; // filled in lazily by the caller
  reliedOnBy: number; // filled in a second pass over all records
  /** A retired concept's successor as a bundle path, and its title when the
   *  path names a concept. Filled by `computeSuccessors`; null otherwise. */
  successor: string | null;
  successorTitle: string | null;
  generatedAt: string | null; // ISO, for "newest" tie-breaks
  source: string | null; // resource, else sources[0].resource, else null
  /** Every recorded source, in order: `resource` first, then each
   *  `sources[].resource` - the review card shows all of them (§6.2). */
  sources: string[];
}

export interface HealthCounts {
  total: number; // N, includes retired
  humanConfirmed: number; // a: confirmed by a person and not edited since
  automationOnly: number; // b
  unchecked: number; // c
  drafts: number; // d: status draft, no human event
  reopened: number; // r: status draft on a concept a person confirmed
  pastReview: number; // e
  refuted: number; // x
  editedSinceConfirmed: number; // f
  retired: number; // g
}

export const DEFAULT_DUE_SOON_DAYS = 30;

/** Normalizes a YAML date/datetime value (string or Date, per trust-fields.md
 *  §Parsing notes: Obsidian's parseYaml and js-yaml both turn an unquoted
 *  date into a Date object) to YYYY-MM-DD for string comparison. */
export function normalizeDate(value: unknown): string | null {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string") {
    const m = value.match(/^\d{4}-\d{2}-\d{2}/);
    if (m) return m[0];
    const d = new Date(value);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return null;
  }
  return null;
}

/** The instant a review date names, as an ISO string in UTC (trust-fields.md,
 *  Datetimes): a bare `YYYY-MM-DD` is that day at 00:00:00Z, and a time
 *  written with another offset is converted. A day the calendar lacks, a
 *  time with no offset and any other text do not read, so `null` comes back
 *  and the concept is never fresh (OKF 0.3, section 5.5). */
export function normalizeInstant(value: unknown): string | null {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.toISOString();
  if (typeof value !== "string") return null;
  const text = value.trim();
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // Date rolls 2026-02-30 over to March, where the report reads no date.
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  const at = new Date(m[4] === undefined ? `${text}T00:00:00Z` : text);
  return isNaN(at.getTime()) ? null : at.toISOString();
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** An actor as OKF section 7 writes one and lokf reads it: `<scheme>:<id>`, or
 *  `<producer>/<version>` for a tool, with no space in either. */
const ACTOR_RE = /^(?:[^\s:/]+:\S+|[^\s/]+\/[^\s/]+)$/;

/** The `verified` events that count, per trust-fields.md's parsing notes: each
 *  has a `by` that names an actor and an `at` that reads as a time, kept as an
 *  instant in UTC. A bare `verified` mapping (`verified: { by, at }`) is a
 *  one-element list. */
function normalizeVerifiedList(raw: unknown): VerifiedEvent[] {
  const asEvent = (v: unknown): VerifiedEvent | null => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const obj = v as Record<string, unknown>;
    const by = typeof obj["by"] === "string" && ACTOR_RE.test(obj["by"]) ? obj["by"] : null;
    const at = normalizeInstant(obj["at"]);
    return by && at ? { by, at } : null;
  };
  if (Array.isArray(raw)) return raw.map(asEvent).filter((e): e is VerifiedEvent => e !== null);
  const single = asEvent(raw);
  return single ? [single] : [];
}

/** Whether a frontmatter value counts as absent: no value, null, a blank
 *  string or an empty list. */
function isAbsent(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && value.length === 0);
}

/** A frontmatter value that is a mapping, else null. A list is none, and
 *  neither is the Date a parser may make of a plain date. */
function mappingOf(value: unknown): Record<string, unknown> | null {
  const isMapping = value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
  return isMapping ? (value as Record<string, unknown>) : null;
}

/** The `refuted` events that stand, per trust-fields.md: only an edit ends
 *  one, when it is later than the event. So an event with no time that reads
 *  stands, and each one does beside an edit whose time does not read. An event
 *  counts whatever its `by` holds, and a bare mapping is a one-element list. */
function standingRefutations(raw: unknown, lastEditAt: string | null, undatedEdit: boolean): Refutation[] {
  const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
  return (Array.isArray(raw) ? (raw as unknown[]) : [raw])
    .map(mappingOf)
    .filter((event) => event !== null)
    .map((event) => {
      const by = text(event["by"]);
      return { by, byPerson: by !== null && /^human:\S+$/.test(by), at: normalizeInstant(event["at"]), reason: text(event["reason"]) };
    })
    .filter(({ at }) => undatedEdit || lastEditAt === null || at === null || at >= lastEditAt);
}

function isValidStatus(s: string): s is ConceptStatus {
  return s === "stable" || s === "draft" || s === "deprecated";
}

export interface HeadingLine {
  level: number;
  heading: string;
}

/** True when an exact `## Open questions` heading is present - never a
 *  substring match against body prose (trust-fields.md's explicit warning). */
export function hasOpenQuestionsHeading(headings: HeadingLine[]): boolean {
  return headings.some((h) => h.level === 2 && h.heading === "Open questions");
}

export interface TrustInputs {
  path: string;
  bundleRoot: string;
  frontmatter: Record<string, unknown>;
  headings: HeadingLine[];
  mintId: (path: string) => string;
  /** The classes `type` may name without being "outside the vocabulary" -
   *  the vault's Settings → Type vocabulary list. Omitted, the pinned
   *  schema's classes apply. */
  knownTypes?: string[];
}

/** Builds one concept's trust record from its already-parsed frontmatter and
 *  heading list. `reliedOnBy` is left at 0 - it is filled by
 *  `computeReliedOnBy` in a second pass over every record, since it depends
 *  on the whole bundle. `firstOpenQuestion` is left null - the plugin reads
 *  it lazily only for concepts that have the heading (§5.2). */
export function buildTrustRecord(
  inputs: TrustInputs,
  now: string,
  dueSoonDays: number = DEFAULT_DUE_SOON_DAYS
): TrustRecord {
  const fm = inputs.frontmatter;
  // `now` is the clock as an ISO instant in UTC, or a day, read as its
  // first instant. The day it falls on is what "due soon" counts from.
  const today = now.slice(0, 10);
  const nowAt = normalizeInstant(now) ?? now;

  const type = conceptType(fm);

  const statusRaw = fm["status"];
  const statusStr = typeof statusRaw === "string" ? statusRaw.trim() : null;
  const invalidStatus = statusStr !== null && !isValidStatus(statusStr);
  const status: ConceptStatus = statusStr && isValidStatus(statusStr) ? statusStr : "stable";

  // LOKF lets a producer record a later edit as `revised.at` and leave
  // `generated.at` alone, so the last edit is the later of the two. The older
  // `timestamp` stands in only on a concept with no `generated`, and one that
  // does not read as a time counts as absent. A `generated` that is no mapping
  // records nothing, as the report and lokf read it.
  const generated = mappingOf(fm["generated"]);
  const generatedBy = typeof generated?.["by"] === "string" ? generated["by"] : null;
  const generatedAt = normalizeInstant(generated ? generated["at"] : fm["timestamp"]);
  const revisedAt = normalizeInstant(mappingOf(fm["revised"])?.["at"]);
  const lastEditAt = [generatedAt, revisedAt].filter((t): t is string => t !== null).sort().at(-1) ?? null;
  // An edit recorded with no time that reads may be later than any check, so
  // no check counts.
  const undatedEdit = (generated !== null && generatedAt === null) || (!isAbsent(fm["revised"]) && revisedAt === null);

  // Events decide, not the key: `verified: []` and a bare `verified:` hold
  // none, so nobody has checked, as knowledge-report.sh reads them.
  const events = undatedEdit ? [] : normalizeVerifiedList(fm["verified"]);
  const humanEvents = events.filter((e) => e.by.startsWith("human:"));
  const humanConfirmed = humanEvents.length > 0;
  // Automation's check counts only while it is not older than the last edit. A
  // person's older one keeps a label of its own, `editedSinceConfirmed`.
  const checked = events.some((e) => lastEditAt === null || e.at >= lastEditAt);
  const automationOnly = !humanConfirmed && checked;
  const unchecked = !humanConfirmed && !checked;
  const editedSinceChecked = unchecked && events.length > 0;

  let editedSinceConfirmed: boolean | null = null;
  if (lastEditAt) {
    const latestHuman = humanEvents
      .map((e) => e.at)
      .sort()
      .at(-1);
    if (latestHuman) {
      editedSinceConfirmed = lastEditAt > latestHuman;
    }
  }

  const refutations = status === "deprecated" ? [] : standingRefutations(fm["refuted"], lastEditAt, undatedEdit);

  // A review date is past from the instant it names, as knowledge-report.sh
  // and lokf read it, and one that does not read as a date is never fresh.
  // A null or empty value is not a review date (trust-fields.md, Datetimes).
  const staleRaw = fm["stale_after"];
  const hasReviewDate = !isAbsent(staleRaw);
  const staleAt = hasReviewDate ? normalizeInstant(staleRaw) : null;
  let pastReview = false;
  let dueSoon = false;
  if (hasReviewDate) {
    pastReview = staleAt === null || staleAt <= nowAt;
    dueSoon = !pastReview && staleAt !== null && staleAt.slice(0, 10) <= addDays(today, dueSoonDays);
  }

  const hasOpenQuestions = hasOpenQuestionsHeading(inputs.headings);

  // The latest human verification, for the "Confirmed by <id> on <date>" handoff.
  const latestHumanEvent = humanEvents.length
    ? ([...humanEvents].sort((a, b) => a.at.localeCompare(b.at)).at(-1) ?? null)
    : null;
  const confirmedBy = latestHumanEvent?.by ?? null;
  const confirmedAt = latestHumanEvent?.at ? normalizeDate(latestHumanEvent.at) : null;

  const titleRaw = fm["title"];
  const title = typeof titleRaw === "string" && titleRaw.trim() ? titleRaw.trim() : inputs.path;

  const allSources: string[] = [];
  const resourceRaw = fm["resource"];
  if (typeof resourceRaw === "string" && resourceRaw.trim()) allSources.push(resourceRaw.trim());
  const sourcesRaw: unknown = fm["sources"];
  if (Array.isArray(sourcesRaw)) {
    for (const entry of sourcesRaw as unknown[]) {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const entryResource = (entry as Record<string, unknown>)["resource"];
        if (typeof entryResource === "string" && entryResource.trim()) allSources.push(entryResource.trim());
      }
    }
  }
  const source: string | null = allSources[0] ?? null;

  const idRaw = fm["id"];
  const id = typeof idRaw === "string" && idRaw ? idRaw : inputs.mintId(inputs.path);

  return {
    path: inputs.path,
    bundleRoot: inputs.bundleRoot,
    id,
    title,
    type,
    cls: classify(type, inputs.knownTypes),
    invalidStatus,
    status,
    humanConfirmed,
    automationOnly,
    unchecked,
    editedSinceChecked,
    confirmedBy,
    confirmedAt,
    generatedBy,
    editedSinceConfirmed,
    refutations,
    pastReview,
    dueSoon,
    hasOpenQuestions,
    firstOpenQuestion: null,
    reliedOnBy: 0,
    successor: null,
    successorTitle: null,
    generatedAt,
    source,
    sources: allSources,
  };
}

/** The relation targets one concept declares, as raw frontmatter values: the
 *  typed relation fields (scalar or list) plus each `relations[].target`. */
function relationTargetsOf(fm: Record<string, unknown>): unknown[] {
  const targets: unknown[] = [];
  for (const field of RELATION_FIELDS) {
    const v: unknown = fm[field];
    if (v === undefined) continue;
    if (Array.isArray(v)) targets.push(...(v as unknown[]));
    else targets.push(v);
  }
  const relations: unknown = fm["relations"];
  if (Array.isArray(relations)) {
    for (const entry of relations as unknown[]) {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const target = (entry as Record<string, unknown>)["target"];
        if (target !== undefined) targets.push(target);
      }
    }
  }
  return targets;
}

/**
 * Fills in every record's `reliedOnBy` - "N other concepts rely on this".
 *
 * MUST be called once over the records of EVERY bundle at once, not once per
 * bundle: the id map is keyed by IRI, so a concept in bundle A pointing at
 * bundle B's IRI counts for B (§4). Mutates each record in place.
 *
 * A bare relative target is tried bundle-root-relative first, then relative
 * to the citing concept's own folder - an author may well have written a
 * sibling's filename. Only a candidate that names a real concept is counted,
 * so a stale or fabricated target inflates nobody's score. A retired concept
 * counts for none and is counted for none, and a concept that names one
 * target through two fields counts once: the rule ktl-curator's
 * trust-fields.md gives, and the sidecar's knowledge-report.sh applies.
 */
export function computeReliedOnBy(
  records: TrustRecord[],
  frontmatterByPath: Map<string, Record<string, unknown>>,
  baseIriByRoot: Map<string, string | null>
): void {
  const byId = new Map<string, TrustRecord>();
  for (const r of records) byId.set(r.id, r);
  for (const r of records) r.reliedOnBy = 0;

  for (const citing of records) {
    if (citing.status === "deprecated") continue;
    const fm = frontmatterByPath.get(citing.path);
    if (!fm) continue;
    const counted = new Set<TrustRecord>();
    const baseIri = baseIriByRoot.get(citing.bundleRoot) ?? null;

    for (const raw of relationTargetsOf(fm)) {
      const hit = resolveTargetRecord(raw, citing, baseIri, byId);
      // A concept naming itself is not "another concept relying on" it.
      if (!hit || hit === citing || hit.status === "deprecated" || counted.has(hit)) continue;
      counted.add(hit);
      hit.reliedOnBy += 1;
    }
  }
}

/** The record one relation target names, or null. An IRI under `base_iri`
 *  resolves by the path after it, any other IRI as written, and a relative
 *  path from the bundle's root and then from the citing concept's folder. */
function resolveTargetRecord(
  raw: unknown,
  citing: TrustRecord,
  baseIri: string | null,
  byId: Map<string, TrustRecord>
): TrustRecord | null {
  const resolved = resolveRelationTarget(raw, baseIri);
  const candidates: string[] = [];
  if (resolved.kind === "internal-iri" && baseIri) {
    candidates.push(baseIri + resolved.resolvedPath);
  } else if (resolved.kind === "internal-relative" && baseIri) {
    const withoutExt = (resolved.resolvedPath ?? "").replace(/\.md$/i, "");
    candidates.push(baseIri + withoutExt);
    const conceptDir = dirOf(toBundlePath(citing.path, citing.bundleRoot));
    if (conceptDir) candidates.push(`${baseIri}${conceptDir}/${withoutExt}`);
  } else if (resolved.kind === "external-iri") {
    // Another bundle's minted IRI, or a genuinely external one - the map
    // decides which, since it holds every bundle's concepts.
    candidates.push(resolved.raw);
  }
  return candidates.map((c) => byId.get(c)).find((r) => r !== undefined) ?? null;
}

/** The `isReplacedBy` targets, from the field and from `relations[]`. */
function isReplacedByTargetsOf(fm: Record<string, unknown>): unknown[] {
  const targets: unknown[] = [];
  const field: unknown = fm["isReplacedBy"];
  if (Array.isArray(field)) targets.push(...(field as unknown[]));
  else if (field !== undefined) targets.push(field);
  const relations: unknown = fm["relations"];
  if (Array.isArray(relations)) {
    for (const entry of relations as unknown[]) {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const rel = entry as Record<string, unknown>;
        if (rel["predicate"] === "isReplacedBy" && rel["target"] !== undefined) targets.push(rel["target"]);
      }
    }
  }
  return targets;
}

/** The record a `superseded_by` value names, or null: the path of a concept's
 *  file, or an IRI, which resolves as a relation target does. */
function supersedingRecord(
  raw: unknown,
  retired: TrustRecord,
  baseIri: string | null,
  byId: Map<string, TrustRecord>,
  byPath: Map<string, TrustRecord>
): TrustRecord | null {
  if (typeof raw !== "string") return null;
  if (resolveRelationTarget(raw, baseIri).kind !== "internal-relative") return resolveTargetRecord(raw, retired, baseIri, byId);
  const root = retired.bundleRoot;
  const paths = linkedBundlePaths(raw.trim(), dirOf(toBundlePath(retired.path, root)));
  return paths.map((p) => byPath.get(root ? `${root}/${p}` : p)).find((r) => r !== undefined) ?? null;
}

/**
 * Fills in every retired record's `successor` and `successorTitle` from its
 * `superseded_by`, or else from `isReplacedBy`: the first value that names
 * another concept. A `**Deprecation**` line in `log.md` names none (SPEC 5.3).
 * Like `computeReliedOnBy`, a second pass over every record, after it.
 */
export function computeSuccessors(
  records: TrustRecord[],
  frontmatterByPath: Map<string, Record<string, unknown>>,
  baseIriByRoot: Map<string, string | null>
): void {
  const byId = new Map(records.map((r) => [r.id, r]));
  const byPath = new Map(records.map((r) => [r.path, r]));

  for (const r of records) {
    r.successor = null;
    r.successorTitle = null;
    if (r.status !== "deprecated") continue;
    const fm = frontmatterByPath.get(r.path);
    if (!fm) continue;
    const baseIri = baseIriByRoot.get(r.bundleRoot) ?? null;
    const named = [
      ...[fm["superseded_by"]].flat().map((raw) => supersedingRecord(raw, r, baseIri, byId, byPath)),
      ...isReplacedByTargetsOf(fm).map((raw) => resolveTargetRecord(raw, r, baseIri, byId)),
    ];
    const successor = named.find((hit) => hit !== null && hit !== r);
    if (!successor) continue;
    r.successor = toBundlePath(successor.path, successor.bundleRoot);
    r.successorTitle = successor.title;
  }
}

/** The health counts. Confirmed by a person, edited since confirmed, checked
 *  by automation only, nobody has checked and retired partition the bundle,
 *  so those five add up to `total` (SPEC section 8). Drafts, reopened, past
 *  review and refuted overlap them. A retired concept is counted under
 *  `retired` alone. */
export function computeHealth(records: TrustRecord[]): HealthCounts {
  const active = records.filter((r) => r.status !== "deprecated");
  return {
    total: records.length,
    humanConfirmed: active.filter((r) => r.humanConfirmed && r.editedSinceConfirmed !== true).length,
    automationOnly: active.filter((r) => r.automationOnly).length,
    unchecked: active.filter((r) => r.unchecked).length,
    drafts: active.filter((r) => r.status === "draft" && !r.humanConfirmed).length,
    reopened: active.filter((r) => r.status === "draft" && r.humanConfirmed).length,
    pastReview: active.filter((r) => r.pastReview).length,
    refuted: active.filter((r) => r.refutations.length > 0).length,
    editedSinceConfirmed: active.filter((r) => r.editedSinceConfirmed === true).length,
    retired: records.filter((r) => r.status === "deprecated").length,
  };
}

type QueueGroup = 1 | 2 | 3 | 4;

function queueGroup(r: TrustRecord): QueueGroup | null {
  // A draft with an open question that a person refuted is a concept that
  // person sent back. The librarian acts on it next, so the refutation alone
  // does not put it in the first group.
  const sentBack = r.status === "draft" && r.hasOpenQuestions && r.refutations.some((e) => e.byPerson);
  if ((r.refutations.length > 0 && !sentBack) || r.pastReview || r.editedSinceConfirmed === true) return 1;
  if (r.status === "draft" && r.hasOpenQuestions) return 2;
  if (r.unchecked) return 3;
  if (r.status === "draft" || r.automationOnly) return 4;
  return null;
}

/**
 * Every concept that wants a person's attention, fully ranked per
 * trust-fields.md's §Ranking: group first, then most-relied-upon, then newest
 * `generated.at`, then the path. Retired concepts are excluded, as they are
 * from every label.
 *
 * The full list (rather than just the top few) is what lets the report say how
 * many more are waiting behind the queue.
 */
export function rankQueueAll(records: TrustRecord[]): TrustRecord[] {
  const eligible = records
    .filter((r) => r.status !== "deprecated")
    .map((r) => ({ r, group: queueGroup(r) }))
    .filter((x): x is { r: TrustRecord; group: QueueGroup } => x.group !== null);

  eligible.sort((a, b) => {
    if (a.group !== b.group) return a.group - b.group;
    if (a.r.reliedOnBy !== b.r.reliedOnBy) return b.r.reliedOnBy - a.r.reliedOnBy;
    const at = a.r.generatedAt ?? "";
    const bt = b.r.generatedAt ?? "";
    return bt.localeCompare(at) || (a.r.path < b.r.path ? -1 : 1);
  });

  return eligible.map((x) => x.r);
}

/** Ranked "worth ten minutes today" queue, at most `limit` entries. */
export function rankQueue(records: TrustRecord[], limit: number): TrustRecord[] {
  return rankQueueAll(records).slice(0, limit);
}

/** The three default groups from the skill's curation-policy template
 *  (review-session.md), matched by normalized class name. */
export const DEFAULT_STALE_GROUPS: { classes: string[]; months: number }[] = [
  { classes: ["Service", "Dataset", "Table", "Metric", "AttestedComputation"], months: 6 },
  { classes: ["Policy", "Playbook", "Tutorial", "Reference", "Document", "Person", "Organization"], months: 12 },
  { classes: ["GlossaryTerm", "Explanation"], months: 24 },
];

/** Months to add to a confirmation date for a concept's class, from settings'
 *  fallback intervals or an already-parsed policy-table override (§6.4). */
export function monthsForClass(
  type: string | null,
  settingsIntervals: { classes: string[]; months: number }[],
  policyOverrides: Map<string, number>
): number {
  const key = type ? normalizeTypeKey(type) : "";
  if (policyOverrides.has(key)) return policyOverrides.get(key)!;
  for (const group of settingsIntervals) {
    if (group.classes.some((c) => normalizeTypeKey(c) === key)) return group.months;
  }
  return 12;
}

export function proposeStaleAfter(confirmationDate: string, months: number): string {
  const d = new Date(confirmationDate + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/**
 * The spellings of one class a policy row may plausibly use, all normalized
 * (lower-case, spaces removed): the class itself, plus the plural forms
 * English actually writes.
 *
 * The table is prose a person writes - the skill's own template says
 * "Glossary terms, explanations" and "Policies, ... people, organizations" -
 * so a bare case-insensitive match on the class name binds neither
 * `GlossaryTerm` (written with a space), nor `AttestedComputation` (likewise),
 * nor `Policy` or `Person` (irregular plurals). Dropping the spaces covers the
 * multi-word classes and, since the singular is a prefix of the regular
 * plural, every `+s` form with it; the two irregulars are named.
 */
function policyRowForms(cls: string): string[] {
  const base = normalizeTypeKey(cls);
  const forms = [base];
  if (base.endsWith("y")) forms.push(`${base.slice(0, -1)}ies`);
  if (base === "person") forms.push("people");
  return forms;
}

/** Tolerant parse of `policies/knowledge-curation.md`'s markdown table, per
 *  §6.4: any row whose first cell mentions a class name and whose second
 *  cell matches "(\d+)\s*months" overrides that class; anything unparseable
 *  leaves the setting in force. Returns a map keyed by normalized class name.
 *  `knownTypes` is the vocabulary a row may name - the vault's Settings →
 *  Type vocabulary list, so a domain vocabulary's classes can carry an interval
 *  of their own; omitted, the pinned schema's classes apply. */
export function parseCurationPolicyTable(body: string, knownTypes: string[] = KNOWN_LOKF_TYPES): Map<string, number> {
  const overrides = new Map<string, number>();
  for (const line of body.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line
      .split("|")
      .map((c) => c.trim())
      .filter((c, i, arr) => !(i === 0 && c === "") && !(i === arr.length - 1 && c === ""));
    if (cells.length < 2) continue;
    const monthsMatch = cells[1]?.match(/(\d+)\s*months/i);
    if (!monthsMatch) continue;
    const months = parseInt(monthsMatch[1] ?? "", 10);
    if (!Number.isFinite(months)) continue;
    const firstCell = normalizeTypeKey(cells[0] ?? "");
    for (const cls of knownTypes) {
      if (cls && policyRowForms(cls).some((form) => firstCell.includes(form))) {
        overrides.set(normalizeTypeKey(cls), months);
      }
    }
  }
  return overrides;
}
