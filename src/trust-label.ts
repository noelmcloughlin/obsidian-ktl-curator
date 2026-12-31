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

/** A concept's trust tier as a label. A retired status takes precedence over
 *  the check tier, since a retired concept is out of the trust ladder. A draft
 *  status does so only while no person has confirmed the concept: once a
 *  person has, a question or a send-back that sets `status: draft` reopens it,
 *  which the handoff hint says, and the rung the confirmation earned stays. */
export function trustLabel(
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
    const text = record.humanConfirmed ? "Reopened - a question waits for the curator" : "Has open questions - for the curator";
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

/** The tooltip of a concept's badge: its label's sentence, then its handoff
 *  hint. Where both say that the concept is confirmed, or unchecked, the hint
 *  says more and stands alone. */
export function badgeTooltip(record: TrustRecord): string {
  const label = trustLabel(record);
  const hint = handoffLabel(record);
  if (!hint) return label.long;
  return hint.kind === label.tone ? hint.text : `${label.long} · ${hint.text}`;
}

/** Why a concept waits in the queue: its handoff hint. A queued concept with
 *  no hint is one that only automation has checked. */
export function queueReason(record: TrustRecord): string {
  const hint = handoffLabel(record);
  if (hint) return hint.text;
  return record.status === "draft" ? "A draft checked by automation only" : "Checked by automation only";
}
