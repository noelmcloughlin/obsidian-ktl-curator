// curator-view.ts - the "Curate" side panel: the read-only trust report
// (§5.3) and the one-concept-at-a-time review card (§6).
import { ItemView, TFile, type WorkspaceLeaf } from "obsidian";
import { toBundlePath } from "./bundle";
import { firstSentence, oneLine } from "./edits";
import type KtlCuratorPlugin from "./main";
import type { TrustRecord } from "./trust";
import { queueReason, refutationLabel, refutationLines } from "./trust-label";

export const KTL_CURATOR_VIEW_TYPE = "ktl-curator-view";

export const KTL_CURATOR_ICON = "ktl-trust-ladder-check";

// The trust ladder, drawn for a 16px ribbon: two rungs - a draft, then checked
// by automation - under the check mark a person puts on top. `addIcon` wants
// the content of a `0 0 100 100` SVG, so the 64-unit mark is scaled to fit, and
// `currentColor` lets the theme colour it. The full-colour mark is in .assets/.
export const KTL_CURATOR_ICON_SVG = `
<g transform="scale(1.5625)" fill="none" stroke="currentColor" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M19.75 27 V56"/>
  <path d="M44.25 27 V56"/>
  <path d="M19.75 36 H44.25"/>
  <path d="M19.75 47 H44.25"/>
  <path d="M20 16 L29.5 23.5 L49.5 6.5"/>
</g>`;

function labelFor(record: TrustRecord): string {
  const bits: string[] = [];
  if (record.status === "deprecated") {
    const successor = record.successorTitle ?? record.successor;
    bits.push(successor ? `retired - replaced by ${successor}` : "retired");
  } else {
    if (record.humanConfirmed) bits.push("confirmed by a person");
    else if (record.automationOnly) bits.push("checked by automation only");
    else if (record.unchecked) bits.push(record.editedSinceChecked ? "edited since automation last checked it" : "nobody has checked this yet");
    const refuted = refutationLabel(record);
    if (refuted) bits.push(refuted);
    if (record.status === "draft") bits.push(record.humanConfirmed ? "reopened" : "draft");
    if (record.pastReview) bits.push("past its review date");
    else if (record.dueSoon) bits.push("due soon");
    if (record.editedSinceConfirmed) bits.push("edited since confirmed");
    if (record.hasOpenQuestions) bits.push("has open questions");
  }
  if (record.cls === "unknown") bits.push("doesn't fit the vocabulary");
  return bits.join(" · ") || "no label yet";
}

interface ReviewState {
  path: string;
  root: string;
}

export class KtlCuratorView extends ItemView {
  plugin: KtlCuratorPlugin;
  private reviewing: ReviewState | null = null;
  /** The reviewed file's mtime when its card was last drawn. */
  private cardDrawnFor = 0;
  private bundleSelectorRoot: string | null = null;
  private openQuestionsCollapsed = false;
  /** The file lists that stand open, by their text. */
  private openLists = new Set<string>();

  constructor(leaf: WorkspaceLeaf, plugin: KtlCuratorPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() {
    return KTL_CURATOR_VIEW_TYPE;
  }
  getDisplayText() {
    return "Curate";
  }
  getIcon() {
    return KTL_CURATOR_ICON;
  }

  async onOpen() {
    this.render();
  }

  /** A change elsewhere in the bundle leaves an open dialog as it is, since a
   *  person may be typing in it. A change of the reviewed concept draws its
   *  card again, so that no verdict rests on old text. */
  onReportsUpdated() {
    const file = this.reviewing && this.app.vault.getAbstractFileByPath(this.reviewing.path);
    const same = file instanceof TFile && file.stat.mtime === this.cardDrawnFor;
    if (same && this.contentEl.querySelector(".ktl-dialog-host")?.hasChildNodes()) return;
    this.render();
  }

  private openFile(path: string) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file);
  }

  private render() {
    const c = this.contentEl;
    c.empty();
    c.addClass("ktl-curator");
    if (this.reviewing) this.renderReviewCard(c, this.reviewing);
    else this.renderReport(c);
  }

  // ---- Step 1: report ----

  private renderReport(c: HTMLElement) {
    const reports = this.plugin.getReports();
    if (reports.length === 0) {
      c.createDiv({
        cls: "ktl-empty",
        text: this.plugin.hasNoBundle()
          ? "This vault has no knowledge bundle: no knowledge_bundle folder with an index.md, and no LOKF header on the root index.md. Your notes are left alone. KTL Registrar's Insert the bundle's semantic header command, or the ktl-sidecar skill, creates a bundle; if the whole vault really is one, turn on Settings → Scope → Treat the vault root as the bundle."
          : "Nothing has been scanned yet.",
      });
      return;
    }

    let report = reports.find((r) => r.root === this.bundleSelectorRoot) ?? reports[0]!;
    if (reports.length > 1) {
      const selector = c.createDiv({ cls: "ktl-bundle-selector" });
      selector.createEl("label", { text: "Bundle: " });
      const select = selector.createEl("select");
      for (const r of reports) {
        const opt = select.createEl("option", { text: r.title, value: r.root });
        if (r.root === report.root) opt.selected = true;
      }
      select.addEventListener("change", () => {
        this.bundleSelectorRoot = select.value;
        this.render();
      });
    }

    c.createEl("h3", { text: report.title });

    if (report.ioIssues.length) {
      const box = c.createDiv({ cls: "ktl-io-issues" });
      for (const issue of report.ioIssues) box.createDiv({ cls: "ktl-io-issue", text: issue });
    }

    // Health chips - "a of N" visually dominant, the one number meant to rise.
    const health = c.createDiv({ cls: "ktl-health" });
    health.createDiv({
      cls: "ktl-chip ktl-chip-primary",
      text: `Confirmed by a person: ${report.health.humanConfirmed} of ${report.health.total}`,
    });
    const rest = health.createDiv({ cls: "ktl-health-rest" });
    rest.createSpan({ cls: "ktl-chip", text: `Automation only: ${report.health.automationOnly}` });
    rest.createSpan({ cls: "ktl-chip", text: `Nobody checked: ${report.health.unchecked}` });
    rest.createSpan({ cls: "ktl-chip", text: `Drafts: ${report.health.drafts}` });
    rest.createSpan({ cls: "ktl-chip", text: `Reopened: ${report.health.reopened}` });
    rest.createSpan({ cls: "ktl-chip", text: `Past review: ${report.health.pastReview}` });
    rest.createSpan({ cls: "ktl-chip", text: `Refuted: ${report.health.refuted}` });
    rest.createSpan({ cls: "ktl-chip", text: `Edited since confirmed: ${report.health.editedSinceConfirmed}` });
    rest.createSpan({ cls: "ktl-chip", text: `Retired: ${report.health.retired}` });

    // Active note, pinned.
    const activeInfo = this.plugin.getReportForActiveNote();
    if (activeInfo && activeInfo.report.root === report.root && activeInfo.record) {
      const box = c.createDiv({ cls: "ktl-active-note" });
      box.createEl("h4", { text: "Active note" });
      box.createDiv({ text: `${activeInfo.record.title} - ${labelFor(activeInfo.record)}` });
      const btn = box.createEl("button", { text: "Review this note" });
      btn.addEventListener("click", () => this.startReview(activeInfo.record!.path, report.root));
    }

    // Queue.
    c.createEl("h4", { text: "Worth ten minutes today" });
    if (report.queue.length === 0) {
      c.createDiv({ cls: "ktl-empty", text: "Nothing queued right now." });
    } else {
      const list = c.createDiv({ cls: "ktl-queue" });
      for (const record of report.queue) {
        const card = list.createDiv({ cls: "ktl-queue-card" });
        const titleEl = card.createDiv({ cls: "ktl-queue-title" });
        titleEl.createSpan({ text: `${record.title} ` });
        titleEl.createSpan({ cls: "ktl-queue-class", text: `(${record.type ?? "unknown"})` });
        titleEl.addEventListener("click", (evt) => {
          evt.stopPropagation();
          this.openFile(record.path);
        });
        card.createDiv({ cls: "ktl-queue-why", text: queueReason(record) });
        card.createDiv({ cls: "ktl-queue-source", text: record.source ? record.source : "no source recorded" });
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", `Review ${record.title}`);
        card.addEventListener("click", () => this.startReview(record.path, report.root));
        card.addEventListener("keydown", (evt) => {
          if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            this.startReview(record.path, report.root);
          }
        });
      }
      const goBtn = c.createEl("button", { cls: "ktl-go-button", text: "Go through these now" });
      goBtn.addEventListener("click", () => this.startReview(report.queue[0]!.path, report.root));
    }

    // Open questions the librarian left - collapsible, since a bundle
    // mid-refresh can have a lot of them and the queue above matters more.
    const oqHeader = c.createEl("h4", { cls: "ktl-collapsible", text: "" });
    const caret = oqHeader.createSpan({ cls: "ktl-caret", text: this.openQuestionsCollapsed ? "▸" : "▾" });
    oqHeader.createSpan({ text: ` Open questions the librarian left (${report.openQuestions.length})` });
    oqHeader.addEventListener("click", () => {
      this.openQuestionsCollapsed = !this.openQuestionsCollapsed;
      this.render();
    });
    void caret;
    if (!this.openQuestionsCollapsed) {
      if (report.openQuestions.length === 0) {
        c.createDiv({ cls: "ktl-empty", text: "None." });
      } else {
        const oqList = c.createDiv({ cls: "ktl-open-questions" });
        for (const oq of report.openQuestions) {
          const row = oqList.createDiv({ cls: "ktl-oq-row" });
          row.createSpan({ cls: "ktl-oq-title", text: `${oq.title}: ` });
          row.createSpan({ text: oq.text });
          row.addEventListener("click", () => this.openFile(oq.path));
        }
      }
    }

    // Feedback - never "none" when the file simply can't be seen (§10).
    c.createDiv({
      cls: "ktl-feedback",
      text:
        report.feedbackCount === null
          ? "Feedback file not reachable from this vault."
          : report.feedbackCount === 0
            ? "Feedback from readers: none."
            : `Feedback from readers: ${report.feedbackCount} ${report.feedbackCount === 1 ? "entry" : "entries"} waiting.`,
    });

    // Vocabulary fit.
    const vocab = c.createDiv({ cls: "ktl-vocab" });
    if (report.vocabularyIssues.length === 0) {
      vocab.setText("Vocabulary fit: fine.");
    } else {
      const types = [...new Set(report.vocabularyIssues.map((v) => v.message))].join("; ");
      vocab.setText(
        `Vocabulary fit: ${report.vocabularyIssues.length} concept(s) don't fit the known vocabulary (${types}). A domain vocabulary's classes belong under Settings → Type vocabulary.`
      );
    }

    // The files no count holds. The second line is in the report script's words,
    // so that a concept that lost its `type` still shows somewhere.
    this.renderFileList(c, report.root, "Markdown files whose frontmatter cannot be read", report.unreadable);
    this.renderFileList(c, report.root, "Markdown files with no type, which are not concepts", report.notConcepts);

    // What is still waiting behind the queue - not "every note not shown".
    c.createDiv({
      cls: "ktl-remaining",
      text: `${report.queueRemaining} more not yet checked. Run again anytime - every confirmation counts.`,
    });
  }

  /** A line with a count, which opens into the files it counts. None for an
   *  empty list. */
  private renderFileList(c: HTMLElement, root: string, text: string, paths: string[]) {
    if (paths.length === 0) return;
    const box = c.createEl("details", { cls: "ktl-file-list" });
    box.open = this.openLists.has(text);
    const summary = box.createEl("summary", { cls: "ktl-collapsible", text: `${text}: ${paths.length}` });
    // The click comes before the list opens or closes. The `toggle` event
    // comes too late when a refresh redraws the panel in between.
    summary.addEventListener("click", () => {
      if (box.open) this.openLists.delete(text);
      else this.openLists.add(text);
    });
    for (const path of paths) {
      const row = box.createDiv({ cls: "ktl-oq-row", text: toBundlePath(path, root) });
      row.addEventListener("click", () => this.openFile(path));
    }
  }

  private startReview(path: string, root: string) {
    this.reviewing = { path, root };
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile) this.plugin.recordCardOpened(file);
    this.render();
  }

  /** The command/hotkey entry into the review card, mirroring a queue-card
   *  click - so "Review next in queue" and "Review this note" go through the
   *  same flow (and its "look before you confirm" guard) as the panel. */
  reviewConcept(path: string, root: string): void {
    this.startReview(path, root);
  }

  private stopReview() {
    this.reviewing = null;
    this.render();
  }

  // ---- Step 2: review card ----

  private renderReviewCard(c: HTMLElement, state: ReviewState) {
    const file = this.app.vault.getAbstractFileByPath(state.path);
    if (!(file instanceof TFile)) {
      c.createDiv({ cls: "ktl-empty", text: "This note no longer exists." });
      const back = c.createEl("button", { text: "Back to report" });
      back.addEventListener("click", () => this.stopReview());
      return;
    }
    this.cardDrawnFor = file.stat.mtime;
    const cache = this.app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter ?? {};

    const toolbar = c.createDiv({ cls: "ktl-toolbar" });
    const back = toolbar.createEl("button", { text: "Back to report" });
    back.addEventListener("click", () => this.stopReview());

    // Looked up across every bundle's records, not just the top-`queueSize`
    // queue: the active note, or anything reached by "Review this note", is
    // very often not queued at all.
    const record = this.plugin.getRecord(state.path);
    if (!record) {
      c.createDiv({
        cls: "ktl-empty",
        text: "This note isn't a concept in a configured bundle, so there is nothing to record against it.",
      });
      return;
    }

    c.createEl("h3", { text: `${record.title} (${record.type ?? "unknown"})` });

    // 1. Source - every recorded one: `resource`, then each `sources[].resource`.
    c.createEl("h4", { text: "Source" });
    if (record.sources.length === 0) {
      c.createDiv({ cls: "ktl-empty", text: "No source recorded." });
    } else {
      for (const source of record.sources) {
        const resolution = this.plugin.resolveSource(source, state.root);
        const sourceBox = c.createDiv({ cls: "ktl-source" });
        sourceBox.createDiv({ cls: "ktl-source-path", text: resolution.displayPath });
        if (resolution.hint) {
          sourceBox.createDiv({ cls: "ktl-source-hint", text: `Opens the whole file - go to ${resolution.hint} yourself.` });
        }
        if (resolution.kind === "vault") {
          const openBtn = sourceBox.createEl("button", { text: "Open source" });
          openBtn.addEventListener("click", () => void this.plugin.openSourceSplit(resolution));
        } else {
          sourceBox.createDiv({ text: "This source is outside the vault - open it in your editor." });
          const copyBtn = sourceBox.createEl("button", { text: "Copy path" });
          copyBtn.addEventListener("click", () => void navigator.clipboard.writeText(resolution.displayPath));
        }
      }
    }

    // 2. Claim - the facts a source would contradict.
    c.createEl("h4", { text: "Claim" });
    const claim = c.createDiv({ cls: "ktl-claim" });
    const describeScalar = (v: unknown): string | null =>
      typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : null;
    const description = describeScalar(fm["description"]);
    if (description) claim.createDiv({ text: description });
    for (const key of ["endpoint", "http_method", "unit", "formula", "measures", "definition", "abbreviation"]) {
      const scalar = describeScalar(fm[key]);
      if (scalar !== null) claim.createDiv({ text: `${key}: ${scalar}` });
    }
    // Table/Dataset carry structured lists rather than scalars - a count is the
    // honest summary; the note itself has the detail.
    for (const key of ["fields", "distribution"]) {
      const value: unknown = fm[key];
      if (Array.isArray(value)) {
        const count = (value as unknown[]).length;
        claim.createDiv({ text: `${key}: ${count} entr${count === 1 ? "y" : "ies"}` });
      }
    }

    // 3. Current trust.
    c.createEl("h4", { text: "Current trust" });
    const trustBox = c.createDiv({ cls: "ktl-trust" });
    trustBox.createDiv({ text: labelFor(record) });
    for (const line of refutationLines(record)) trustBox.createDiv({ text: line });
    trustBox.createDiv({ text: `${record.reliedOnBy} other concept(s) rely on this.` });

    // 4. The question.
    c.createEl("h4", { cls: "ktl-question", text: "Does the source still say this?" });

    this.renderVerbs(c, file, record, state.root);
  }

  private renderVerbs(c: HTMLElement, file: TFile, record: TrustRecord, root: string) {
    const verbBar = c.createDiv({ cls: "ktl-verbs" });
    // One dialog host, emptied before each use, so pressing two verbs in a row
    // replaces the prompt instead of stacking a second one under it.
    const dialog = c.createDiv({ cls: "ktl-dialog-host" });

    const sendBackBtn = verbBar.createEl("button", { text: "Wrong - send back", cls: "ktl-verb ktl-verb-default" });
    const confirmBtn = verbBar.createEl("button", { text: "Confirm", cls: "ktl-verb" });
    const correctedBtn = verbBar.createEl("button", { text: "Wrong - I corrected it", cls: "ktl-verb" });
    const retireBtn = verbBar.createEl("button", { text: "Retire", cls: "ktl-verb" });
    const laterBtn = verbBar.createEl("button", { text: "Later", cls: "ktl-verb" });

    // The skill's default verb, so a person who just presses Enter sends back
    // rather than confirming something they haven't checked.
    sendBackBtn.focus();

    confirmBtn.addEventListener("click", () => void this.promptConfirm(dialog, file, record, root));
    sendBackBtn.addEventListener("click", () => this.promptSendBack(dialog, file, record, root));
    correctedBtn.addEventListener("click", () => this.promptCorrected(dialog, file, record, root));
    retireBtn.addEventListener("click", () => this.promptRetire(dialog, file, record, root));
    laterBtn.addEventListener("click", () => this.promptLater(dialog, file, root));

    if (!this.plugin.hasReviewedCard(file)) {
      correctedBtn.disabled = true;
      correctedBtn.setAttribute("aria-label", "Open and read this concept first, then correct it in the editor.");
    }
  }

  private async promptConfirm(dialog: HTMLElement, file: TFile, record: TrustRecord, root: string) {
    const staleAfter = await this.plugin.proposeStaleAfterFor(record, root, new Date().toISOString().slice(0, 10));
    dialog.empty();
    const box = dialog.createDiv({ cls: "ktl-confirm-dialog" });
    if (record.refutations.length > 0) {
      box.createDiv({ text: "A confirmation does not end a refutation, and the label then gives both. An edit of the concept ends it." });
    }
    box.createDiv({ text: `Next review proposed for ${staleAfter} - edit it if that's wrong.` });
    const input = box.createEl("input", { type: "date", value: staleAfter });

    // Never assume the open questions are answered: the section survives
    // unless the person says so.
    let openQuestionsAnswered = false;
    if (record.hasOpenQuestions) {
      box.createDiv({ text: "This concept has open questions. Are they answered?" });
      const choices = box.createDiv({ cls: "ktl-choice-row" });
      const yes = choices.createEl("button", { text: "Yes - remove them" });
      const no = choices.createEl("button", { text: "No - leave them", cls: "ktl-choice-selected" });
      const select = (answered: boolean) => {
        openQuestionsAnswered = answered;
        yes.toggleClass("ktl-choice-selected", answered);
        no.toggleClass("ktl-choice-selected", !answered);
      };
      yes.addEventListener("click", () => select(true));
      no.addEventListener("click", () => select(false));
    }

    const go = box.createEl("button", { text: "Confirm", cls: "mod-cta" });
    go.addEventListener("click", () => {
      go.disabled = true;
      void this.plugin.confirm(file, record, root, input.value || staleAfter, openQuestionsAnswered).then(() => this.stopReview());
    });
  }

  /** Asks for the note, and which of two things it says. That the concept is
   *  wrong is a refutation, recorded with the reason the person sees here: the
   *  note's first sentence, until they type their own. That it needs more
   *  refutes nothing (KTL's review-session.md). */
  private promptSendBack(dialog: HTMLElement, file: TFile, record: TrustRecord, root: string) {
    dialog.empty();
    const box = dialog.createDiv({ cls: "ktl-note-dialog" });
    box.createDiv({ text: "What did the source actually say? (plain prose, required)" });
    const textarea = box.createEl("textarea");
    box.createDiv({ text: "If the concept is wrong, the reason your refutation gives, in one sentence:" });
    const reason = box.createEl("input", { type: "text" });
    let typed = false;
    textarea.addEventListener("input", () => {
      if (!typed) reason.value = firstSentence(textarea.value);
    });
    reason.addEventListener("input", () => {
      typed = reason.value !== "";
    });
    const row = box.createDiv({ cls: "ktl-choice-row" });
    const wrong = row.createEl("button", { text: "It is wrong - refute it", cls: "mod-cta" });
    const more = row.createEl("button", { text: "It needs more - only ask" });
    const error = box.createDiv({ cls: "ktl-dialog-error" });
    error.hide();
    textarea.focus();
    const send = (refutes: boolean) => {
      const note = oneLine(textarea.value);
      if (!note) {
        error.setText("A note is required - the librarian needs to know what to re-derive.");
        error.show();
        return;
      }
      wrong.disabled = more.disabled = true;
      const said = refutes ? oneLine(reason.value) || firstSentence(note) : undefined;
      void this.plugin.sendBack(file, record, root, note, said).then(() => this.stopReview());
    };
    wrong.addEventListener("click", () => send(true));
    more.addEventListener("click", () => send(false));
  }

  /** §6.3's second guard on "corrected": the verb is only enabled once the
   *  card has been open, and if the file is unchanged since then it asks
   *  rather than silently recording a correction that was never made. */
  private promptCorrected(dialog: HTMLElement, file: TFile, record: TrustRecord, root: string) {
    const run = () => void this.plugin.corrected(file, record, root).then(() => this.stopReview());
    if (this.plugin.hasChangedSinceCardOpened(file)) {
      run();
      return;
    }
    dialog.empty();
    const box = dialog.createDiv({ cls: "ktl-note-dialog" });
    box.createDiv({ text: "The note hasn't changed - did you mean Confirm?" });
    const row = box.createDiv({ cls: "ktl-choice-row" });
    const confirmInstead = row.createEl("button", { text: "Confirm instead", cls: "mod-cta" });
    const anyway = row.createEl("button", { text: "Record the correction anyway" });
    confirmInstead.addEventListener("click", () => void this.promptConfirm(dialog, file, record, root));
    anyway.addEventListener("click", run);
  }

  /** Asks what replaced the concept, if anything, and why it is retired. The
   *  successor is one of the bundle's other concepts, not retired; its path
   *  goes under `superseded_by` and its link into the log line (SPEC 5.3). */
  private promptRetire(dialog: HTMLElement, file: TFile, record: TrustRecord, root: string) {
    dialog.empty();
    const box = dialog.createDiv({ cls: "ktl-note-dialog" });
    box.createDiv({ text: "What replaced it, if anything?" });
    const select = box.createEl("select");
    select.createEl("option", { text: "Nothing replaced it", value: "" });
    const candidates = this.plugin
      .getRecordsForRoot(root)
      .filter((r) => r.path !== record.path && r.status !== "deprecated")
      .sort((a, b) => a.title.localeCompare(b.title) || a.path.localeCompare(b.path));
    for (const r of candidates) select.createEl("option", { text: r.title, value: r.path });
    box.createDiv({ text: "Why is it retired? (one line, required)" });
    const input = box.createEl("input", { type: "text" });
    const go = box.createEl("button", { text: "Retire", cls: "mod-cta" });
    const error = box.createDiv({ cls: "ktl-dialog-error" });
    error.hide();
    input.focus();
    go.addEventListener("click", () => {
      const reason = input.value.trim();
      if (!reason) {
        error.setText("A one-line reason is required - it goes in the bundle's log.");
        error.show();
        return;
      }
      const successor = candidates.find((r) => r.path === select.value);
      go.disabled = true;
      void this.plugin.retire(file, record, root, reason, successor).then(() => this.stopReview());
    });
  }

  private promptLater(dialog: HTMLElement, file: TFile, root: string) {
    dialog.empty();
    const box = dialog.createDiv({ cls: "ktl-note-dialog" });
    box.createDiv({ text: "Come back to it on (optional):" });
    const input = box.createEl("input", { type: "date" });
    const go = box.createEl("button", { text: "Later", cls: "mod-cta" });
    go.addEventListener("click", () => {
      go.disabled = true;
      void this.plugin.later(file, root, input.value || undefined).then(() => this.stopReview());
    });
  }
}
