/**
 * Plain-Node regression check for the pure modules CONTRIBUTING.md names - no
 * Obsidian runtime needed. Run with `npm run smoke-test`. Exits non-zero on
 * any failed expectation.
 *
 * Every one is import-free of Obsidian and takes already-parsed frontmatter
 * (plus, for trust.ts, a fixed `today`), so the only thing this harness adds is a
 * YAML parser (a devDependency; the plugin itself uses Obsidian's parseYaml)
 * and a walk of scripts/fixtures/curation-bundle/.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { load as loadYaml } from "js-yaml";
import {
  splitFrontmatter,
  normalizeBundleRoot,
  hiddenRootSegment,
  normalizeBundleRoots,
  resolveBundleRoot,
  bundleRootIndexPath,
  toBundlePath,
  toVaultPath,
  readBaseIri,
  parseCsv,
  joinCsv,
  isExcluded,
  mintExpectedId,
  resolveRelationTarget,
  isReserved,
  RELATION_FIELDS,
  HARDCODED_RELATION_FIELDS,
  classify,
  conceptType,
  splitSourceLocator,
  hasUrlScheme,
  dirOf,
  implicitBundleRoots,
  VISIBLE_BUNDLE_FOLDER,
  KNOWN_LOKF_TYPES,
  HARDCODED_LOKF_TYPES,
  SCHEMA_VERSION,
} from "../src/bundle";
import {
  buildTrustRecord,
  computeReliedOnBy,
  computeSuccessors,
  computeHealth,
  rankQueue,
  rankQueueAll,
  hasOpenQuestionsHeading,
  normalizeDate,
  monthsForClass,
  proposeStaleAfter,
  parseCurationPolicyTable,
  DEFAULT_STALE_GROUPS,
  type TrustRecord,
  type HeadingLine,
  type HealthCounts,
} from "../src/trust";
import { trustLabel, handoffLabel, badgeTooltip, queueReason, refutationLabel, refutationLines } from "../src/trust-label";
import { detectSuggestContext, withinFrontmatter, kindForKey } from "../src/suggest-context";
import {
  normalizeVerified,
  sha256Revision,
  applyConfirm,
  applyStaleAfter,
  applySendBack,
  applyCorrected,
  applyRetire,
  applyLater,
  appendOpenQuestion,
  deleteOpenQuestionsSection,
  upsertCurationLine,
  appendDeprecationLine,
  repeatedSendBackHint,
  parseCurationTally,
  readCurationTally,
  renderCurationPolicyTemplate,
  renderMissingPlaceholder,
  oneLine,
  firstSentence,
  quoteEvents,
} from "../src/edits";
import { DEFAULT_SETTINGS, mergeSavedSettings } from "../src/settings-model";
import { FIELD_ORDER, LOKF_FIELD_DOCS, resolveFieldDocs } from "../src/fields";
import lokfVocab from "../src/lokf-vocab.json";

let failures = 0;

function expect(name: string, condition: boolean, detail: string): boolean {
  if (condition) {
    console.log(`  ok - ${name}`);
  } else {
    failures++;
    console.error(`  FAIL - ${name}\n         ${detail}`);
  }
  return condition;
}

function section(name: string, fn: () => void): void {
  console.log(`\n${name}`);
  fn();
}

const TODAY = "2026-09-10";

// ---- bundle.ts ----

section("bundle.ts - bundle roots", () => {
  expect("normalizeBundleRoot trims/slashes", normalizeBundleRoot(" /knowledge/ ") === "knowledge", normalizeBundleRoot(" /knowledge/ "));
  expect("normalizeBundleRoot backslashes", normalizeBundleRoot(".\\knowledge") === "knowledge", normalizeBundleRoot(".\\knowledge"));
  expect("hiddenRootSegment finds dot folder", hiddenRootSegment(".lokf/knowledge") === ".lokf", String(hiddenRootSegment(".lokf/knowledge")));
  expect("hiddenRootSegment null for clean root", hiddenRootSegment("knowledge") === null, String(hiddenRootSegment("knowledge")));
  const j = (x: unknown) => JSON.stringify(x);
  expect("implicit: a root index.md carrying a header makes the whole vault the bundle", j(implicitBundleRoots(true, true, false)) === j([""]), j(implicitBundleRoots(true, true, false)));
  expect("implicit: knowledge_bundle/index.md in a plain notes vault becomes the root", j(implicitBundleRoots(false, true, false)) === j([VISIBLE_BUNDLE_FOLDER]), j(implicitBundleRoots(false, true, false)));
  expect("implicit: neither header nor folder is no bundle", j(implicitBundleRoots(false, false, false)) === j([]), j(implicitBundleRoots(false, false, false)));
  expect("implicit: break-glass reads that same vault as one whole-vault bundle", j(implicitBundleRoots(false, false, true)) === j([""]), j(implicitBundleRoots(false, false, true)));

  const roots = normalizeBundleRoots(["b", "a/nested", "a"]);
  expect("normalizeBundleRoots sorts longest-first", roots[0] === "a/nested", JSON.stringify(roots));

  expect("resolveBundleRoot: no roots is no bundle", resolveBundleRoot("foo/bar.md", []) === null, String(resolveBundleRoot("foo/bar.md", [])));
  expect("resolveBundleRoot: the explicit whole-vault root matches everything", resolveBundleRoot("foo/bar.md", [""]) === "", String(resolveBundleRoot("foo/bar.md", [""])));
  expect("resolveBundleRoot most specific match", resolveBundleRoot("a/nested/x.md", roots) === "a/nested", String(resolveBundleRoot("a/nested/x.md", roots)));
  expect("resolveBundleRoot outside every root", resolveBundleRoot("outside/x.md", ["a"]) === null, String(resolveBundleRoot("outside/x.md", ["a"])));

  expect("bundleRootIndexPath root", bundleRootIndexPath("knowledge") === "knowledge/index.md", bundleRootIndexPath("knowledge"));
  expect("bundleRootIndexPath implicit", bundleRootIndexPath("") === "index.md", bundleRootIndexPath(""));
  expect("toBundlePath strips root", toBundlePath("knowledge/services/a.md", "knowledge") === "services/a.md", toBundlePath("knowledge/services/a.md", "knowledge"));
  expect("toVaultPath re-adds root", toVaultPath("services/a.md", "knowledge") === "knowledge/services/a.md", toVaultPath("services/a.md", "knowledge"));

  expect("isReserved index.md", isReserved("knowledge/index.md") === "index", String(isReserved("knowledge/index.md")));
  expect("isReserved log.md", isReserved("knowledge/log.md") === "log", String(isReserved("knowledge/log.md")));
  expect("isReserved diataxis.md (Registrar-generated map, not a concept)", isReserved("knowledge/diataxis.md") === "diataxis", String(isReserved("knowledge/diataxis.md")));
  expect("isReserved concept", isReserved("knowledge/services/a.md") === null, String(isReserved("knowledge/services/a.md")));
});

section("bundle.ts - frontmatter / classify / relations", () => {
  const { hasFm, raw, body } = splitFrontmatter("---\ntype: Service\n---\nBody text.\n");
  expect("splitFrontmatter finds fm", hasFm && raw.includes("type: Service") && body.trim() === "Body text.", raw + "|" + body);

  expect("readBaseIri present", readBaseIri({ base_iri: "https://x.test/" }) === "https://x.test/", "");
  expect("readBaseIri absent", readBaseIri({}) === null, "");

  expect("classify known", classify("GlossaryTerm") === "known", classify("GlossaryTerm"));
  expect("classify normalizes spaces", classify("Attested Computation") === "known", classify("Attested Computation"));
  expect("classify unknown", classify("Workflow") === "unknown", classify("Workflow"));
  expect("known types come from the pinned schema (Role present)", KNOWN_LOKF_TYPES.includes("Role"), KNOWN_LOKF_TYPES.join(", "));
  expect("hard-coded baseline predates Role", !HARDCODED_LOKF_TYPES.includes("Role"), HARDCODED_LOKF_TYPES.join(", "));
  expect("manifest carries a schema version", SCHEMA_VERSION.length > 0, SCHEMA_VERSION);
  // A domain vocabulary's class is unknown by default and known once listed -
  // the Settings → Type vocabulary case for a bundle validated with --schema.
  const withDomain = [...KNOWN_LOKF_TYPES, "Module"];
  expect("classify domain class unknown by default", classify("Module") === "unknown", classify("Module"));
  expect("classify domain class known once listed", classify("Module", withDomain) === "known", classify("Module", withDomain));
  expect("classify listed vocabulary still normalizes spaces", classify("Attested Computation", withDomain) === "known", "");
  expect("classify core class still known with a custom list", classify("Reference", withDomain) === "known", "");

  expect(
    "mintExpectedId",
    mintExpectedId("services/orders api.md", "https://x.test/") === "https://x.test/services/orders%20api",
    mintExpectedId("services/orders api.md", "https://x.test/")
  );

  const internal = resolveRelationTarget("https://x.test/services/a", "https://x.test/");
  expect("resolveRelationTarget internal-iri", internal.kind === "internal-iri" && internal.resolvedPath === "services/a", JSON.stringify(internal));
  const relative = resolveRelationTarget("./services/a.md", "https://x.test/");
  expect("resolveRelationTarget internal-relative strips ./", relative.kind === "internal-relative" && relative.resolvedPath === "services/a.md", JSON.stringify(relative));
  const external = resolveRelationTarget("https://other.test/thing", "https://x.test/");
  expect("resolveRelationTarget external-iri", external.kind === "external-iri", JSON.stringify(external));
  const malformed = resolveRelationTarget(undefined, "https://x.test/");
  expect("resolveRelationTarget malformed", malformed.kind === "malformed", JSON.stringify(malformed));
  expect("resolveRelationTarget describes a mapping by shape, never [object Object]", resolveRelationTarget({}, null).raw === "<a mapping>", resolveRelationTarget({}, null).raw);
});

section("bundle.ts - a Markdown file with no type is not a concept", () => {
  const reads = (what: string, frontmatter: Record<string, unknown>, want: string | null) =>
    expect(`${what} ${want === null ? "makes no concept" : "makes a concept"}`, conceptType(frontmatter) === want, String(conceptType(frontmatter)));
  reads("a class", { type: "Service" }, "Service");
  reads("a class with spaces around it", { type: " Service " }, "Service");
  reads("a number in quotes", { type: "42" }, "42");
  reads("no frontmatter", {}, null);
  reads("frontmatter without the key", { title: "Orders API", verified: [{ by: "human:alice", at: "2026-01-15" }] }, null);
  reads("an empty type", { type: "" }, null);
  reads("a blank type", { type: "  " }, null);
  reads("a null type", { type: null }, null);
  reads("a list", { type: ["Service"] }, null);
  reads("a mapping", { type: { name: "Service" } }, null);
  reads("a number", { type: 42 }, null);
  reads("a boolean", { type: true }, null);
});

section("bundle.ts - source locators (§6.2)", () => {
  const cases: [string, string, string | null][] = [
    ["services/orders/openapi.yaml", "services/orders/openapi.yaml", null],
    ["src/main.ts:42", "src/main.ts", ":42"],
    ["src/main.ts:42-60", "src/main.ts", ":42-60"],
    ["docs/guide.md#install", "docs/guide.md", "#install"],
    ["src/main.ts:42#anchor", "src/main.ts", ":42#anchor"],
    // The scheme colon must never be mistaken for a line number.
    ["https://acme.example/spec", "https://acme.example/spec", null],
  ];
  for (const [input, path, hint] of cases) {
    const got = splitSourceLocator(input);
    expect(`splitSourceLocator("${input}")`, got.path === path && got.hint === hint, JSON.stringify(got));
  }
  expect("hasUrlScheme spots an absolute URL", hasUrlScheme("https://acme.example/spec"), "");
  expect("hasUrlScheme leaves a bare path alone", !hasUrlScheme("src/main.ts"), "");
  expect("dirOf finds the folder", dirOf("a/b/c.md") === "a/b", dirOf("a/b/c.md"));
  expect("dirOf is empty at the root", dirOf("c.md") === "", dirOf("c.md"));
});

// ---- trust.ts against the fixture bundle ----

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const FIXTURE_ROOT = join(__dirname, "fixtures", "curation-bundle", "knowledge");
// Copied from knowledge-trust-ladder's tests/conformance/reader (the .lokf/knowledge
// bundle as knowledge/, plus feedback.md and expected.json). Re-copy it when
// that fixture changes.
const CONFORMANCE_DIR = join(__dirname, "fixtures", "conformance-reader");

function walkMarkdown(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.endsWith(".md")) out.push(full);
  }
  return out;
}

function parseFixture(content: string): { data: Record<string, unknown>; body: string } {
  const { hasFm, raw, body } = splitFrontmatter(content);
  const parsed = hasFm ? loadYaml(raw) : null;
  return { data: parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {}, body };
}

/** Minimal heading extractor for the fixture bodies: matches Obsidian's
 *  metadataCache.headings shape closely enough for hasOpenQuestionsHeading. */
function extractHeadings(body: string): HeadingLine[] {
  const out: HeadingLine[] = [];
  for (const line of body.split("\n")) {
    const m = line.match(/^(#{1,6})\s+(.*\S)\s*$/);
    if (m) out.push({ level: m[1]!.length, heading: m[2]! });
  }
  return out;
}

/** Reads a fixture bundle at `<dir>/knowledge/` the way the plugin does: one
 *  record per concept, the files that are none apart, then the two second
 *  passes (reliance, successors). */
function loadBundle(dir: string, today: string): { records: TrustRecord[]; notConcepts: string[]; frontmatterByPath: Map<string, Record<string, unknown>>; bodyByPath: Map<string, string> } {
  const root = join(dir, "knowledge");
  const files = walkMarkdown(root);
  const baseIri = "https://example.test/knowledge/";
  const frontmatterByPath = new Map<string, Record<string, unknown>>();
  const bodyByPath = new Map<string, string>();
  const records: TrustRecord[] = [];
  const notConcepts: string[] = [];

  for (const full of files) {
    const rel = relative(dir, full).split(sep).join("/"); // "knowledge/..."
    if (isReserved(rel) !== null) continue;
    const content = readFileSync(full, "utf8");
    const { data, body } = parseFixture(content);
    if (conceptType(data) === null) {
      notConcepts.push(rel);
      continue;
    }
    frontmatterByPath.set(rel, data);
    bodyByPath.set(rel, body);
    const record = buildTrustRecord(
      {
        path: rel,
        bundleRoot: "knowledge",
        frontmatter: data,
        headings: extractHeadings(body),
        mintId: (p) => mintExpectedId(toBundlePath(p, "knowledge"), baseIri),
      },
      today
    );
    if (record.hasOpenQuestions) {
      const lines = body.split("\n");
      const idx = lines.findIndex((l) => l.trim() === "## Open questions");
      const bullet = lines.slice(idx + 1).find((l) => l.trim().startsWith("-"));
      record.firstOpenQuestion = bullet ? bullet.trim().replace(/^-\s*/, "") : null;
    }
    records.push(record);
  }

  const baseIriByRoot = new Map([["knowledge", baseIri]]);
  computeReliedOnBy(records, frontmatterByPath, baseIriByRoot);
  computeSuccessors(records, frontmatterByPath, baseIriByRoot);
  return { records, notConcepts, frontmatterByPath, bodyByPath };
}

function loadFixtureBundle() {
  return loadBundle(join(FIXTURE_ROOT, ".."), TODAY);
}

section("trust.ts - per-concept labels", () => {
  const { records } = loadFixtureBundle();
  const byPath = new Map(records.map((r) => [r.path, r]));
  const get = (name: string): TrustRecord => {
    const r = [...byPath.entries()].find(([p]) => p.endsWith(name))?.[1];
    if (!r) throw new Error(`fixture not found: ${name}`);
    return r;
  };

  expect("human-confirmed -> humanConfirmed", get("human-confirmed.md").humanConfirmed, "");
  expect("automation-only -> automationOnly, not humanConfirmed", get("automation-only.md").automationOnly && !get("automation-only.md").humanConfirmed, "");
  expect("unchecked -> unchecked", get("unchecked.md").unchecked, "");
  expect("orders-term -> draft with open questions", get("orders-term.md").status === "draft" && get("orders-term.md").hasOpenQuestions, "");
  expect("other-term -> draft without open questions", get("other-term.md").status === "draft" && !get("other-term.md").hasOpenQuestions, "");
  expect("edited-since-confirmed -> editedSinceConfirmed", get("edited-since-confirmed.md").editedSinceConfirmed === true, "");
  expect("past-review -> pastReview, not dueSoon", get("past-review.md").pastReview && !get("past-review.md").dueSoon, "");
  expect("due-soon -> dueSoon, not pastReview", get("due-soon.md").dueSoon && !get("due-soon.md").pastReview, "");
  expect("retired-service -> status deprecated", get("retired-service.md").status === "deprecated", "");
  expect("bare-verified -> normalized to humanConfirmed", get("bare-verified.md").humanConfirmed, "");
  expect("unknown-type -> cls unknown", get("unknown-type.md").cls === "unknown", "");
  expect("invalid-status -> invalidStatus flag, status stable fallback excluded", get("invalid-status.md").invalidStatus, "");
  expect(
    "mentions-open-questions -> hasOpenQuestions false (no substring match)",
    !get("mentions-open-questions.md").hasOpenQuestions,
    ""
  );
  expect("orders-term relied on by 4", get("orders-term.md").reliedOnBy === 4, String(get("orders-term.md").reliedOnBy));
});

section("trust.ts - health counts: the five rungs partition the bundle, exact numbers", () => {
  const { records } = loadFixtureBundle();
  const health = computeHealth(records);
  // Every number below is derived by hand from the fixture bundle, so a rule
  // change that silently shifts a count fails here rather than in a vault.
  const expected: HealthCounts = {
    total: 14, // every concept in the fixture, retired included
    // human-confirmed, past-review, due-soon, bare-verified; a concept edited
    // since its confirmation is counted under editedSinceConfirmed instead
    humanConfirmed: 4,
    automationOnly: 1, // automation-only
    // unchecked, orders-term, other-term, unknown-type, invalid-status,
    // mentions-open-questions, knowledge-curation
    unchecked: 7,
    drafts: 2, // orders-term, other-term: draft, no human event
    reopened: 0,
    pastReview: 1, // past-review
    refuted: 0,
    editedSinceConfirmed: 1, // edited-since-confirmed
    retired: 1, // retired-service
  };
  expect(
    "every count and the total match the fixture exactly",
    JSON.stringify(health) === JSON.stringify(expected),
    `got      ${JSON.stringify(health)}\n         expected ${JSON.stringify(expected)}`
  );
  expect(
    "confirmed, edited since, automation only, unchecked and retired add up to the total",
    health.humanConfirmed + health.editedSinceConfirmed + health.automationOnly + health.unchecked + health.retired === health.total,
    JSON.stringify(health)
  );

  // The other labels overlap the rungs: the same concept carries several at
  // once, so drafts and past review are not a breakdown of the total.
  const byPath = new Map(records.map((r) => [r.path, r]));
  const pastReviewRecord = [...byPath.values()].find((r) => r.path.endsWith("past-review.md"))!;
  expect(
    "one concept can be human-confirmed AND past its review date at once",
    pastReviewRecord.humanConfirmed && pastReviewRecord.pastReview,
    JSON.stringify(pastReviewRecord)
  );
  const draftUnchecked = [...byPath.values()].find((r) => r.path.endsWith("other-term.md"))!;
  expect(
    "and a draft nobody has checked is counted under both",
    draftUnchecked.status === "draft" && draftUnchecked.unchecked,
    JSON.stringify(draftUnchecked)
  );
});

section("trust.ts - dueSoonDays is honoured, not hardcoded", () => {
  const fm = { stale_after: "2026-10-05" }; // 25 days after the fixture "today"
  const build = (dueSoonDays: number) =>
    buildTrustRecord({ path: "x.md", bundleRoot: "", frontmatter: fm, headings: [], mintId: () => "x" }, TODAY, dueSoonDays);
  expect("inside a 30-day window it is due soon", build(30).dueSoon, "");
  expect("outside a 7-day window it is not", !build(7).dueSoon, "");
  expect("a narrower window never makes it past review", !build(7).pastReview, "");
});

section("trust.ts - a review date is past from its instant, and one that does not read is never fresh", () => {
  const at = (stale_after: unknown, now: string): TrustRecord =>
    buildTrustRecord({ path: "x.md", bundleRoot: "", frontmatter: { stale_after }, headings: [], mintId: () => "x" }, now);
  expect("a time later today is not yet past", !at("2026-09-10T10:00:00Z", "2026-09-10T09:00:00Z").pastReview, "");
  expect("a time later today is due soon", at("2026-09-10T10:00:00Z", "2026-09-10T09:00:00Z").dueSoon, "");
  expect("the same time an hour on is past", at("2026-09-10T10:00:00Z", "2026-09-10T11:00:00Z").pastReview, "");
  expect("an offset is converted to UTC first", at("2026-09-10T15:00:00+05:30", "2026-09-10T09:40:00Z").pastReview, "");
  expect("a bare date is its day at 00:00 UTC", at("2026-09-10", "2026-09-10T00:00:00Z").pastReview && !at("2026-09-11", "2026-09-10T23:59:59Z").pastReview, "");
  expect("a time with no offset does not read, so it is past", at("2026-09-10T10:00:00", TODAY).pastReview, "");
  expect("a day the calendar lacks is past, not rolled over", at("2026-02-30", TODAY).pastReview && !at("2026-02-30", TODAY).dueSoon, "");
  expect("words are past", at("next spring", TODAY).pastReview, "");
  expect("a null or empty value is no review date", !at(null, TODAY).pastReview && !at("", TODAY).pastReview && !at(undefined, TODAY).pastReview, "");
});

section("trust.ts - due-soon flips to past-review when today advances", () => {
  const { records } = loadFixtureBundle();
  const dueSoonRaw = records.find((r) => r.path.endsWith("due-soon.md"))!;
  const dueSoonFm = { stale_after: "2026-09-20" };
  const laterRecord = buildTrustRecord(
    { path: dueSoonRaw.path, bundleRoot: "knowledge", frontmatter: { ...dueSoonFm, verified: [{ by: "human:ada", at: "2026-01-01T05:00:00Z" }] }, headings: [], mintId: () => "x" },
    "2026-09-21"
  );
  expect("moving today past stale_after flips dueSoon -> pastReview", laterRecord.pastReview && !laterRecord.dueSoon, JSON.stringify(laterRecord));
});

section("trust.ts - the last edit is the later of generated.at and revised.at", () => {
  const build = (frontmatter: Record<string, unknown>): TrustRecord =>
    buildTrustRecord({ path: "knowledge/services/r.md", bundleRoot: "knowledge", frontmatter, headings: [], mintId: () => "x" }, TODAY);
  const verified = [{ by: "human:ada", at: "2026-01-15T05:00:00Z" }];
  const generated = { by: "process:ktl-librarian", at: "2026-01-01T05:00:00Z" };
  const revisedLater = build({ generated, revised: { at: "2026-02-01T05:00:00Z" }, verified });
  expect("a revised.at after the confirmation is an edit since", revisedLater.editedSinceConfirmed === true, JSON.stringify(revisedLater.editedSinceConfirmed));
  const revisedEarlier = build({ generated, revised: { at: "2026-01-10T05:00:00Z" }, verified });
  expect("a revised.at before the confirmation is not", revisedEarlier.editedSinceConfirmed === false, JSON.stringify(revisedEarlier.editedSinceConfirmed));
  const sameDay = build({ generated: { ...generated, at: "2026-01-15T14:00:00Z" }, verified: [{ by: "human:ada", at: "2026-01-15T10:00:00Z" }] });
  expect("two times are compared whole, never by day", sameDay.editedSinceConfirmed === true, "");
  expect("generatedAt stays the tie-break time", revisedLater.generatedAt === "2026-01-01T05:00:00.000Z", String(revisedLater.generatedAt));
  const reopened = build({ generated, verified, status: "draft" });
  const reopenedHealth = computeHealth([reopened]);
  expect("a draft a person confirmed is reopened, not a draft", reopenedHealth.reopened === 1 && reopenedHealth.drafts === 0 && reopenedHealth.humanConfirmed === 1, JSON.stringify(reopenedHealth));
});

section("trust.ts - the older timestamp, and times that do not read", () => {
  // trust-fields.md, parsing notes: "Missing generated" and "Only a current event sets the rung".
  const build = (frontmatter: Record<string, unknown>): TrustRecord =>
    buildTrustRecord(
      { path: "knowledge/services/t.md", bundleRoot: "knowledge", frontmatter: { verified: [{ by: "human:ada", at: "2026-01-15T05:00:00Z" }], ...frontmatter }, headings: [], mintId: () => "x" },
      TODAY
    );
  const reads = (name: string, want: "confirmed" | "edited since" | "nobody checked", frontmatter: Record<string, unknown>): void => {
    const r = build(frontmatter);
    const got = r.unchecked ? "nobody checked" : r.editedSinceConfirmed === true ? "edited since" : "confirmed";
    expect(name, got === want, `got ${got}`);
  };
  const by = "process:ktl-librarian";
  const before = "2026-01-01T05:00:00Z";
  const after = "2026-02-01T05:00:00Z";

  reads("no generated, a timestamp after the confirmation is an edit since", "edited since", { timestamp: after });
  reads("no generated, a timestamp before the confirmation is not", "confirmed", { timestamp: before });
  reads("a timestamp the parser made a Date reads the same", "edited since", { timestamp: new Date(after) });
  reads("a generated that is no mapping records nothing, so the timestamp is read", "edited since", { generated: [], timestamp: after });
  reads("a generated that is a plain date records nothing either", "confirmed", { generated: new Date(after) });
  reads("a timestamp that does not read counts as absent", "confirmed", { timestamp: "soon" });
  reads("an offset is converted to UTC before the two are compared", "confirmed", { timestamp: "2026-01-15T06:00:00+02:00" });
  reads("a bare date is its day at 00:00 UTC on both sides", "confirmed", { timestamp: "2026-01-15", verified: [{ by: "human:ada", at: "2026-01-15" }] });
  reads("beside a dated generated, a later timestamp is not read", "confirmed", { generated: { by, at: before }, timestamp: after });

  reads("beside a generated with no time, a later timestamp is not read and no check counts", "nobody checked", { generated: { by }, timestamp: after });
  reads("an earlier timestamp does not make the check count", "nobody checked", { generated: { by }, timestamp: before });
  reads("a generated.at that does not read lets no check count", "nobody checked", { generated: { by, at: "soon" } });
  reads("a revised with no time lets no check count", "nobody checked", { generated: { by, at: before }, revised: { by } });
  reads("a revised that is a list lets no check count, beside a timestamp that does not read", "nobody checked", { timestamp: "soon", revised: [{ by, at: before }] });
  for (const revised of [null, "", []]) reads(`an empty revised (${JSON.stringify(revised)}) records no edit`, "confirmed", { generated: { by, at: before }, revised });
  reads("a check with no time zone does not read, so it does not count", "nobody checked", { timestamp: "2026-02-01T05:00:00", verified: [{ by: "human:ada", at: "2026-01-15T05:00:00" }] });
  reads("a check with no time does not count", "nobody checked", { generated: { by, at: before }, verified: [{ by: "human:ada" }] });

  const undated = build({ generated: { by }, timestamp: after });
  expect("a check that does not count names nobody", undated.confirmedBy === null && undated.confirmedAt === null, JSON.stringify([undated.confirmedBy, undated.confirmedAt]));
  const byProcess = build({ generated: { by }, verified: [{ by: "process:ci", at: after }] });
  expect("automation's check does not count either", byProcess.unchecked && !byProcess.automationOnly, JSON.stringify(byProcess));
  const health = computeHealth([undated, byProcess]);
  expect("both are counted once, as unchecked", health.unchecked === 2 && health.humanConfirmed + health.editedSinceConfirmed + health.automationOnly === 0, JSON.stringify(health));
  expect("both wait in the queue", rankQueue([undated, byProcess], 5).length === 2, "");
});

section("trust.ts - a check counts only when its by names an actor", () => {
  // trust-fields.md, parsing notes: "An actor is <scheme>:<id> or <producer>/<version>, the whole value".
  const cases: [unknown, "a person" | "automation" | "nobody"][] = [
    ["human:ada", "a person"],
    ["process:ktl-librarian", "automation"],
    ["team:data", "automation"],
    ["ktl/0.80.0", "automation"],
    ["human:", "nobody"],
    ["human: ada", "nobody"],
    ["human:ada lovelace", "nobody"],
    ["ada", "nobody"],
    ["", "nobody"],
    [7, "nobody"],
  ];
  for (const [by, want] of cases) {
    const r = buildTrustRecord(
      { path: "knowledge/services/a.md", bundleRoot: "knowledge", frontmatter: { verified: [{ by, at: "2026-01-15T05:00:00Z" }] }, headings: [], mintId: () => "x" },
      TODAY
    );
    const got = r.humanConfirmed ? "a person" : r.automationOnly ? "automation" : "nobody";
    expect(`by ${JSON.stringify(by)} reads as ${want}`, got === want && r.unchecked === (want === "nobody"), `got ${got}`);
  }
});

section("trust.ts - automation's check counts only while it is not older than the last edit", () => {
  // trust-fields.md: "Checked by automation only" and "Nobody has checked this yet".
  const bot = (at: string) => ({ by: "process:ktl-librarian", at });
  const [before, edit, after] = ["2026-01-09T05:00:00Z", "2026-01-10T05:00:00Z", "2026-01-11T05:00:00Z"] as const;
  const build = (frontmatter: Record<string, unknown>): TrustRecord =>
    buildTrustRecord({ path: "knowledge/services/a.md", bundleRoot: "knowledge", frontmatter, headings: [], mintId: () => "x" }, TODAY);
  const reads = (name: string, want: "automation" | "edited since automation" | "nobody" | "edited since a person", frontmatter: Record<string, unknown>): void => {
    const r = build(frontmatter);
    const got = r.humanConfirmed ? (r.editedSinceConfirmed ? "edited since a person" : "a person") : r.automationOnly ? "automation" : r.editedSinceChecked ? "edited since automation" : "nobody";
    expect(name, got === want && r.unchecked === (want === "edited since automation" || want === "nobody"), `got ${got}`);
  };

  reads("a check older than the edit is of an earlier text", "edited since automation", { generated: bot(edit), verified: [bot(before)] });
  reads("a check at the instant of the edit counts", "automation", { generated: bot(edit), verified: [bot(edit)] });
  reads("a later check beside an older one counts", "automation", { generated: bot(edit), verified: [bot(before), bot(after)] });
  reads("a later revised.at ends the check too", "edited since automation", { generated: bot(before), revised: bot(after), verified: [bot(edit)] });
  reads("so does an older timestamp with no generated", "edited since automation", { timestamp: edit, verified: [bot(before)] });
  reads("with no edit recorded, every check counts", "automation", { verified: [bot(before)] });
  reads("with no check at all, there was none to end", "nobody", { generated: bot(edit) });
  reads("a person's older check keeps its own label beside automation's later one", "edited since a person", { generated: bot(edit), verified: [{ by: "human:ada", at: before }, bot(after)] });

  const ended = build({ generated: bot(edit), verified: [bot(before)] });
  const current = build({ generated: bot(edit), verified: [bot(after)] });
  const health = computeHealth([current, ended]);
  expect("it is counted as unchecked, not as automation only", health.unchecked === 1 && health.automationOnly === 1, JSON.stringify(health));
  expect("it comes before a concept automation checked as it stands", rankQueue([current, ended], 5)[0] === ended, "");
  expect("the tier says what became of the check", trustLabel(ended).tone === "unchecked" && trustLabel(ended).long === "Edited since automation last checked it", trustLabel(ended).long);
  expect("so does the handoff hint", handoffLabel(ended)?.text === "Edited since automation last checked it - for the curator", String(handoffLabel(ended)?.text));
});

section("trust.ts - a refutation stands until a later edit ends it", () => {
  const edited = { generated: { by: "process:ktl-librarian", at: "2026-02-10T10:00:00Z" } };
  const by = (actor: unknown, at?: unknown) => ({ by: actor, ...(at === undefined ? {} : { at }), reason: "Wrong." });
  const standing = (frontmatter: Record<string, unknown>) =>
    buildTrustRecord({ path: "c.md", bundleRoot: "", frontmatter: { type: "Reference", ...frontmatter }, headings: [], mintId: (p) => p }, TODAY).refutations;
  const count = (name: string, frontmatter: Record<string, unknown>, want: number) => {
    const got = standing(frontmatter);
    expect(name, got.length === want, JSON.stringify(got));
  };
  count("one later than the edit stands", { ...edited, refuted: [by("human:ada", "2026-02-11T10:00:00Z")] }, 1);
  count("one at the time of the edit stands", { ...edited, refuted: [by("human:ada", "2026-02-10T10:00:00Z")] }, 1);
  count("the edit ends an earlier one", { ...edited, refuted: [by("human:ada", "2026-02-10T09:59:59Z")] }, 0);
  count("the two times are compared as instants", { ...edited, refuted: [by("human:ada", "2026-02-10T10:30:00+02:00")] }, 0);
  count("a later revised ends it too", { ...edited, revised: { at: "2026-02-12T10:00:00Z" }, refuted: [by("human:ada", "2026-02-11T10:00:00Z")] }, 0);
  count("so does the older timestamp, with no generated", { timestamp: "2026-02-12T10:00:00Z", refuted: [by("human:ada", "2026-02-11T10:00:00Z")] }, 0);
  count("a later confirmation does not end it", { ...edited, refuted: [by("human:ada", "2026-02-11T10:00:00Z")], verified: [{ by: "human:bob", at: "2026-02-12" }] }, 1);
  count("one with no time stands", { ...edited, refuted: [by("human:ada")] }, 1);
  count("one whose time does not read stands", { ...edited, refuted: [by("human:ada", "soon")] }, 1);
  count("each one stands beside an edit whose time does not read", { generated: { by: "process:ktl-librarian", at: "soon" }, refuted: [by("human:ada", "2026-02-01")] }, 1);
  count("though another edit has a later one", { ...edited, revised: { at: "soon" }, refuted: [by("human:ada", "2026-02-01")] }, 1);
  count("one stands on a concept with no recorded edit", { refuted: [by("human:ada", "2026-02-01")] }, 1);
  count("a bare mapping is one event", { ...edited, refuted: by("human:ada", "2026-02-11") }, 1);
  count("an entry that is no mapping is none", { ...edited, refuted: ["human:ada", null, by("human:ada", "2026-02-11")] }, 1);
  count("an empty or blank key holds none", { ...edited, refuted: [] }, 0);
  count("a retired concept carries none", { ...edited, status: "deprecated", refuted: [by("human:ada", "2026-02-11")] }, 0);

  const persons = (["human:ada", "human:", "human:ada lovelace", "ada", "process:checker", undefined] as unknown[]).map((actor) => standing({ refuted: [by(actor, "2026-02-11")] })[0]?.byPerson);
  expect("only human: and an id is a person, and every event counts", JSON.stringify(persons) === "[true,false,false,false,false,false]", JSON.stringify(persons));
  const kept = standing({ ...edited, refuted: [{ by: "human:ada", at: new Date("2026-02-11T10:00:00Z"), reason: " The window is 30 days. " }, { at: "soon" }] });
  expect("an event keeps who, when and why", JSON.stringify(kept) === '[{"by":"human:ada","byPerson":true,"at":"2026-02-11T10:00:00.000Z","reason":"The window is 30 days."},{"by":null,"byPerson":false,"at":null,"reason":null}]', JSON.stringify(kept));
});

section("trust.ts - where a refutation puts a concept in the queue", () => {
  const generated = { by: "process:ktl-librarian", at: "2026-02-10T10:00:00Z" };
  const concept = (path: string, frontmatter: Record<string, unknown>, question = false) =>
    buildTrustRecord({ path, bundleRoot: "", frontmatter: { type: "Reference", generated, ...frontmatter }, headings: question ? [{ level: 2, heading: "Open questions" }] : [], mintId: (p) => p }, TODAY);
  const person = { refuted: [{ by: "human:ada", at: "2026-02-11" }] };
  const automation = { refuted: [{ by: "process:checker", at: "2026-02-11" }] };
  const confirmed = { verified: [{ by: "human:bob", at: "2026-02-12" }] };
  const asked = concept("m-asked.md", { status: "draft" }, true);
  const order = (...records: TrustRecord[]) => rankQueueAll(records).map((r) => r.path[0]).join(" ");
  expect("a refuted concept comes before an open question, though a person confirmed it", order(asked, concept("z.md", { ...confirmed, ...person })) === "z m", "");
  expect("so does a refuted draft with no question", order(asked, concept("z.md", { ...person, status: "draft" })) === "z m", "");
  expect("and a draft with a question that automation refuted", order(asked, concept("z.md", { ...automation, status: "draft" }, true)) === "z m", "");
  expect("and a refuted concept with a question that is no draft", order(asked, concept("z.md", { ...confirmed, ...person }, true)) === "z m", "");
  expect("one that a person sent back waits with the open questions", order(concept("z.md", { ...person, status: "draft" }, true), asked) === "m z", "");
  expect("unless it is past its review date as well", order(asked, concept("z.md", { ...person, status: "draft", stale_after: "2026-03-01" }, true)) === "z m", "");
  expect("a refutation that an edit ended puts it nowhere", order(concept("z.md", { ...confirmed, refuted: [{ by: "human:ada", at: "2026-02-09" }] })) === "", "");
  expect("a tie goes by the path, whatever order the scan gives", order(concept("b.md", {}), concept("c.md", {}), concept("a.md", {})) === "a b c", "");
});

section("trust.ts - a verified key with no events reads as unchecked", () => {
  // knowledge-report.sh and KTL's trust-fields.md count events, not the key.
  const build = (frontmatter: Record<string, unknown>): TrustRecord =>
    buildTrustRecord({ path: "knowledge/glossary/t.md", bundleRoot: "knowledge", frontmatter, headings: [], mintId: () => "x" }, TODAY);
  const empty = build({ verified: [] });
  expect("an empty verified list -> unchecked, not automationOnly", empty.unchecked && !empty.automationOnly, JSON.stringify(empty));
  const bare = build({ verified: null });
  expect("a bare verified key -> unchecked, not automationOnly", bare.unchecked && !bare.automationOnly, JSON.stringify(bare));
  const auto = build({ verified: [{ by: "process:ci", at: "2026-09-01T05:00:00Z" }] });
  expect("one process event -> automationOnly, not unchecked", auto.automationOnly && !auto.unchecked, JSON.stringify(auto));
});

section("trust.ts - ranked queue", () => {
  const { records } = loadFixtureBundle();
  const capped = rankQueue(records, 5);
  expect("queue respects the limit", capped.length === 5, String(capped.length));
  expect("queue excludes retired", !capped.some((r) => r.status === "deprecated"), JSON.stringify(capped.map((r) => r.path)));

  // Full ranking (no cap) to check group ordering independent of which
  // group-3/4 ties happen to survive a 5-item cap.
  const full = rankQueue(records, 100);
  const idx = (name: string) => full.findIndex((r) => r.path.endsWith(name));
  const pastReviewIdx = idx("past-review.md");
  const editedSinceIdx = idx("edited-since-confirmed.md");
  const draftWithOqIdx = idx("orders-term.md");
  const uncheckedIdx = idx("unchecked.md");
  const draftNoOqIdx = idx("other-term.md");
  expect(
    "group 1 (past review / edited since) outranks group 2 (draft+open questions) outranks group 3 (unchecked)",
    [pastReviewIdx, editedSinceIdx, draftWithOqIdx, uncheckedIdx].every((i) => i !== -1) &&
      pastReviewIdx < draftWithOqIdx &&
      editedSinceIdx < draftWithOqIdx &&
      draftWithOqIdx < uncheckedIdx,
    JSON.stringify(full.map((r) => r.path))
  );
  expect(
    "unreferenced draft-without-open-questions never outranks the relied-upon glossary term",
    draftWithOqIdx !== -1 && draftNoOqIdx !== -1 && draftWithOqIdx < draftNoOqIdx,
    JSON.stringify(full.map((r) => r.path))
  );
});

section("trust.ts - reliance counting across bundles and folders", () => {
  const baseA = "https://a.example/knowledge/";
  const baseB = "https://b.example/knowledge/";
  const fmByPath = new Map<string, Record<string, unknown>>([
    // Bundle A cites bundle B's minted IRI - it must count for B (§4).
    ["a/services/one.md", { type: "Service", dependsOn: [`${baseB}glossary/term`] }],
    // A bundle-root-relative target inside A.
    ["a/services/two.md", { type: "Service", dependsOn: ["glossary/local.md"] }],
    // A sibling-relative target: written as a bare filename next to the citer.
    ["a/glossary/three.md", { type: "GlossaryTerm", relatedTo: ["local"] }],
    // A stale target that names nothing must inflate nobody's count.
    ["a/services/four.md", { type: "Service", dependsOn: [`${baseA}services/ghost`] }],
    // The three relation fields the schema added after the first ten count
    // like the rest, and a concept naming one target through two fields
    // counts once.
    ["a/metrics/latency.md", { type: "Metric", measures: ["glossary/local.md"] }],
    ["a/roles/owner.md", { type: "Role", memberOf: [`${baseA}glossary/local`], holder: ["glossary/local.md"] }],
    // A retired concept counts for none and is counted for none.
    ["a/services/old.md", { type: "Service", status: "deprecated", dependsOn: ["glossary/local.md"] }],
    ["a/glossary/gone.md", { type: "GlossaryTerm", status: "deprecated" }],
    ["a/services/five.md", { type: "Service", dependsOn: ["glossary/gone.md"] }],
    ["a/glossary/local.md", { type: "GlossaryTerm" }],
    ["b/glossary/term.md", { type: "GlossaryTerm" }],
  ]);

  const mk = (path: string, root: string, baseIri: string) =>
    buildTrustRecord(
      {
        path,
        bundleRoot: root,
        frontmatter: fmByPath.get(path)!,
        headings: [],
        mintId: (p) => mintExpectedId(toBundlePath(p, root), baseIri),
      },
      TODAY
    );

  const records = [
    mk("a/services/one.md", "a", baseA),
    mk("a/services/two.md", "a", baseA),
    mk("a/glossary/three.md", "a", baseA),
    mk("a/services/four.md", "a", baseA),
    mk("a/metrics/latency.md", "a", baseA),
    mk("a/roles/owner.md", "a", baseA),
    mk("a/services/old.md", "a", baseA),
    mk("a/glossary/gone.md", "a", baseA),
    mk("a/services/five.md", "a", baseA),
    mk("a/glossary/local.md", "a", baseA),
    mk("b/glossary/term.md", "b", baseB),
  ];
  computeReliedOnBy(records, fmByPath, new Map([["a", baseA], ["b", baseB]]));
  const by = (name: string) => records.find((r) => r.path.endsWith(name))!;

  expect("a cross-bundle IRI counts for the TARGET bundle's concept", by("b/glossary/term.md").reliedOnBy === 1, String(by("b/glossary/term.md").reliedOnBy));
  expect(
    "bundle-root-relative and sibling-relative targets both resolve, measures, memberOf and holder count, a concept counts once through two fields, and a retired one not at all",
    by("a/glossary/local.md").reliedOnBy === 4,
    String(by("a/glossary/local.md").reliedOnBy)
  );
  expect(
    "a retired concept is counted for none",
    by("a/glossary/gone.md").reliedOnBy === 0 && by("a/services/old.md").reliedOnBy === 0,
    `${by("a/glossary/gone.md").reliedOnBy} ${by("a/services/old.md").reliedOnBy}`
  );
  expect("a target naming no concept counts for nobody", records.every((r) => !r.path.endsWith("ghost")), "");
  expect("the citing concepts themselves are relied on by nobody", by("a/services/one.md").reliedOnBy === 0, String(by("a/services/one.md").reliedOnBy));
});

section("trust.ts - a concept naming itself is not relied upon by itself", () => {
  const base = "https://x.example/k/";
  const fm = new Map<string, Record<string, unknown>>([["s/self.md", { type: "Service", relatedTo: [`${base}s/self`] }]]);
  const record = buildTrustRecord(
    { path: "s/self.md", bundleRoot: "", frontmatter: fm.get("s/self.md")!, headings: [], mintId: (p) => mintExpectedId(p, base) },
    TODAY
  );
  computeReliedOnBy([record], fm, new Map([["", base]]));
  expect("self-reference does not inflate reliedOnBy", record.reliedOnBy === 0, String(record.reliedOnBy));
});

section("trust.ts - what replaced a retired concept", () => {
  const base = "https://acme.example/knowledge/";
  const live = ["x/a.md", "x/b.md", "b.md", "y/b.md", "c.md", ".trash/c.md", "x/New.md", "x/my concept.md"];
  const successorOf = (frontmatter: Record<string, unknown>, root = "", path = "x/old.md"): string | null => {
    const fms = new Map<string, Record<string, unknown>>(live.map((p) => [`${root}${p}`, { type: "Dataset", title: p }]));
    fms.set(`${root}${path}`, { type: "Dataset", status: "deprecated", ...frontmatter });
    fms.set("elsewhere/only.md", { type: "Dataset" });
    const bundleRoot = root.replace(/\/$/, "");
    const records = [...fms].map(([p, fm]) => buildTrustRecord({ path: p, bundleRoot, frontmatter: fm, headings: [], mintId: (q) => mintExpectedId(toBundlePath(q, bundleRoot), base) }, TODAY));
    computeSuccessors(records, fms, new Map([[bundleRoot, base]]));
    return records.find((r) => r.path === `${root}${path}`)!.successor;
  };
  const cases: [value: unknown, want: string | null][] = [
    ["/x/a.md", "x/a.md"],
    ["b.md", "x/b.md"],
    ["./b.md", "x/b.md"],
    ["../y/b.md", "y/b.md"],
    ["c.md", "c.md"],
    ["/c.md", "c.md"],
    ["/b.md", "b.md"],
    ["New.md", "x/New.md"],
    ["new.md", null],
    ["my%20concept.md", "x/my concept.md"],
    ["b%2Emd?v=1#part", "x/b.md"],
    ["b.md#part", "x/b.md"],
    ["../../c.md", null],
    ["../.trash/c.md", null],
    ["b", null],
    ["//x/a.md", null],
    ["old.md", null],
    ["missing.md", null],
    [`${base}x/a`, "x/a.md"],
    ["https://other.example/x/a", null],
    [["missing.md", "/x/a.md"], "x/a.md"],
    [42, null],
    [null, null],
  ];
  for (const [value, want] of cases) {
    const got = successorOf({ superseded_by: value });
    expect(`superseded_by ${JSON.stringify(value)} names ${want ?? "nothing"}`, got === want, String(got));
  }
  const both = { superseded_by: "/x/a.md", isReplacedBy: [`${base}x/b`] };
  expect("superseded_by decides over isReplacedBy", successorOf(both) === "x/a.md", String(successorOf(both)));
  const stale = { superseded_by: "/x/gone.md", isReplacedBy: [`${base}x/b`] };
  expect("isReplacedBy counts when superseded_by names no concept", successorOf(stale) === "x/b.md", String(successorOf(stale)));
  expect("in a bundle that is a folder of the vault, the path is the bundle's", successorOf({ superseded_by: "/x/a.md" }, "kb/") === "x/a.md", String(successorOf({ superseded_by: "/x/a.md" }, "kb/")));
  expect("a path does not lead out of that bundle", successorOf({ superseded_by: "../../elsewhere/only.md" }, "kb/") === null, String(successorOf({ superseded_by: "../../elsewhere/only.md" }, "kb/")));
  expect("a concept at the bundle's root", successorOf({ superseded_by: "x/a.md" }, "", "old.md") === "x/a.md", String(successorOf({ superseded_by: "x/a.md" }, "", "old.md")));
  expect("a live concept has no successor", successorOf({ superseded_by: "/x/a.md", status: "stable" }) === null, "");
});

section("bundle.ts - the relation fields are the pinned schema's", () => {
  // The rule the skills repository's contract applies to knowledge-report.sh:
  // every slot the schema ranges over Concept, apart from `concepts` and `target`.
  const slots = (lokfVocab as { slots?: { name: string; range?: string }[] }).slots ?? [];
  const fromSchema = slots.filter((s) => s.range === "Concept" && s.name !== "concepts" && s.name !== "target").map((s) => s.name);
  expect("the manifest carries each slot's range (else re-run scripts/build-vocab.mjs)", slots.some((s) => s.range !== undefined), "no range on any slot");
  expect("RELATION_FIELDS is the schema's list", RELATION_FIELDS.join(",") === fromSchema.join(","), `code: ${RELATION_FIELDS.join(",")} | schema: ${fromSchema.join(",")}`);
  expect("the hard-coded fallback is the same list", HARDCODED_RELATION_FIELDS.join(",") === fromSchema.join(","), HARDCODED_RELATION_FIELDS.join(","));
  expect("measures, memberOf and holder are among them", ["measures", "memberOf", "holder"].every((f) => RELATION_FIELDS.includes(f)), RELATION_FIELDS.join(","));
});

section("trust.ts - every recorded source is captured, in order", () => {
  const record = buildTrustRecord(
    {
      path: "x.md",
      bundleRoot: "",
      frontmatter: {
        resource: "services/orders/openapi.yaml",
        sources: [{ resource: "docs/orders.md" }, { resource: "https://acme.example/spec" }, { title: "no resource here" }],
      },
      headings: [],
      mintId: () => "x",
    },
    TODAY
  );
  expect("resource comes first, then each sources[].resource", JSON.stringify(record.sources) === JSON.stringify(["services/orders/openapi.yaml", "docs/orders.md", "https://acme.example/spec"]), JSON.stringify(record.sources));
  expect("source stays the primary one", record.source === "services/orders/openapi.yaml", String(record.source));
  const noResource = buildTrustRecord(
    { path: "y.md", bundleRoot: "", frontmatter: { sources: [{ resource: "only/this.md" }] }, headings: [], mintId: () => "y" },
    TODAY
  );
  expect("falls back to sources[0].resource when there is no resource", noResource.source === "only/this.md", String(noResource.source));
});

section("trust.ts - queue cap vs. what is still waiting behind it", () => {
  const { records } = loadFixtureBundle();
  const all = rankQueueAll(records);
  const top = rankQueue(records, 3);
  expect("rankQueue is exactly the head of the full ranking", JSON.stringify(top.map((r) => r.path)) === JSON.stringify(all.slice(0, 3).map((r) => r.path)), "");
  expect("the remainder is what the report reports as 'more not yet checked'", all.length - top.length === all.length - 3, "");
  expect("retired concepts are in neither", !all.some((r) => r.status === "deprecated"), "");
});

section("trust.ts - stale_after proposal and policy table", () => {
  expect("monthsForClass default group", monthsForClass("Service", DEFAULT_STALE_GROUPS, new Map()) === 6, "");
  expect("monthsForClass fallback for unlisted class", monthsForClass("Nonsense", DEFAULT_STALE_GROUPS, new Map()) === 12, "");
  expect("proposeStaleAfter adds months", proposeStaleAfter("2026-09-08", 6) === "2027-03-08", proposeStaleAfter("2026-09-08", 6));

  const policyBody = readFileSync(join(FIXTURE_ROOT, "policies", "knowledge-curation.md"), "utf8");
  const { body } = splitFrontmatter(policyBody);
  const overrides = parseCurationPolicyTable(body);
  expect("policy override applies to matching class", overrides.get("service") === 3, JSON.stringify([...overrides]));
  expect("malformed row (no number of months) leaves no override", !overrides.has("policy"), JSON.stringify([...overrides]));

  // A row naming a domain vocabulary's class is honoured only once that class is
  // in the vocabulary handed in - the Settings → Type vocabulary list.
  const domainRow = "| Module | 6 months |\n| Service | 3 months |";
  const defaultVocab = parseCurationPolicyTable(domainRow);
  const domainVocab = parseCurationPolicyTable(domainRow, [...KNOWN_LOKF_TYPES, "Module"]);
  expect("policy row for an unlisted domain class is ignored", !defaultVocab.has("module") && defaultVocab.get("service") === 3, JSON.stringify([...defaultVocab]));
  expect("policy row for a listed domain class overrides", domainVocab.get("module") === 6, JSON.stringify([...domainVocab]));
  expect("listed domain class then gets its interval", monthsForClass("Module", DEFAULT_STALE_GROUPS, domainVocab) === 6, "");
  expect("unlisted domain class keeps the 12-month fallback", monthsForClass("Module", DEFAULT_STALE_GROUPS, defaultVocab) === 12, "");

  // A policy table is prose a person writes, so the plural forms English
  // actually uses must bind - including the two the class names don't prefix.
  const prose = parseCurationPolicyTable(
    [
      "| Glossary terms, explanations | 24 months |",
      "| Services, datasets, tables, metrics, attested computations | 6 months |",
      "| Policies, playbooks, tutorials, references, documents, people, organizations | 12 months |",
      "| Roles | 9 months |",
    ].join("\n")
  );
  expect("a spaced class name binds (GlossaryTerm <- 'Glossary terms')", prose.get("glossaryterm") === 24, JSON.stringify([...prose]));
  expect("and AttestedComputation <- 'attested computations'", prose.get("attestedcomputation") === 6, JSON.stringify([...prose]));
  expect("an -ies plural binds (Policy <- 'Policies')", prose.get("policy") === 12, JSON.stringify([...prose]));
  expect("an irregular plural binds (Person <- 'people')", prose.get("person") === 12, JSON.stringify([...prose]));
  expect("a regular plural still binds (Role <- 'Roles')", prose.get("role") === 9, JSON.stringify([...prose]));
  expect("every class named across those rows is bound", prose.size === 15, JSON.stringify([...prose.keys()]));

  const unrelated = parseCurationPolicyTable("| Anything else | 5 months |");
  expect("a row naming no class binds nothing", unrelated.size === 0, JSON.stringify([...unrelated]));
});

section("trust.ts - normalizeDate handles both Date and string", () => {
  expect("normalizeDate on Date object", normalizeDate(new Date("2026-09-10T00:00:00Z")) === "2026-09-10", String(normalizeDate(new Date("2026-09-10T00:00:00Z"))));
  expect("normalizeDate on plain string", normalizeDate("2026-09-10") === "2026-09-10", String(normalizeDate("2026-09-10")));
});

section("trust.ts - hasOpenQuestionsHeading exact match only", () => {
  expect("matches exact heading", hasOpenQuestionsHeading([{ level: 2, heading: "Open questions" }]), "");
  expect("ignores wrong level", !hasOpenQuestionsHeading([{ level: 3, heading: "Open questions" }]), "");
  expect("ignores different heading", !hasOpenQuestionsHeading([{ level: 2, heading: "Something about Open questions" }]), "");
});

// ---- edits.ts ----

const EXAMPLE_FM = {
  type: "Service",
  id: "https://acme.example/knowledge/services/orders-api",
  title: "Orders API",
  description: "REST API serving order data to the CLI and web UI.",
  resource: "services/orders/openapi.yaml",
  generated: { by: "process:ktl-librarian", at: "2026-09-01T05:00:00Z" },
  verified: [{ by: "process:ktl-librarian", at: "2026-09-07T05:00:00Z" }],
  status: "draft",
};

section("edits.ts - normalizeVerified", () => {
  expect("bare mapping -> one-element list", normalizeVerified({ by: "human:a", at: "x" }).length === 1, "");
  expect("absent -> empty list", normalizeVerified(undefined).length === 0, "");
  const list = normalizeVerified([{ by: "human:a", at: "x" }, { by: "human:b", at: "y" }]);
  expect("list passthrough preserves order", list[0]!.by === "human:a" && list[1]!.by === "human:b", JSON.stringify(list));
});

section("edits.ts - Confirm", () => {
  const fm = structuredClone(EXAMPLE_FM);
  const next = applyConfirm(fm, "ada-lovelace", "2026-09-08T14:00:00Z");
  const events = next["verified"] as { by: string; at: string }[];
  expect("prior event preserved byte-for-byte in order", events[0]!.by === "process:ktl-librarian" && events[0]!.at === "2026-09-07T05:00:00Z", JSON.stringify(events));
  expect("appends human event", events[1]!.by === "human:ada-lovelace" && events[1]!.at === "2026-09-08T14:00:00Z", JSON.stringify(events));
  expect("removes status: draft", !("status" in next), JSON.stringify(next));
  expect("never mutates the caller's object", (fm["verified"] as unknown[]).length === 1, "");
  const withStale = applyStaleAfter(next, "2027-03-08");
  expect("applyStaleAfter sets the accepted date", withStale["stale_after"] === "2027-03-08", "");
});

section("edits.ts - Wrong / send back", () => {
  const fm = structuredClone(EXAMPLE_FM);
  delete (fm as Record<string, unknown>)["status"];
  const next = applySendBack(fm, "ada", "2026-09-08T14:02:00Z");
  expect("sets status: draft even if absent", next["status"] === "draft", "");
  expect("touches nothing else", JSON.stringify({ ...next, status: undefined }) === JSON.stringify(fm), JSON.stringify(next));

  const at = "2026-09-08T14:02:00Z";
  const mine = { by: "human:ada", at, reason: "The window is 30 days." };
  const refuted = (held: unknown, reason: string | undefined = mine.reason) => applySendBack(held === undefined ? { ...fm } : { ...fm, refuted: held }, "ada", at, reason)["refuted"];
  const says = (name: string, got: unknown, want: unknown) => expect(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
  says("a reason records the person's refutation", refuted(undefined), [mine]);
  says("beside the draft", applySendBack({ ...fm }, "ada", at, mine.reason)["status"], "draft");
  const odd = [{ by: "human:grace", at: "soon", reason: "No.", ticket: 12 }, "see grace", { at: "2026-09-01" }];
  const held = structuredClone(odd);
  says("after every event the concept holds, each as written", refuted(held), [...odd, mine]);
  says("and the list it was given is not changed", held, odd);
  says("a bare mapping becomes the first of two", refuted(odd[0]), [odd[0], mine]);
  says("an empty key holds no event", refuted(null), [mine]);
  says("a note that asks for more leaves the key as it is", applySendBack({ ...fm, refuted: odd }, "ada", at)["refuted"], odd);
  says("and adds none", "refuted" in next, false);

  const record = buildTrustRecord(
    { path: "c.md", bundleRoot: "", frontmatter: applySendBack({ ...fm }, "ada", at, mine.reason), headings: [{ level: 2, heading: "Open questions" }], mintId: (p) => p },
    "2026-09-09T00:00:00Z"
  );
  says("its own report reads it", queueReason(record), "A person refuted this on 2026-09-08 · Has open questions");
});

section("edits.ts - the reason a note gives", () => {
  const says = (name: string, note: string, want: string) => expect(name, firstSentence(note) === want, JSON.stringify(firstSentence(note)));
  says("a note of one sentence", " The window is 30 days. ", "The window is 30 days.");
  says("with no full stop", "the window is 30 days", "the window is 30 days");
  says("the first of two sentences", "The window is 30 days. It was 14 until May.", "The window is 30 days.");
  says("a question is one", "Is it 30 days? The page says so.", "Is it 30 days?");
  says("a line break inside a sentence ends none", "The window\nis 30 days.\nIt was 14.", "The window is 30 days.");
  says("a number, a version or a section ends none", "See sec. 4 of v1.2.3: it says 30.5 days. It was 14.", "See sec. 4 of v1.2.3: it says 30.5 days.");
  says("nor does a web address", "https://example.org/a?b=c gives 30 days. It was 14.", "https://example.org/a?b=c gives 30 days.");
  says("text with no space after a sentence is kept whole", "期限は30日です。概念には14日とあります。", "期限は30日です。概念には14日とあります。");
  says("an empty note gives none", " \n ", "");
});

section("edits.ts - Wrong / corrected", () => {
  const fm = structuredClone(EXAMPLE_FM);
  const next = applyCorrected(fm, "ada-lovelace", "2026-09-08T14:05:00Z");
  const gen = next["generated"] as { by: string; at: string };
  expect("generated REPLACED, not appended", gen.by === "human:ada-lovelace" && gen.at === "2026-09-08T14:05:00Z", JSON.stringify(gen));
  const events = next["verified"] as { by: string; at: string }[];
  expect("verified event appended, prior preserved", events.length === 2 && events[0]!.by === "process:ktl-librarian", JSON.stringify(events));
  expect("status: draft removed", !("status" in next), "");
});

// What the real Obsidian 1.13.7 writes through processFrontMatter, line by line.
section("edits.ts - quoteEvents puts back the quotes Obsidian leaves out", () => {
  const quoted = (name: string, raw: string, want: string) => {
    const got = quoteEvents(raw);
    expect(name, got === want, JSON.stringify(got));
    expect(`${name}, and once is enough`, quoteEvents(got) === want, JSON.stringify(quoteEvents(got)));
  };
  quoted("the time of generated", "generated:\n  by: human:ada\n  at: 2026-09-08T14:00:00Z", 'generated:\n  by: human:ada\n  at: "2026-09-08T14:00:00Z"');
  quoted(
    "the time of each event of a list, whichever key comes first",
    "verified:\n  - by: human:ada\n    at: 2026-09-08T14:00:00Z\n  - at: 2026-09-09\n    by: human:bob",
    'verified:\n  - by: human:ada\n    at: "2026-09-08T14:00:00Z"\n  - at: "2026-09-09"\n    by: human:bob'
  );
  quoted("a reason", "refuted:\n  - by: human:ada\n    reason: The window is 30 days.", 'refuted:\n  - by: human:ada\n    reason: "The window is 30 days."');
  quoted("a reason YAML would read as a boolean", "refuted:\n  - reason: no", 'refuted:\n  - reason: "no"');
  quoted("a quote and a backslash in a reason", 'refuted:\n  - reason: The page says "30" in C:\\new.', 'refuted:\n  - reason: "The page says \\"30\\" in C:\\\\new."');
  quoted("with Windows line endings", "generated:\r\n  at: 2026-09-08\r", 'generated:\r\n  at: "2026-09-08"\r');

  const same = (name: string, raw: string) => quoted(name, raw, raw);
  same("a time and a reason in quotes stay", "refuted:\n  - at: \"2026-09-08T14:00:00Z\"\n    reason: 'The page says \"30\": not 14.'");
  same("a time that does not read stays", "generated:\n  at: soon");
  same("an empty time stays", "generated:\n  at:\n  by: human:ada");
  same("another date stays", "stale_after: 2026-09-08\ntimestamp: 2026-09-08T14:00:00Z");
  same("a reason outside refuted stays", "excluded:\n  - resource: a.md\n    reason: Out of date.");
  same("a comment stays one", "refuted:\n  - at: 2026-09-08 # a note\n    reason: Wrong. # a note");
  same("a block of text stays", "description: |-\n  The line\n\n  at: 2026-09-08\ntitle: T");
  same("a block of text under a list entry stays", "refuted:\n  - reason: |-\n      two\n      at: 2026-09-08\n    by: human:ada");
  quoted("the time after a block of text", "refuted:\n  - reason: >\n      two\n    at: 2026-09-08", 'refuted:\n  - reason: >\n      two\n    at: "2026-09-08"');
  quoted("a later key is not under refuted", "refuted:\n  - reason: No.\nexcluded:\n  - reason: No.", 'refuted:\n  - reason: "No."\nexcluded:\n  - reason: No.');
});

section("edits.ts - a note is one line", () => {
  const says = (name: string, text: string, want: string) => expect(name, oneLine(text) === want, JSON.stringify(oneLine(text)));
  says("line breaks, tabs and runs of spaces are one space", " The window\r\n\tis  30 days.\n", "The window is 30 days.");
  says("so are the line breaks a reader does not see", "The\u0085window\u2028is\u202930 days.", "The window is 30 days.");
  says("a control character is a space", "The window\u001b[31m is\u007f30 days.", "The window [31m is 30 days.");
  says("characters that no YAML reader takes are left out", "30\uffff days\ud800\u{10ffff}.", "30 days.");
  says("any other character stays", "Le café: 30 j 😀, 30\u200b d \"x\" \\d", "Le café: 30 j 😀, 30\u200b d \"x\" \\d");
  const typed = appendOpenQuestion("Body.\n", "ada", "2026-09-08", "Two things:\n- the path\n## the limit");
  expect("a note typed on several lines is one bullet", typed.endsWith("## Open questions\n\n- 2026-09-08, human:ada: Two things: - the path ## the limit\n"), typed);
});

section("edits.ts - revision on the person's event", () => {
  const pinned = { ...structuredClone(EXAMPLE_FM), verified: [{ by: "human:grace", at: "2026-09-01T10:00:00Z", revision: "sha256:abc", note: "kept" }] };
  const kept = normalizeVerified(pinned.verified);
  expect("normalizeVerified keeps revision and any other key", kept[0]!.revision === "sha256:abc" && kept[0]!["note"] === "kept", JSON.stringify(kept));

  const confirmed = applyConfirm(structuredClone(pinned), "ada", "2026-09-08T14:00:00Z", "sha256:def");
  const events = confirmed["verified"] as { by: string; at: string; revision?: string }[];
  expect("Confirm keeps an earlier event's revision", events[0]!.revision === "sha256:abc", JSON.stringify(events));
  expect("Confirm records the revision it is given", events[1]!.revision === "sha256:def", JSON.stringify(events));

  const unknown = applyConfirm(structuredClone(EXAMPLE_FM), "ada", "2026-09-08T14:00:00Z");
  const last = (unknown["verified"] as Record<string, unknown>[]).at(-1)!;
  expect("Confirm with no revision writes no revision key", !("revision" in last), JSON.stringify(last));

  const corrected = applyCorrected(structuredClone(EXAMPLE_FM), "ada", "2026-09-08T14:05:00Z", "sha256:def");
  const correctedLast = (corrected["verified"] as Record<string, unknown>[]).at(-1)!;
  expect("Corrected records the revision it is given", correctedLast["revision"] === "sha256:def", JSON.stringify(correctedLast));
});

// The digest of "abc" from FIPS 180-2, appendix B.1.
const abcRevision = await sha256Revision(new TextEncoder().encode("abc").buffer);
section("edits.ts - sha256Revision", () => {
  expect(
    "the digest is sha256: and lowercase hex",
    abcRevision === "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    abcRevision
  );
});

section("edits.ts - Retire", () => {
  const fm = structuredClone(EXAMPLE_FM);
  const next = applyRetire(fm);
  expect("only status changes", next["status"] === "deprecated" && next["title"] === fm["title"], JSON.stringify(next));
  const withSuccessor = applyRetire(fm, "services/orders-v2.md");
  expect("a named successor goes under superseded_by, as a path from the bundle's root", withSuccessor["superseded_by"] === "/services/orders-v2.md" && !("isReplacedBy" in withSuccessor), JSON.stringify(withSuccessor));
  const proposed = { ...fm, isReplacedBy: ["https://acme.example/knowledge/services/agent-guess"], superseded_by: "/services/agent-guess.md" };
  const replaced = applyRetire(proposed, "services/orders-v2.md");
  expect("it replaces a value already there, in either field", replaced["superseded_by"] === "/services/orders-v2.md" && !("isReplacedBy" in replaced), JSON.stringify(replaced));
  const cleared = applyRetire(proposed);
  expect("with no successor named, a value an agent proposed is removed from both fields", !("superseded_by" in cleared) && !("isReplacedBy" in cleared), JSON.stringify(cleared));
});

section("edits.ts - Later", () => {
  const fm = structuredClone(EXAMPLE_FM);
  delete (fm as Record<string, unknown>)["status"];
  const withDate = applyLater(fm, "2026-12-01");
  expect("Later sets status: draft and stale_after when a date is given", withDate["status"] === "draft" && withDate["stale_after"] === "2026-12-01", JSON.stringify(withDate));
  const withoutDate = applyLater(fm);
  expect("Later without a date leaves stale_after untouched", !("stale_after" in withoutDate), JSON.stringify(withoutDate));
});

section("edits.ts - Open questions section, created/appended/deleted, exact heading only", () => {
  // The exactness rule, checked on the paths that actually run: a body that
  // only *mentions* the phrase must be left completely alone by both edits.
  const prose = "We discuss Open questions in this section, at length.\n";
  expect("delete leaves a prose mention untouched", deleteOpenQuestionsSection(prose) === prose, deleteOpenQuestionsSection(prose));
  expect(
    "append creates a real heading rather than writing under the prose mention",
    appendOpenQuestion(prose, "ada", "2026-09-08", "note").includes("## Open questions"),
    appendOpenQuestion(prose, "ada", "2026-09-08", "note")
  );

  const created = appendOpenQuestion("Some body text.\n", "ada", "2026-09-08", "the endpoint moved to /v2/orders");
  expect("creates heading when absent", created.includes("## Open questions") && created.includes("- 2026-09-08, human:ada: the endpoint moved to /v2/orders"), created);

  const withSection = "Body.\n\n## Open questions\n\n- 2026-09-01, human:bob: first question\n";
  const appended = appendOpenQuestion(withSection, "ada", "2026-09-08", "second question");
  expect(
    "appends to an existing section, keeping the first bullet",
    appended.includes("first question") && appended.includes("- 2026-09-08, human:ada: second question"),
    appended
  );

  const deleted = deleteOpenQuestionsSection(withSection);
  expect("deletes the whole section", !deleted.includes("Open questions") && !deleted.includes("first question"), deleted);
});

section("edits.ts - log.md upsert", () => {
  let log = "";
  log = upsertCurationLine(log, "2026-09-08", "ada-lovelace", { confirmed: 4, sentBack: 1, corrected: 1, retired: 1 });
  expect("creates today's heading", log.includes("## 2026-09-08"), log);
  expect("writes the curation line", log.includes("* **Curation**: human:ada-lovelace confirmed 4, sent back 1, corrected 1, retired 1."), log);

  log = upsertCurationLine(log, "2026-09-08", "ada-lovelace", { confirmed: 5, sentBack: 1, corrected: 1, retired: 1 });
  const curationLines = log.split("\n").filter((l) => l.includes("**Curation**: human:ada-lovelace"));
  expect("updates in place rather than duplicating", curationLines.length === 1 && curationLines[0]!.includes("confirmed 5"), log);

  log = upsertCurationLine(log, "2026-09-08", "bob", { confirmed: 1, sentBack: 0, corrected: 0, retired: 0 });
  expect("a second curator the same day gets their own line", log.includes("human:bob confirmed 1"), log);

  log = upsertCurationLine(log, "2026-09-01", "ada-lovelace", { confirmed: 2, sentBack: 0, corrected: 0, retired: 0 });
  const headingIdxNew = log.indexOf("## 2026-09-08");
  const headingIdxOld = log.indexOf("## 2026-09-01");
  expect("newer date stays above older date (prepended)", headingIdxNew !== -1 && headingIdxOld !== -1 && headingIdxNew < headingIdxOld, log);

  // The log sits at the bundle's root, so a link in it is a bundle path (SPEC 5.3).
  log = appendDeprecationLine(log, "2026-09-08", "Legacy Orders Sync", "services/legacy-orders-sync.md", "replaced by the Orders API");
  expect(
    "deprecation line added under today's heading",
    log.includes("* **Deprecation**: [Legacy Orders Sync](services/legacy-orders-sync.md) retired - replaced by the Orders API."),
    log
  );

  // With a successor, the line links it after "replaced by" (SPEC 5.3).
  const linked = appendDeprecationLine("", "2026-09-08", "Old Export", "services/old-export.md", "the nightly copy stopped", {
    title: "Orders API",
    path: "services/orders-api.md",
  });
  expect(
    "a successor is linked after 'replaced by'",
    linked.includes("* **Deprecation**: [Old Export](services/old-export.md) retired - replaced by [Orders API](services/orders-api.md) - the nightly copy stopped."),
    linked
  );

  for (const [reason, end] of [
    ["the nightly copy stopped", "stopped."],
    ["The nightly copy stopped.", "stopped."],
    ["Who still reads it?", "it?"],
    ["the v2.1 export replaced it", "it."],
  ] as const) {
    const line = appendDeprecationLine("", "2026-09-08", "Old Export", "services/old-export.md", reason).split("\n").find((l) => l.startsWith("* "));
    expect(`the line ends once after the reason "${reason}"`, line === `* **Deprecation**: [Old Export](services/old-export.md) retired - ${reason.slice(0, reason.lastIndexOf(" "))} ${end}`, String(line));
  }
});

section("edits.ts - GUARDRAIL: no verb touches a key outside its own row of §6.3", () => {
  // The plan's guardrail, as a test: diff the frontmatter before and after
  // each verb and fail on any key the verb's table does not name. `type`,
  // relation fields, and everything else must survive untouched.
  const rich = {
    ...structuredClone(EXAMPLE_FM),
    dependsOn: ["https://acme.example/knowledge/datasets/orders-db"],
    isPartOf: ["https://acme.example/knowledge/services/platform"],
    tags: ["orders", "api"],
    endpoint: "https://api.acme.example/orders",
    stale_after: "2026-12-01",
  };

  const changedKeys = (before: Record<string, unknown>, after: Record<string, unknown>): string[] => {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])).sort();
  };

  const cases: { verb: string; run: (fm: Record<string, unknown>) => Record<string, unknown>; allowed: string[] }[] = [
    { verb: "Confirm", run: (fm) => applyStaleAfter(applyConfirm(fm, "ada", "2026-09-08T14:00:00Z"), "2027-03-08"), allowed: ["stale_after", "status", "verified"] },
    { verb: "Send back", run: (fm) => applySendBack(fm, "ada", "2026-09-08T14:00:00Z"), allowed: ["status"] },
    { verb: "Send back as wrong", run: (fm) => applySendBack(fm, "ada", "2026-09-08T14:00:00Z", "Wrong."), allowed: ["refuted", "status"] },
    { verb: "Corrected", run: (fm) => applyCorrected(fm, "ada", "2026-09-08T14:00:00Z"), allowed: ["generated", "status", "verified"] },
    { verb: "Retire", run: (fm) => applyRetire(fm), allowed: ["status"] },
    { verb: "Retire with a successor", run: (fm) => applyRetire(fm, "services/orders-v2.md"), allowed: ["status", "superseded_by"] },
    { verb: "Later", run: (fm) => applyLater(fm, "2026-12-24"), allowed: ["stale_after", "status"] },
  ];

  for (const { verb, run, allowed } of cases) {
    const before = structuredClone(rich);
    const after = run(structuredClone(rich));
    const touched = changedKeys(before, after);
    const forbidden = touched.filter((k) => !allowed.includes(k));
    expect(`${verb} changes only ${allowed.join("/")}`, forbidden.length === 0, `also changed: ${forbidden.join(", ")}`);
    expect(`${verb} leaves type and relation fields alone`, after["type"] === before["type"] && JSON.stringify(after["dependsOn"]) === JSON.stringify(before["dependsOn"]) && JSON.stringify(after["isPartOf"]) === JSON.stringify(before["isPartOf"]), JSON.stringify(after));
  }

  // Retire in particular must not disturb an existing stale_after or verified.
  const retired = applyRetire(structuredClone(rich));
  expect(
    "Retire leaves an existing stale_after and verified untouched",
    retired["stale_after"] === rich.stale_after && JSON.stringify(retired["verified"]) === JSON.stringify(rich.verified),
    JSON.stringify(retired)
  );
});

section("edits.ts - readCurationTally is bounded to today's own section", () => {
  const log = ["## 2026-09-10", "", "## 2026-09-08", "", "* **Curation**: human:ada confirmed 7, sent back 2, corrected 1, retired 0.", ""].join("\n");
  const today = readCurationTally(log, "2026-09-10", "ada");
  expect(
    "a line under an OLDER date is not read as today's running tally",
    JSON.stringify(today) === JSON.stringify({ confirmed: 0, sentBack: 0, corrected: 0, retired: 0 }),
    JSON.stringify(today)
  );
  const older = readCurationTally(log, "2026-09-08", "ada");
  expect("that day's own line is read back correctly", older.confirmed === 7 && older.sentBack === 2, JSON.stringify(older));
  expect("another curator's line is not read as mine", readCurationTally(log, "2026-09-08", "bob").confirmed === 0, "");
});

section("edits.ts - parseCurationTally round-trips upsertCurationLine's output", () => {
  const log = upsertCurationLine("", "2026-09-08", "ada", { confirmed: 4, sentBack: 1, corrected: 1, retired: 1 });
  const line = log.split("\n").find((l) => l.includes("**Curation**"))!;
  const parsed = parseCurationTally(line);
  expect("round-trips the four counts", JSON.stringify(parsed) === JSON.stringify({ confirmed: 4, sentBack: 1, corrected: 1, retired: 1 }), JSON.stringify(parsed));
  expect("unparseable line returns null", parseCurationTally("* not a curation line") === null, "");
});

section("edits.ts - repeated send-back hint", () => {
  const hint = repeatedSendBackHint(["the endpoint moved to v2", "the endpoint moved to v3 too", "unrelated note"]);
  expect("flags two notes sharing their first four words", hint !== null && hint.includes("2 similar send-backs"), String(hint));
  expect("no hint when nothing repeats", repeatedSendBackHint(["one thing", "another thing"]) === null, "");
});

// ---- trust-label.ts ----

section("trust-label.ts - the shared trust-tier vocabulary", () => {
  const label = (r: Pick<TrustRecord, "status" | "humanConfirmed" | "automationOnly">) => trustLabel({ editedSinceChecked: false, refutations: [], ...r });
  expect("a human-confirmed stable concept reads Confirmed", label({ status: "stable", humanConfirmed: true, automationOnly: false }).tone === "confirmed", "");
  expect("verified by automation only reads Automation", label({ status: "stable", humanConfirmed: false, automationOnly: true }).tone === "automation", "");
  expect("no verified key reads Unchecked", label({ status: "stable", humanConfirmed: false, automationOnly: false }).tone === "unchecked", "");
  expect("a draft nobody confirmed reads Draft", label({ status: "draft", humanConfirmed: false, automationOnly: true }).tone === "draft", "");
  expect("a confirmed concept a question reopened keeps Confirmed", label({ status: "draft", humanConfirmed: true, automationOnly: false }).tone === "confirmed", "");
  expect("a deprecated concept reads Retired", label({ status: "deprecated", humanConfirmed: true, automationOnly: false }).tone === "retired", "");
  const confirmed = label({ status: "stable", humanConfirmed: true, automationOnly: false });
  expect("a label carries a short form, a sentence, and an icon", !!confirmed.short && !!confirmed.long && !!confirmed.icon, JSON.stringify(confirmed));
});

section("trust.ts - buildTrustRecord carries the handoff fields", () => {
  const rec = buildTrustRecord(
    {
      path: "c.md",
      bundleRoot: "",
      frontmatter: {
        type: "Reference",
        verified: [{ by: "human:alice", at: "2026-01-15" }],
        generated: { by: "process:ktl-librarian", at: "2026-01-01" },
      },
      headings: [],
      mintId: (p) => p,
    },
    TODAY
  );
  expect("confirmedBy is the human actor", rec.confirmedBy === "human:alice", String(rec.confirmedBy));
  expect("confirmedAt is normalized to a date", rec.confirmedAt === "2026-01-15", String(rec.confirmedAt));
  expect("generatedBy is the producer", rec.generatedBy === "process:ktl-librarian", String(rec.generatedBy));
});

section("trust-label.ts - the handoff hint (whose turn in the loop)", () => {
  type H = Parameters<typeof handoffLabel>[0];
  const base: H = {
    status: "stable",
    hasOpenQuestions: false,
    refutations: [],
    editedSinceConfirmed: false,
    pastReview: false,
    generatedBy: null,
    humanConfirmed: false,
    confirmedBy: null,
    confirmedAt: null,
    unchecked: true,
    editedSinceChecked: false,
  };
  expect("open questions take priority - for the curator", handoffLabel({ ...base, hasOpenQuestions: true })?.kind === "open-questions", "");
  const reopened = handoffLabel({ ...base, status: "draft", hasOpenQuestions: true, unchecked: false, humanConfirmed: true, confirmedBy: "human:alice", confirmedAt: "2026-01-15" });
  expect("a confirmed concept with a question reads reopened", reopened?.kind === "open-questions" && reopened.text.startsWith("Reopened"), JSON.stringify(reopened));
  expect("edited since a confirmation is flagged", handoffLabel({ ...base, editedSinceConfirmed: true })?.kind === "edited-since", "");
  expect("past its review date is flagged", handoffLabel({ ...base, pastReview: true })?.kind === "past-review", "");
  expect("a librarian draft awaits a curator", handoffLabel({ ...base, status: "draft", unchecked: false, generatedBy: "process:ktl-librarian" })?.kind === "drafted", "");
  const c = handoffLabel({ ...base, unchecked: false, humanConfirmed: true, confirmedBy: "human:alice", confirmedAt: "2026-01-15" });
  expect("a confirmed concept names who and when", c?.kind === "confirmed" && c.text === "Confirmed by alice on 2026-01-15", JSON.stringify(c));
  expect("an unchecked concept is for the curator", handoffLabel(base)?.kind === "unchecked", "");
  expect("a retired concept has no handoff", handoffLabel({ ...base, status: "deprecated" }) === null, "");
});

section("trust-label.ts - the badge's tooltip", () => {
  const says = (name: string, frontmatter: Record<string, unknown>, want: string) => {
    const got = badgeTooltip(buildTrustRecord({ path: "c.md", bundleRoot: "", frontmatter: { type: "Reference", ...frontmatter }, headings: [], mintId: (p) => p }, TODAY));
    expect(name, got === want, got);
  };
  const checked = { verified: [{ by: "process:ktl-librarian", at: "2026-02-01" }] };
  const confirmed = { verified: [{ by: "human:ada", at: "2026-02-01" }] };
  says("a confirmed concept: who and when", confirmed, "Confirmed by ada on 2026-02-01");
  says("an unchecked concept: once", {}, "Not yet checked - for the curator");
  says("one edited since automation's check: once", { ...checked, generated: { by: "process:ktl-librarian", at: "2026-03-01" } }, "Edited since automation last checked it - for the curator");
  says("a draft nobody checked: both", { status: "draft" }, "Draft - not yet curated · Not yet checked - for the curator");
  says("a confirmed concept past its review date: both", { ...confirmed, stale_after: "2026-03-01" }, "Confirmed by a person · Past its review date");
  says("a concept with no hint: the label alone", checked, "Checked by automation only");
  says("a retired concept: the label alone", { ...confirmed, status: "deprecated" }, "Retired (deprecated)");
});

section("trust-label.ts - a refutation beside the tier", () => {
  const record = (frontmatter: Record<string, unknown>, question = false) =>
    buildTrustRecord({ path: "c.md", bundleRoot: "", frontmatter: { type: "Reference", ...frontmatter }, headings: question ? [{ level: 2, heading: "Open questions" }] : [], mintId: (p) => p }, TODAY);
  const says = (name: string, got: string | null, want: string | null) => expect(name, got === want, String(got));
  const ada = { by: "human:ada", at: "2026-02-11T10:00:00Z", reason: "The window is 30 days." };
  const checker = { by: "process:checker", at: "2026-02-15T10:00:00Z" };
  says("a person's comes before automation's, with its own day", refutationLabel(record({ refuted: [checker, ada] })), "a person refuted this on 2026-02-11");
  says("the day is the latest of its kind", refutationLabel(record({ refuted: [{ ...ada, at: "2026-02-20" }, ada, { by: "human:bob" }] })), "a person refuted this on 2026-02-20");
  says("with no time, no day", refutationLabel(record({ refuted: { by: "checker/1.0" } })), "automation refuted this");
  says("with none, no words", refutationLabel(record({})), null);

  const confirmed = { verified: [{ by: "human:bob", at: "2026-02-01" }] };
  const label = trustLabel(record({ ...confirmed, refuted: [ada] }));
  expect("the tier keeps its tone and icon", label.tone === "confirmed" && label.icon === "check-circle", JSON.stringify(label));
  says("the badge says both", label.short, "Confirmed · Refuted");
  says("and so does its sentence", label.long, "Confirmed by a person · A person refuted this on 2026-02-11");
  says("a retired concept is only retired", trustLabel(record({ ...confirmed, refuted: [ada], status: "deprecated" })).short, "Retired");

  says("the tooltip: who confirmed, then who refuted", badgeTooltip(record({ ...confirmed, refuted: [ada] })), "Confirmed by bob on 2026-02-01 · A person refuted this on 2026-02-11");
  says("the tooltip: the tier, the refutation, the hint", badgeTooltip(record({ ...confirmed, refuted: [ada], stale_after: "2026-03-01" })), "Confirmed by a person · A person refuted this on 2026-02-11 · Past its review date");
  says("the tooltip: with no hint", badgeTooltip(record({ verified: [{ by: "process:ktl-librarian", at: "2026-02-01" }], refuted: [checker] })), "Checked by automation only · Automation refuted this on 2026-02-15");

  says("the queue's reason is the refutation", queueReason(record({ ...confirmed, refuted: [ada] })), "A person refuted this on 2026-02-11");
  says("with another reason beside it", queueReason(record({ ...confirmed, refuted: [ada], stale_after: "2026-03-01" })), "A person refuted this on 2026-02-11 · Past its review date");
  says("a concept a person sent back", queueReason(record({ ...confirmed, refuted: [ada], status: "draft" }, true)), "A person refuted this on 2026-02-11 · Reopened - a question waits");
  says("one that automation refuted waits for the curator", queueReason(record({ refuted: [checker], status: "draft" }, true)), "Automation refuted this on 2026-02-15 · Has open questions - for the curator");

  const lines = refutationLines(record({ refuted: [ada, { by: "process:checker" }, { at: "2026-02-12", reason: "No." }] }));
  expect(
    "the review card quotes each one",
    JSON.stringify(lines) === JSON.stringify(['Refuted by ada on 2026-02-11: "The window is 30 days."', "Refuted by process:checker, with no time: no reason given", 'Refuted by an actor it does not name on 2026-02-12: "No."']),
    JSON.stringify(lines)
  );
});

section("trust-label.ts - why a concept waits in the queue", () => {
  const reason = (frontmatter: Record<string, unknown>): string =>
    queueReason(buildTrustRecord({ path: "c.md", bundleRoot: "", frontmatter: { type: "Reference", ...frontmatter }, headings: [], mintId: (p) => p }, TODAY));
  const checked = { verified: [{ by: "process:ktl-librarian", at: "2026-02-01" }] };
  const says = (name: string, got: string, want: string) => expect(name, got === want, got);
  says("one checked by automation only is not called a draft", reason(checked), "Checked by automation only");
  says("a draft checked by automation only is", reason({ ...checked, status: "draft" }), "A draft checked by automation only");
  says("any other state shows its handoff hint", reason({ ...checked, stale_after: "2026-03-01" }), "Past its review date");

  const queue = rankQueueAll([...loadFixtureBundle().records, ...loadBundle(CONFORMANCE_DIR, "2030-01-01").records]);
  const wrong = queue.filter((r) => /draft/i.test(queueReason(r)) && r.status !== "draft").map((r) => r.path);
  expect("no reason in either bundle's queue calls a concept a draft that is none", queue.length > 0 && wrong.length === 0, wrong.join(", "));
});

section("suggest-context.ts - frontmatter completion detection", () => {
  expect("status completes the lifecycle values", kindForKey("status") === "status", "");
  expect("by completes the actor", kindForKey("by") === "actor", "");
  expect("at and stale_after complete a date", kindForKey("at") === "date" && kindForKey("stale_after") === "date", "");
  expect("an unrelated key completes nothing", kindForKey("title") === null, "");

  const lines = ["---", "type: Reference", "status: dr", "verified:", "  - by: hu", "    at: 2026", "---", "body"];
  const read = (i: number) => lines[i] ?? "";
  expect("inside the frontmatter fence", withinFrontmatter(read, lines.length, 2), "expected true");
  expect("the body is outside the fence", !withinFrontmatter(read, lines.length, 7), "expected false");
  const status = detectSuggestContext(read, 2, read(2).length);
  expect("status value is detected with its query", status?.kind === "status" && status.query === "dr", JSON.stringify(status));
  const by = detectSuggestContext(read, 4, read(4).length);
  expect("a `- by:` list item detects the actor", by?.kind === "actor" && by.query === "hu", JSON.stringify(by));
  const at = detectSuggestContext(read, 5, read(5).length);
  expect("a nested `at:` detects a date", at?.kind === "date" && at.query === "2026", JSON.stringify(at));
  expect("a non-completable line yields nothing", detectSuggestContext(read, 1, read(1).length) === null, "expected null");

  // The fence check gates every completion, so its edges matter: a note with
  // no frontmatter at all, an unclosed block, and the fence lines themselves.
  const noFm = (i: number) => ["# Title", "prose"][i] ?? "";
  expect("a note with no frontmatter is never inside one", !withinFrontmatter(noFm, 2, 1), "");
  const unclosed = (i: number) => ["---", "type: Reference"][i] ?? "";
  expect("an unclosed block is not treated as frontmatter", !withinFrontmatter(unclosed, 2, 1), "");
  expect("the opening fence itself is not inside", !withinFrontmatter(read, lines.length, 0), "");
  expect("the closing fence is not inside", !withinFrontmatter(read, lines.length, 6), "");

  // Completing mid-value, not just at end of line: the query is what precedes
  // the cursor, and the replacement starts where that query does.
  const mid = detectSuggestContext(read, 2, "status: d".length);
  expect("the query stops at the cursor", mid?.query === "d" && mid.startCh === "status: ".length, JSON.stringify(mid));
  const empty = detectSuggestContext(read, 3, read(3).length);
  expect("a key with no value yet is not a value slot", empty === null, JSON.stringify(empty));
  const beforeColon = detectSuggestContext(read, 2, "stat".length);
  expect("a cursor still inside the key name completes nothing", beforeColon === null, JSON.stringify(beforeColon));
  const bareItem = detectSuggestContext((i) => ["  - draft"][i] ?? "", 0, 9);
  expect("a bare list item is not a key: value slot", bareItem === null, JSON.stringify(bareItem));
});

section("field reference - schema-sourced, drift-guarded, modal-sized", () => {
  const byName = new Map(LOKF_FIELD_DOCS.map((f) => [f.name, f.description]));
  for (const key of ["lokf_version", "base_iri", "type", "id", "genre", "status", "verified", "relations"]) {
    expect(`documents ${key}`, byName.has(key), `missing ${key}`);
  }
  const baseIri = byName.get("base_iri") ?? "";
  expect("base_iri is framed as an identifier that need not resolve", /identifier/i.test(baseIri) && /not a hyperlink|need not resolve/i.test(baseIri), baseIri);
  expect("every field doc carries a non-empty description", LOKF_FIELD_DOCS.every((f) => f.description.trim().length > 0), "empty description");

  // The description flows straight from the schema manifest, unchanged.
  const resolved = resolveFieldDocs([{ name: "title", description: "STRAIGHT FROM THE SCHEMA" }]);
  expect("the schema's description flows through unchanged", resolved.find((f) => f.name === "title")?.description === "STRAIGHT FROM THE SCHEMA", "schema description not used");
  expect("a FIELD_ORDER field the manifest doesn't describe is dropped", resolved.length === 1, "undescribed fields not dropped");

  // Drift guard: every surfaced field is a real, described schema slot.
  const manifestSlots = new Set(((lokfVocab as { slots?: { name: string }[] }).slots ?? []).map((s) => s.name));
  expect(
    "every FIELD_ORDER entry is a real schema slot",
    LOKF_FIELD_DOCS.length === FIELD_ORDER.length && LOKF_FIELD_DOCS.every((f) => manifestSlots.has(f.name)),
    "a FIELD_ORDER entry names a slot the schema doesn't have"
  );

  // Conciseness guard: schema descriptions must stay short enough for a one-row lookup.
  const longest = Math.max(...LOKF_FIELD_DOCS.map((f) => f.description.length));
  expect("every field description stays modal-sized (<= 400 chars)", longest <= 400, `longest description is ${longest} chars`);
});

// ---- edits.ts: the body and log write paths, at their awkward positions ----
//
// These transforms edit a file a person also edits by hand, so where exactly
// a bullet or a day's line lands is the behaviour that matters.

section("edits.ts - Open questions lands in the right place in an existing body", () => {
  const ask = (body: string) => appendOpenQuestion(body, "ada", "2026-09-14", "Does this still hold?");

  const noHeading = ask("# Overview\n\nSome prose.\n");
  expect("a body with no section gains one at the end", noHeading.trimEnd().endsWith("- 2026-09-14, human:ada: Does this still hold?"), noHeading);
  expect("and keeps the prose above it", noHeading.startsWith("# Overview\n\nSome prose."), noHeading);

  // The section is not always last: a bullet must not leak into whatever
  // heading follows it.
  const midBody = ask("## Open questions\n\n- 2026-09-01, human:bob: An older one.\n\n## Sources\n\n- somewhere\n");
  const lines = midBody.split("\n");
  const newIdx = lines.findIndex((l) => l.includes("Does this still hold?"));
  const sourcesIdx = lines.findIndex((l) => l.startsWith("## Sources"));
  expect("the new bullet goes inside the section", newIdx !== -1 && newIdx < sourcesIdx, midBody);
  expect("after the bullet already there", newIdx > lines.findIndex((l) => l.includes("An older one.")), midBody);
  expect("and the following heading survives", sourcesIdx !== -1 && midBody.includes("- somewhere"), midBody);

  const emptySection = ask("## Open questions\n");
  expect("an empty section gets a blank line before its first bullet", emptySection.includes("## Open questions\n\n- 2026-09-14"), JSON.stringify(emptySection));

  const twoAsks = appendOpenQuestion(ask("Body.\n"), "bob", "2026-09-15", "And this?");
  expect("two questions accumulate under one heading", twoAsks.split("## Open questions").length === 2 && twoAsks.includes("human:ada") && twoAsks.includes("human:bob"), twoAsks);
});

section("edits.ts - deleting the Open questions section leaves the rest intact", () => {
  expect("a body without the section is returned unchanged", deleteOpenQuestionsSection("# Overview\n\nProse.\n") === "# Overview\n\nProse.\n", "");

  const trailing = deleteOpenQuestionsSection("# Overview\n\nProse.\n\n## Open questions\n\n- 2026-09-14, human:ada: Why?\n");
  expect("a trailing section is removed", !trailing.includes("Open questions"), trailing);
  expect("and the prose above it is kept", trailing.includes("# Overview") && trailing.includes("Prose."), trailing);

  const middle = deleteOpenQuestionsSection("# Overview\n\n## Open questions\n\n- q\n\n## Sources\n\n- somewhere\n");
  expect("a section in the middle is removed", !middle.includes("Open questions") && !middle.includes("- q"), middle);
  expect("and what followed it survives", middle.includes("## Sources") && middle.includes("- somewhere"), middle);
  expect("separated by exactly one blank line (MD012)", middle.includes("# Overview\n\n## Sources"), JSON.stringify(middle));

  const only = deleteOpenQuestionsSection("## Open questions\n\n- q\n");
  expect("a body that was only the section becomes empty", only.trim() === "", JSON.stringify(only));
});

section("edits.ts - a day's line is filed newest-first among other days", () => {
  const withLater = upsertCurationLine("# Change Log\n\n## 2026-09-20\n\n* something\n", "2026-09-14", "ada", {
    confirmed: 1,
    sentBack: 0,
    corrected: 0,
    retired: 0,
  });
  const laterIdx = withLater.indexOf("## 2026-09-20");
  const todayIdx = withLater.indexOf("## 2026-09-14");
  expect("a later day already logged stays above today", laterIdx !== -1 && todayIdx > laterIdx, withLater);
  expect("and its own entry is untouched", withLater.includes("* something"), withLater);

  const withEarlier = upsertCurationLine("# Change Log\n\n## 2026-09-01\n\n* older\n", "2026-09-14", "ada", {
    confirmed: 1,
    sentBack: 0,
    corrected: 0,
    retired: 0,
  });
  expect("an earlier day is pushed below today", withEarlier.indexOf("## 2026-09-14") < withEarlier.indexOf("## 2026-09-01"), withEarlier);

  // Today's heading exists but holds another curator's line: this curator's
  // line is added to the same section, not a second heading.
  const shared = upsertCurationLine(
    "## 2026-09-14\n\n* **Curation**: human:bob confirmed 2, sent back 0, corrected 0, retired 0.\n",
    "2026-09-14",
    "ada",
    { confirmed: 1, sentBack: 0, corrected: 0, retired: 0 }
  );
  expect("one heading, two curators", shared.split("## 2026-09-14").length === 2 && shared.includes("human:bob") && shared.includes("human:ada"), shared);

  const withGaps = upsertCurationLine("", "2026-09-14", "ada", { confirmed: 0, sentBack: 1, corrected: 0, retired: 0, gapsRecorded: 1, repeatedSendBackNote: "- 3 similar send-backs; check the librarian's instructions." });
  expect("a single gap is worded in the singular", withGaps.includes("recorded 1 gap."), withGaps);
  expect("and the repeated send-back note rides along", withGaps.includes("3 similar send-backs"), withGaps);
  expect("the tally still reads back", readCurationTally(withGaps, "2026-09-14", "ada").sentBack === 1, withGaps);
});

section("bundle.ts - the small helpers the settings tab leans on", () => {
  expect("parseCsv trims, drops blanks", parseCsv(" Dataset ,, Table ,").join("|") === "Dataset|Table", parseCsv(" Dataset ,, Table ,").join("|"));
  expect("joinCsv round-trips through parseCsv", parseCsv(joinCsv(["Dataset", "Table"])).join("|") === "Dataset|Table", "");
  expect("an empty string yields no entries", parseCsv("   ").length === 0, String(parseCsv("   ").length));

  expect("isExcluded matches a folder and what is under it", isExcluded("notes/deep/x.md", ["notes"]) && isExcluded("notes", ["notes"]), "");
  expect("but not a folder that merely shares a prefix", !isExcluded("notestalgia/x.md", ["notes"]), "");
  expect("a blank exclude entry excludes nothing", !isExcluded("x.md", [""]), "");

  expect("readBaseIri ignores a non-string", readBaseIri({ base_iri: 42 }) === null && readBaseIri({ base_iri: "" }) === null, "");
});

// ---- settings-model.ts: the saved-data merge rule ----

section("settings-model.ts - mergeSavedSettings", () => {
  const fresh = mergeSavedSettings(null);
  expect("no saved data gives the defaults", fresh.queueSize === DEFAULT_SETTINGS.queueSize && fresh.knownTypes.includes("Role"), fresh.knownTypes.join());
  expect("undefined is treated as no saved data", mergeSavedSettings(undefined).queueSize === DEFAULT_SETTINGS.queueSize, "");

  const partial = mergeSavedSettings({ curatorId: "ada-lovelace", queueSize: 3 });
  expect("a saved value overrides its default", partial.curatorId === "ada-lovelace" && partial.queueSize === 3, JSON.stringify(partial));
  expect("an unsaved key keeps its default", partial.dueSoonDays === DEFAULT_SETTINGS.dueSoonDays, String(partial.dueSoonDays));

  const stray = mergeSavedSettings({ removedSetting: 1 }) as unknown as Record<string, unknown>;
  expect("a setting the plugin no longer has is dropped", stray["removedSetting"] === undefined, JSON.stringify(stray["removedSetting"]));

  // The upgrade rule, both ways round: an untouched list gains Role, an edited
  // one (a domain vocabulary's classes, typically) is left exactly as written.
  const untouched = mergeSavedSettings({ knownTypes: [...HARDCODED_LOKF_TYPES] });
  expect("a list still at the pre-schema default is refreshed", untouched.knownTypes.includes("Role"), untouched.knownTypes.join());

  const domain = [...KNOWN_LOKF_TYPES, "Module", "Programme"];
  const customised = mergeSavedSettings({ knownTypes: domain });
  expect("a domain-vocabulary list is preserved verbatim", customised.knownTypes.join() === domain.join(), customised.knownTypes.join());

  const shortened = mergeSavedSettings({ knownTypes: ["Dataset"] });
  expect("a deliberately narrowed list is preserved too", shortened.knownTypes.join() === "Dataset", shortened.knownTypes.join());

  const notAList = mergeSavedSettings({ knownTypes: "Dataset, Table" });
  expect("a non-array saved value is left as saved, not refreshed", (notAList.knownTypes as unknown) === "Dataset, Table", String(notAList.knownTypes));

  // The list feeds both consumers; this is the whole point of the setting.
  const listed = mergeSavedSettings({ knownTypes: domain });
  expect("the merged list makes a domain class known", classify("Module", listed.knownTypes) === "known", classify("Module", listed.knownTypes));
  expect("and lets the policy table set its interval", parseCurationPolicyTable("| Module | 6 months |", listed.knownTypes).get("module") === 6, "");
});

section("settings tab and settings model agree (drift guard)", () => {
  // The tab is Obsidian-bound, so it is read as text rather than imported: a
  // control key that is not a real setting, or a list-valued setting missing
  // from CSV_KEYS, silently half-works in the UI. Both are caught here.
  const tabSrc = readFileSync(join(__dirname, "..", "src", "settings.ts"), "utf8");
  const settingKeys = new Set(Object.keys(DEFAULT_SETTINGS));
  const controlKeys = [...tabSrc.matchAll(/\bkey:\s*"([^"]+)"/g)].map((m) => m[1]!);
  expect("the tab defines controls", controlKeys.length > 5, String(controlKeys.length));
  const unknown = controlKeys.filter((k) => !settingKeys.has(k));
  expect("every control key is a real setting", unknown.length === 0, unknown.join(", "));

  const csvBlock = tabSrc.match(/CSV_KEYS = new Set<SettingKey>\(\[([\s\S]*?)\]\)/);
  expect("CSV_KEYS is declared as a literal set", csvBlock !== null, "could not find CSV_KEYS");
  const csvKeys = new Set([...(csvBlock?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]!));
  const listSettings = Object.entries(DEFAULT_SETTINGS)
    .filter(([, v]) => Array.isArray(v))
    .map(([k]) => k);
  const missingFromCsv = listSettings.filter((k) => controlKeys.includes(k) && !csvKeys.has(k));
  expect("every list-valued setting the tab exposes is CSV-backed", missingFromCsv.length === 0, missingFromCsv.join(", "));
  const notALists = [...csvKeys].filter((k) => !listSettings.includes(k));
  expect("nothing scalar is treated as a CSV list", notALists.length === 0, notALists.join(", "));
});

section("CONTRIBUTING names the modules this suite actually covers (drift guard)", () => {
  // Which modules are import-free, and therefore testable here, is stated as
  // prose with nothing behind it - and went stale on 2026-09-14, when
  // settings-model.ts was added and the document still said three. The claim
  // is checked against this file's own imports instead.
  const suiteSrc = readFileSync(join(__dirname, "smoke-test.ts"), "utf8");
  const imported = new Set(
    [...suiteSrc.matchAll(/from "\.\.\/src\/([a-z-]+)"/g)].map((m) => m[1]!)
  );
  const contributing = readFileSync(join(__dirname, "..", "CONTRIBUTING.md"), "utf8");
  const runLine = contributing.split("\n").find((l) => l.includes("must pass their fixture checks")) ?? "";
  const claim = runLine.split("must pass")[0] ?? "";
  const listed = new Set([...claim.matchAll(/`([a-z-]+)\.ts`/g)].map((m) => m[1]!));
  expect("CONTRIBUTING names the modules under test", listed.size > 0, runLine.slice(0, 60));
  const undocumented = [...imported].filter((m) => !listed.has(m));
  expect("every module the suite tests is named in CONTRIBUTING", undocumented.length === 0, undocumented.join(", "));
  const notTested = [...listed].filter((m) => !imported.has(m));
  expect("every module CONTRIBUTING claims is tested is imported here", notTested.length === 0, notTested.join(", "));

  // CONTRIBUTING.md is a checklist, not a design log, and SECURITY.md is a
  // policy, not a threat model: each rule or surface is a line or two that
  // links to where its reasoning lives - a code comment, a workflow header,
  // a docs page. A word budget is the one signal every contributor, person
  // or agent, reliably reads. CONTRIBUTING sits between 700 and 850 across
  // the four LOKF repositories and 1000 is where one has started to become
  // a design log again; SECURITY sits between 450 and 800 and was 1,400 to
  // 1,900 before the skills repository's docs/threat-model.md took the
  // design, so 900 is its line. The siblings hold the same budgets.
  const budgets: Array<[string, number]> = [["CONTRIBUTING.md", 1000], ["SECURITY.md", 900]];
  for (const [file, budget] of budgets) {
    const words = readFileSync(join(__dirname, "..", file), "utf8").split(/\s+/).filter(Boolean).length;
    expect(
      `${file} is within its ${budget}-word budget (${words} words)`,
      words <= budget,
      "move the reasoning next to the code or workflow it explains, or into the skills repository's docs/, and link to it"
    );
  }
});

// ---- edits.ts: the two record templates the commands write ----
//
// Both write a concept into the bundle, so what matters is not the prose but
// that the result is a record this project's own tooling accepts: LOKF
// frontmatter the registrar would pass, and - for the policy - a table this
// plugin can read back.

section("edits.ts - the curation policy template is a valid, re-readable record", () => {
  const rendered = renderCurationPolicyTemplate("https://acme.example/knowledge/", "2026-09-14T09:00:00Z");
  const { hasFm, raw, body } = splitFrontmatter(rendered);
  expect("it carries frontmatter", hasFm, rendered.slice(0, 40));
  const fm = (loadYaml(raw) ?? {}) as Record<string, unknown>;
  expect("typed Policy, a class in the vocabulary", fm["type"] === "Policy" && classify("Policy") === "known", String(fm["type"]));
  expect("id is minted from the bundle's base_iri", fm["id"] === "https://acme.example/knowledge/policies/knowledge-curation", String(fm["id"]));
  expect("id matches what this path would mint", fm["id"] === mintExpectedId("policies/knowledge-curation.md", "https://acme.example/knowledge/"), String(fm["id"]));
  expect("title and description are present", typeof fm["title"] === "string" && typeof fm["description"] === "string", JSON.stringify(fm));

  // The defaults are the skill's words, not the person's: a draft the session
  // wrote, which the person's Confirm records (review-session.md).
  const generated = fm["generated"] as Record<string, unknown>;
  expect("generated.by is the session", generated?.["by"] === "process:ktl-curator", JSON.stringify(generated));
  expect("no verified event is recorded", normalizeVerified(fm["verified"]).length === 0, JSON.stringify(fm["verified"]));
  expect("it starts as a draft", fm["status"] === "draft", String(fm["status"]));

  // The table is the point of the file: this plugin must read back what it wrote.
  const overrides = parseCurationPolicyTable(body);
  expect("the rendered table parses back", overrides.size > 0, JSON.stringify([...overrides]));
  expect("services get the 6-month row", overrides.get("service") === 6, JSON.stringify([...overrides]));
  expect("glossary terms get the 24-month row", overrides.get("glossaryterm") === 24, JSON.stringify([...overrides]));
  expect(
    "and the parsed table drives monthsForClass",
    monthsForClass("GlossaryTerm", DEFAULT_STALE_GROUPS, overrides) === 24 && monthsForClass("Service", DEFAULT_STALE_GROUPS, overrides) === 6,
    ""
  );
  expect("every default group is represented", DEFAULT_STALE_GROUPS.every((g) => g.classes.every((c) => overrides.has(c.toLowerCase()))), JSON.stringify([...overrides]));
});

section("edits.ts - the missing-concept placeholder is a valid draft record", () => {
  const rendered = renderMissingPlaceholder(
    "https://acme.example/knowledge/",
    "Dataset",
    "datasets/orders",
    "Orders",
    "ada-lovelace",
    "2026-09-14T09:00:00Z",
    "2026-09-14",
    "Asked about in the Tuesday review."
  );
  const { hasFm, raw, body } = splitFrontmatter(rendered);
  expect("it carries frontmatter", hasFm, rendered.slice(0, 40));
  const fm = (loadYaml(raw) ?? {}) as Record<string, unknown>;
  expect("the type the person chose is kept", fm["type"] === "Dataset", String(fm["type"]));
  expect("id is minted under base_iri", fm["id"] === "https://acme.example/knowledge/datasets/orders", String(fm["id"]));
  expect("it is a draft - nothing has been derived yet", fm["status"] === "draft", String(fm["status"]));
  expect("generated.by is the session, so the librarian may fill it", (fm["generated"] as Record<string, unknown>)?.["by"] === "process:ktl-curator", JSON.stringify(fm["generated"]));
  for (const title of ["Limits: the daily one", "@platform", "3.10", "C# style #3", 'The "fast" \\ lane']) {
    const named = renderMissingPlaceholder("https://acme.example/knowledge/", "Dataset", "datasets/orders", title, "ada", "2026-09-14T09:00:00Z", "2026-09-14", "Hint.");
    const read = (loadYaml(splitFrontmatter(named).raw) as Record<string, unknown>)["title"];
    expect(`the title reads back as typed: ${title}`, read === title, JSON.stringify(read));
  }
  const noLogin = renderMissingPlaceholder("https://acme.example/knowledge/", "Dataset", "datasets/orders", "Orders", null, "2026-09-14T09:00:00Z", "2026-09-14", "Hint.");
  expect("with no id, the question's actor is the session too", noLogin.includes("- 2026-09-14, process:ktl-curator: reported missing."), noLogin);

  // The heading must be the exact one the librarian and this plugin look for,
  // or the placeholder's question is invisible to both.
  const headings = body
    .split("\n")
    .map((l) => l.match(/^(#{1,6})\s+(.*)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ level: m[1]!.length, heading: m[2]!.trim() }));
  expect("the Open questions heading is the exact one", hasOpenQuestionsHeading(headings), JSON.stringify(headings));
  expect("the question names the date, the person and the hint", body.includes("2026-09-14, human:ada-lovelace") && body.includes("Asked about in the Tuesday review."), body);

  const record = buildTrustRecord(
    { path: "datasets/orders.md", bundleRoot: "", frontmatter: fm, headings, mintId: (p) => p },
    "2026-09-14",
    30
  );
  expect("it reads back as an unchecked draft with open questions", record.unchecked && record.status === "draft" && record.hasOpenQuestions, JSON.stringify({ u: record.unchecked, s: record.status, q: record.hasOpenQuestions }));
  expect("so it lands in the review queue", rankQueueAll([record]).length === 1, "");
});

// ---- the KTL reader conformance fixture ----
//
// expected.json was worked out by hand from SPEC.md section 8. `today` is
// fixed late enough that past-review fires and due-soon cannot. The plugin
// does not read Disagreements from feedback.md (it counts entries only), nor
// derived_from_edited, vocabulary_misfit as a list, or open_questions, so
// `disputed` is dropped from the expected labels and those keys are not
// compared.

section("conformance - the reader fixture from knowledge-trust-ladder", () => {
  interface Expected {
    health: Record<string, number>;
    labels: Record<string, string[]>;
    refuted: Record<string, string>;
    not_concepts: string[];
    successor: Record<string, string>;
    relied_on: Record<string, number>;
    queue: string[];
    queue_without_refuted: string[];
  }
  const expected = JSON.parse(readFileSync(join(CONFORMANCE_DIR, "expected.json"), "utf8")) as Expected;
  const { records, notConcepts } = loadBundle(CONFORMANCE_DIR, "2030-01-01");
  const bundlePath = (r: TrustRecord) => toBundlePath(r.path, "knowledge");

  const health = computeHealth(records);
  const got: Record<string, number> = {
    total: health.total,
    confirmed: health.humanConfirmed,
    automation_only: health.automationOnly,
    unchecked: health.unchecked,
    drafts: health.drafts,
    reopened: health.reopened,
    past_review: health.pastReview,
    refuted: health.refuted,
    edited_since: health.editedSinceConfirmed,
    retired: health.retired,
  };
  for (const [key, value] of Object.entries(expected.health)) {
    expect(`health.${key} is ${value}`, got[key] === value, `got ${String(got[key])}`);
  }

  const labelsOf = (r: TrustRecord): string[] => {
    if (r.status === "deprecated") return ["retired"];
    const out: string[] = [];
    if (r.humanConfirmed && r.editedSinceConfirmed !== true) out.push("confirmed");
    if (r.editedSinceConfirmed === true) out.push("edited-since");
    if (r.automationOnly) out.push("automation-only");
    if (r.unchecked) out.push("unchecked");
    if (r.status === "draft") out.push(r.humanConfirmed ? "reopened" : "draft");
    if (r.pastReview) out.push("past-review");
    if (r.dueSoon) out.push("due-soon");
    if (r.invalidStatus) out.push("other-status");
    if (refutationLabel(r)) out.push("refuted");
    return out.sort();
  };
  expect("every concept of the fixture is read", records.length === Object.keys(expected.labels).length, `${records.length} records`);
  const others = notConcepts.map((path) => toBundlePath(path, "knowledge"));
  expect("the files that are not concepts match", JSON.stringify(others) === JSON.stringify(expected.not_concepts), others.join(", "));
  for (const r of records) {
    const want = (expected.labels[bundlePath(r)] ?? []).filter((l) => l !== "disputed").sort();
    const have = labelsOf(r);
    expect(`labels of ${bundlePath(r)}: ${want.join(", ")}`, JSON.stringify(have) === JSON.stringify(want), `got ${have.join(", ")}`);
  }

  const refuted: Record<string, string> = {};
  for (const r of [...records].sort((a, b) => bundlePath(a).localeCompare(bundlePath(b)))) {
    const words = refutationLabel(r);
    if (words) refuted[bundlePath(r)] = words;
  }
  expect("each refutation is worded as the skills word it", JSON.stringify(refuted) === JSON.stringify(expected.refuted), JSON.stringify(refuted));

  const successors: Record<string, string> = {};
  for (const r of records) if (r.successor) successors[bundlePath(r)] = r.successor;
  expect("successors match: two from isReplacedBy, none for the third", JSON.stringify(successors) === JSON.stringify(expected.successor), JSON.stringify(successors));
  const legacy = records.find((r) => bundlePath(r) === "services/legacy-sync.md")!;
  expect("the successor read from the log carries its title", legacy.successorTitle === "Orders API", String(legacy.successorTitle));

  const reliedOn: Record<string, number> = {};
  for (const r of records.filter((x) => x.reliedOnBy > 0).sort((a, b) => bundlePath(a).localeCompare(bundlePath(b)))) reliedOn[bundlePath(r)] = r.reliedOnBy;
  expect("relied_on counts match", JSON.stringify(reliedOn) === JSON.stringify(expected.relied_on), JSON.stringify(reliedOn));

  const queue = rankQueue(records, 5).map(bundlePath);
  expect("the queue order matches", JSON.stringify(queue) === JSON.stringify(expected.queue), JSON.stringify(queue));
  const unrefuted = rankQueue(records.filter((r) => !/\/refuted-[^/]*$/.test(r.path)), 5).map(bundlePath);
  expect("so does the queue without the refuted cases", JSON.stringify(unrefuted) === JSON.stringify(expected.queue_without_refuted), JSON.stringify(unrefuted));
});

// ---- summary ----

if (failures > 0) {
  console.error(`\n${failures} failure(s).`);
  process.exit(1);
} else {
  console.log("\nAll checks passed.");
}
