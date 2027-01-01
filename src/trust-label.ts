// trust-label.ts - the one shared vocabulary for a concept's trust tier, read
// off its TrustRecord (never stored). Both plugins render these exact phrases,
// so a reader sees the same words whichever surface shows them - the status
// bar, an inline gutter marker (A), or the review card. Import-free (only a
// type from trust.ts), so it stays Node-tested alongside the rest of the core.
import type { TrustRecord } from "./trust";

export type TrustTone = "confirmed" | "automation" | "unchecked" | "draft" | "retired";

export interface TrustLabel {
  tone: TrustTone;
  /** Terse form, for a status bar or a gutter marker. */
  short: string;
  /** Full sentence, for a tooltip or the review card. */
  long: string;
  /** A Lucide icon id for the tone. */
  icon: string;
}

const sentence = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

/** The refutation that stands on a concept, in the words of its label, or null.
 *  A person's comes before automation's, with the day of the latest event of
 *  that kind when one has a time. */
export function refutationLabel(record: Pick<TrustRecord, "refutations">): string | null {
  const byPerson = record.refutations.some((e) => e.byPerson);
  const events = record.refutations.filter((e) => e.byPerson === byPerson);
  if (events.length === 0) return null;
  const day = events
    .map((e) => e.at ?? "")
    .sort()
    .at(-1)
    ?.slice(0, 10);
  return `${byPerson ? "a person" : "automation"} refuted this${day ? ` on ${day}` : ""}`;
}

/** Each refutation that stands, for the review card: who made it, on which
 *  day, and the reason as the file gives it. */
export function refutationLines(record: Pick<TrustRecord, "refutations">): string[] {
  return record.refutations.map(({ by, byPerson, at, reason }) => {
    const who = by === null ? "an actor it does not name" : byPerson ? by.slice("human:".length) : by;
    return `Refuted by ${who}${at ? ` on ${at.slice(0, 10)}` : ", with no time"}: ${reason ? `"${reason}"` : "no reason given"}`;
  });
}

/** A concept's trust tier as a label. A retired status takes precedence over
 *  the check tier, since a retired concept is out of the trust ladder. A draft
 *  status does so only while no person has confirmed the concept: once a
 *  person has, a question or a send-back that sets `status: draft` reopens it,
 *  which the handoff hint says, and the rung the confirmation earned stays. */
function tierLabel(
  record: Pick<TrustRecord, "status" | "humanConfirmed" | "automationOnly" | "editedSinceChecked">
): TrustLabel {
  if (record.status === "deprecated") {
    return { tone: "retired", short: "Retired", long: "Retired (deprecated)", icon: "archive" };
  }
  if (record.status === "draft" && !record.humanConfirmed) {
    return { tone: "draft", short: "Draft", long: "Draft - not yet curated", icon: "pencil" };
  }
  if (record.humanConfirmed) {
    return { tone: "confirmed", short: "Confirmed", long: "Confirmed by a person", icon: "check-circle" };
  }
  if (record.automationOnly) {
    return { tone: "automation", short: "Automation", long: "Checked by automation only", icon: "bot" };
  }
  const long = record.editedSinceChecked ? "Edited since automation last checked it" : "Nobody has checked this yet";
  return { tone: "unchecked", short: "Unchecked", long, icon: "help-circle" };
}

/** The tier, with a refutation that stands beside it. A refutation does not
 *  move the tier, so the tone and the icon stay the tier's own. */
export function trustLabel(record: Parameters<typeof tierLabel>[0] & Pick<TrustRecord, "refutations">): TrustLabel {
  const tier = tierLabel(record);
  const refuted = refutationLabel(record);
  if (!refuted) return tier;
  return { ...tier, short: `${tier.short} · Refuted`, long: `${tier.long} · ${sentence(refuted)}` };
}

export type HandoffKind = "open-questions" | "edited-since" | "past-review" | "drafted" | "confirmed" | "unchecked";

export interface HandoffHint {
  kind: HandoffKind;
  text: string;
}

/** Where a concept sits in the librarian -> curator -> docent loop, as a single
 *  phrase computed from its record (never stored) - the "handoff" the two
 *  plugins share so a reader sees the same words whichever surfaces it. Ordered
 *  by what most wants a curator's attention; a retired concept has no handoff. */
export function handoffLabel(
  record: Pick<
    TrustRecord,
    | "status"
    | "hasOpenQuestions"
    | "refutations"
    | "editedSinceConfirmed"
    | "pastReview"
    | "generatedBy"
    | "humanConfirmed"
    | "confirmedBy"
    | "confirmedAt"
    | "unchecked"
    | "editedSinceChecked"
  >
): HandoffHint | null {
  if (record.status === "deprecated") return null;
  if (record.hasOpenQuestions) {
    // Beside a person's refutation, the question may be that person's for the
    // librarian or the librarian's for them, and the record does not say which.
    const known = !record.refutations.some((e) => e.byPerson);
    const text = record.humanConfirmed
      ? `Reopened - a question waits${known ? " for the curator" : ""}`
      : `Has open questions${known ? " - for the curator" : ""}`;
    return { kind: "open-questions", text };
  }
  if (record.editedSinceConfirmed === true) return { kind: "edited-since", text: "Edited since a person last confirmed it" };
  if (record.pastReview) return { kind: "past-review", text: "Past its review date" };
  if (record.status === "draft" && record.generatedBy === "process:ktl-librarian") {
    return { kind: "drafted", text: "Drafted by the librarian - awaiting a curator" };
  }
  if (record.humanConfirmed && record.confirmedBy) {
    const who = record.confirmedBy.replace(/^human:/, "");
    return { kind: "confirmed", text: record.confirmedAt ? `Confirmed by ${who} on ${record.confirmedAt}` : `Confirmed by ${who}` };
  }
  if (record.unchecked) {
    const what = record.editedSinceChecked ? "Edited since automation last checked it" : "Not yet checked";
    return { kind: "unchecked", text: `${what} - for the curator` };
  }
  return null;
}

/** The tooltip of a concept's badge: its tier's sentence, a refutation that
 *  stands, then its handoff hint. Where the tier and the hint both say that
 *  the concept is confirmed, or unchecked, the hint says more and takes the
 *  tier's place. */
export function badgeTooltip(record: TrustRecord): string {
  const tier = tierLabel(record);
  const hint = handoffLabel(record);
  const refuted = refutationLabel(record);
  const parts = hint?.kind === tier.tone ? [hint.text] : [tier.long, hint?.text];
  if (refuted) parts.splice(1, 0, sentence(refuted));
  return parts.filter((part) => part !== undefined).join(" · ");
}

/** Why a concept waits in the queue: a refutation that stands, and its handoff
 *  hint where that is a reason as well. A queued concept with neither is one
 *  that only automation has checked. */
export function queueReason(record: TrustRecord): string {
  const hint = handoffLabel(record);
  const refuted = refutationLabel(record);
  if (refuted) {
    const waits = hint?.kind === "open-questions" || hint?.kind === "edited-since" || hint?.kind === "past-review";
    return waits ? `${sentence(refuted)} · ${hint.text}` : sentence(refuted);
  }
  if (hint) return hint.text;
  return record.status === "draft" ? "A draft checked by automation only" : "Checked by automation only";
}
