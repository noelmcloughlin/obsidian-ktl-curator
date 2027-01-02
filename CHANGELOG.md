# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

This is a fresh identity forked from [KTL Registrar](https://github.com/noelmcloughlin/obsidian-ktl-registrar) release/0.3.0; its changelog history belongs to that plugin, not this one.

## [Unreleased]

### Changed

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.81.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.80.0...v0.81.0).** No plugin change.

## [1.9.0] - 2027-01-01

### Added

- **A refutation shows beside a concept's tier, in the health line and on the review card with its reason, and puts the concept in the queue's first group.** An edit ends it, and a confirmation does not.
- **Sending a concept back asks whether it is wrong or needs more, and records your refutation with its reason when it is wrong.**

### Changed

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.80.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.79.0...v0.80.0).** No plugin change.

### Fixed

- **An older `timestamp` is the time of the last edit only on a concept with no `generated`, as the report script and lokf read it.**
- **A check counts only when its time reads, and none counts beside a `generated` or `revised` whose time does not.** Such a concept reads *nobody has checked this yet*.
- **A check counts only when its `by` names an actor, so `human:` with no id no longer reads as a person.**
- **A check by automation that is older than the last edit no longer counts as one.** The concept reads *edited since automation last checked it* and is counted under *Nobody checked*.
- **A note being typed on the review card stays when another file of the bundle changes.** The change drew the card again, without the open dialog.
- **The queue no longer calls a concept a draft when it is none.** It reads *checked by automation only*.
- **A Markdown file with no `type`, such as a folder's `README.md`, or with frontmatter that cannot be read, is no longer counted, labelled or queued as a concept.** The panel lists each kind on a line of its own.
- **The badge's tooltip no longer says one thing twice.**
- **The line that *Retire* writes in `log.md` links the concept and its successor inside the bundle, and ends in one full stop.**
- **A retired concept's successor is read from `superseded_by`, or else from `isReplacedBy`, and *Retire* writes it as `superseded_by`, as the skills do.**
- **Each verb writes the times of a concept in quotes, and a refutation's reason too, so that a verdict passes the gate's conventions check.** Obsidian leaves the quotes out, and the check refused every concept a verb had written to.
- **A title with a colon no longer leaves the concept that *Record something missing* writes with frontmatter that cannot be read.**
- **A note typed on several lines is one bullet under `## Open questions`**, where each line became a bullet of its own, which the check refuses.

## [1.8.1] - 2026-12-27

### Changed

- **A review date that carries a time is past from that instant, as the report script and lokf read it, and one that does not read as a date is past too.** A bare date is that day at 00:00 in UTC, as before.
- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.73.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.71.0...v0.73.0), which mends the failing daily sync and brings the new website style.**
- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.79.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.73.0...v0.79.0).** No plugin change.

### Fixed

- **The link check runs a second pass a minute after a failed first one and paces the raw GitHub host, so an outage there does not fail the job while a dead link still does.**

## [1.8.0] - 2026-12-03

### Added

- **Confirm and *Wrong - I corrected it* record the state of the source: an event's `revision` holds the `sha256:` digest of the concept's `resource` when that file is in the vault.** A URL or a file outside the vault gets none, so the plugin still makes no network request.

### Fixed

- **A confirmation keeps every key of the events already there, so an earlier event's `revision` is no longer dropped.**
- **The shell lint runs the runner image's shellcheck instead of downloading one.**

### Security

- **The lint tools no longer install a minimatch older than 11.0.1 ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)).** typescript-eslint is at 8.74.0, and an override lifts the `eslint-plugin-n` that `@microsoft/eslint-plugin-sdl` pins from 17.10.3 to 17.24.0, which needs no minimatch. No plugin change.

### Changed

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.71.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.70.4...v0.71.0).** The release changed `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-conventions.sh`, `website/pyproject.toml` and `website/uv.lock` here. No plugin change.

## [1.7.14] - 2026-11-26

### Changed

- **A retired concept names its successor from `isReplacedBy` alone, as Knowledge Trust Ladder 0.70.0 does; a `**Deprecation**` line in `log.md` no longer names one.** Retire still links the successor in that line, for the history.

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.70.4](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.70.3...v0.70.4).** The release changed `.lokf/scripts/knowledge-sync.sh` here. No plugin change.

## [1.7.13] - 2026-11-19

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.70.3](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.70.1...v0.70.3).** The release changed `.github/PULL_REQUEST_TEMPLATE/knowledge-sync.md` and `.lokf/scripts/knowledge-sync.sh` here. The sync also wrote the template over a local edit of `.github/workflows/knowledge-release.yaml` and `.github/workflows/knowledge-sync.yaml`. No plugin change.

## [1.7.12] - 2026-11-19

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.70.1](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.69.2...v0.70.1).** The release changed `.github/workflows/knowledge-release.yaml`, `.lokf/scripts/knowledge-report.sh`, `.lokf/scripts/knowledge-sync.sh` and `.lokf/m365/ktl-docent-m365.md` here. The sync also wrote the template over a local edit of `.github/workflows/knowledge-sync.yaml`. No plugin change.

## [1.7.11] - 2026-11-19

### Security

- **The skills pin is at Knowledge Trust Ladder [v0.69.2](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/v0.69.2/CHANGELOG.md).** The sync also wrote the template over a local edit of `.github/workflows/knowledge-sync.yaml`. No plugin change.

## [1.7.10] - 2026-11-19

### Fixed

- **Each draft release carries its changelog section as its body.** The release workflow creates the draft, and semantic-release only tags here, so the notes now come from `changelog-release.mjs notes` in that workflow.

## [1.7.9] - 2026-11-19

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.69.2](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.69.1...v0.69.2).** The release changed `.github/workflows/knowledge-sync.yaml` here. No plugin change.

## [1.7.8] - 2026-11-18

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.69.1](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.69.0...v0.69.1).** The release changed `.lokf/scripts/knowledge-apply.py` and `.lokf/scripts/knowledge-sync.sh` here. No plugin change.

## [1.7.7] - 2026-11-18

### Fixed

- **Each GitHub release carries its changelog section as its body**: semantic-release asks for the notes again after the changelog commit, and `changelog-release.mjs notes` now answers with the promoted section instead of the empty Unreleased one.

## [1.7.6] - 2026-11-18

### Added

- **A retired concept names its successor: from `isReplacedBy`, or else from the newest `**Deprecation**` line in `log.md` that links it.**
- **Retire asks what replaced the concept, writes the successor's id under `isReplacedBy`, and links it in the log line after "replaced by".**
- **The health line counts reopened concepts.**
- **The smoke test runs the KTL reader conformance fixture, copied into `scripts/fixtures/conformance-reader/`.**

### Fixed

- **The health counts follow the specification's partition: a concept edited since its confirmation is no longer counted as confirmed, and a reopened one is no longer counted as a draft.**
- **A later `revised.at` counts as the concept's last edit.**
- **The curation policy and the missing-concept placeholder are drafts the session wrote, authored by `process:ktl-curator` with no `verified` event.**

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.69.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/v0.66.0...v0.69.0).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.github/PULL_REQUEST_TEMPLATE/knowledge-sync.md`, `.lokf/scripts/knowledge-conventions.sh`, `.lokf/scripts/knowledge-conventions.py`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-provenance.sh`, `.lokf/scripts/knowledge-feedback.sh`, `.lokf/scripts/knowledge-apply.py`, `.lokf/scripts/knowledge-report.sh`, `.lokf/m365/ktl-docent-m365.md`, `.lokf/justfile`, `website/assets/css/site.css`, `website/assets/js/graph.js`, `website/assets/js/site.js`, `website/content/_content.gotmpl`, `website/content/knowledge/_content.gotmpl`, `website/.gitignore`, `website/hugo.toml`, `website/layouts/_markup/render-blockquote.html`, `website/layouts/_markup/render-codeblock-mermaid.html`, `website/layouts/_markup/render-heading.html`, `website/layouts/_markup/render-link.html`, `website/layouts/_partials/gendoc.html`, `website/layouts/_partials/heroes.html`, `website/layouts/_partials/icon.html`, `website/layouts/_partials/markdown-file.html`, `website/layouts/_partials/nav-key.html`, `website/layouts/_partials/route.html`, `website/layouts/_partials/schema-file.html`, `website/layouts/_partials/sidebar.html`, `website/layouts/_partials/tools.html`, `website/layouts/_partials/vendor.html`, `website/layouts/baseof.html`, `website/layouts/health.html`, `website/layouts/home.badge.json`, `website/layouts/home.llms.txt`, `website/layouts/page.atom.xml`, `website/layouts/page.html`, `website/layouts/schema/section.html`, `website/pyproject.toml`, `website/scripts/build.sh`, `website/scripts/clean-html.py`, `website/scripts/prepare.sh`, `website/uv.lock`, `.github/workflows/knowledge-website.yaml`, `website/layouts/_partials/own.html`, `website/layouts/_partials/spec.html`, `website/scripts/check-svg.py`, `website/scripts/lokf-export.py`, `website/scripts/site-values.py`, `website/scripts/uv-env.sh` and `website/scripts/vendor.sh` here. No plugin change.
- **`just lokf-check-refs` now checks LOKF's SHACL shapes: `.lokf/pyproject.toml` asks for `lokf[build,shacl]>=0.10.0`.**
- **A `human:` event passes the gate on an approving review only while it stands, or on that person's verified signature as committer; SECURITY.md says so.**

## [1.7.5] - 2026-11-16

### Changed

- **The release tools are in `.release/`**, outside `.github/`, where Dependabot's pull requests for them were refused.

## [1.7.4] - 2026-11-15

### Added

- **`scorecard.yml` publishes this repository's OpenSSF Scorecard.**
- **The README shows the CI, licence, OpenSSF Scorecard and KTL scorecard badges.**
- **`codeql.yml` scans the Python, the JavaScript and the workflows with CodeQL.**
- **Each release carries its build provenance as `provenance-<tag>-<name>.intoto.jsonl`**, which `gh attestation verify --bundle` checks.

### Changed

- **The knowledge website is built with Hugo from the ktl-website templates**, set by `website/site.toml`, in place of the Astro site.
- **The release job installs semantic-release with `npm ci` from `.github/release/package-lock.json`**, which pins every package it pulls in by hash.
- **The bundle's sidecar and the website's tools require Python 3.11 or later**, as KTL's templates do.

### Security

- **The sidecar copies are at Knowledge Trust Ladder [v0.66.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/v0.66.0/CHANGELOG.md), and `.lokf/pyproject.toml` pins `ktl==0.66.0`**, which the librarian installs its skill from.

## [1.7.3] - 2026-11-12

### Changed

- **The file a bundle's `schema :=` line names is called its *domain vocabulary*, as Knowledge Trust Ladder now calls it.** The settings text, the docs and the link to the librarian's recipe, `domain-vocabulary.md`, follow. The setting still answers a search for "domain schema".

## [1.7.2] - 2026-11-12

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.63.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/86403e6d5d927da9edfb3ab54921297103dcd0c2...0f46b8c9158e37a1c0505766b2ea79e242bcc352).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-librarian.sh`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-sync.sh`, `.lokf/justfile`, `website/astro.config.mjs`, `website/package-lock.json`, `website/package.json`, `website/scripts/markdown-ktl.mjs`, `website/scripts/sync.mjs` and `.github/workflows/knowledge-website.yaml` here. No plugin change.

## [1.7.1] - 2026-11-02

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.61.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/2b9d7e05f0bc020127b3cbd2ee54dc27774b8286...86403e6d5d927da9edfb3ab54921297103dcd0c2).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.lokf/scripts/knowledge-conventions.sh`, `.lokf/scripts/knowledge-conventions.py`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-provenance.sh`, `.lokf/scripts/knowledge-apply.py`, `.lokf/scripts/knowledge-report.sh`, `.lokf/.gitignore`, `.lokf/justfile`, `website/scripts/config.mjs`, `website/scripts/sync.mjs` and `.github/workflows/knowledge-website.yaml` here. No plugin change.

## [1.7.0] - 2026-10-29

### Changed

- **"N other concepts rely on this" counts `isReplacedBy`, the relation field lokf 0.9.0 adds.** The plugin's schema manifest is lokf 0.9.0's, and the `.lokf` sidecar's floor is lokf 0.9.0 too.

## [1.6.13] - 2026-10-29

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.59.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/332b2b3207f430a3286b38aec3cd2bc8f77b911f...2b9d7e05f0bc020127b3cbd2ee54dc27774b8286).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-conventions.sh`, `.lokf/scripts/knowledge-conventions.py`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-apply.sh`, `.lokf/scripts/knowledge-apply.py`, `.lokf/scripts/knowledge-report.sh`, `.lokf/m365/ktl-docent-m365.md`, `website/package-lock.json`, `website/package.json`, `website/scripts/config.mjs` and `.github/workflows/knowledge-website.yaml` here. No plugin change.

## [1.6.12] - 2026-10-29

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.57.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/332b2b3207f430a3286b38aec3cd2bc8f77b911f...e7ec838780e9bc436970055a3cd5a5695015def6).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-apply.py`, `website/package-lock.json`, `website/package.json`, `website/scripts/config.mjs` and `.github/workflows/knowledge-website.yaml` here. No plugin change.

## [1.6.11] - 2026-10-27

### Fixed

- **A `!` after the type marks a breaking change.** `.releaserc.json` names the Conventional Commits preset, so a `feat!:` commit releases a new major version instead of nothing. No plugin change.

## [1.6.10] - 2026-10-27

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.56.2](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/ae304cb924a0d8ffea4d04b6d737a58ee20dd3b0...332b2b3207f430a3286b38aec3cd2bc8f77b911f).** The release changed `.lokf/.gitignore` here. No plugin change.

## [1.6.9] - 2026-10-26

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.56.1](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/9b1c1fcc43e7e079facd070a1a73c0d139260339...ae304cb924a0d8ffea4d04b6d737a58ee20dd3b0).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-sync.sh`, `website/astro.config.mjs`, `website/scripts/check-links.mjs`, `website/scripts/config.mjs`, `website/scripts/markdown-ktl.mjs`, `website/scripts/raw-html.mjs`, `website/scripts/routes.mjs`, `website/scripts/sync.mjs`, `website/src/components/ConceptCard.astro`, `website/src/components/ConceptPreviews.astro`, `website/src/components/KnowledgeGraph.astro`, `website/src/components/Mermaid.astro`, `website/src/components/Neighbourhood.astro`, `website/src/components/TrustChart.astro`, `website/src/content.config.ts`, `website/src/pages/og/[...route].ts`, `website/src/styles/catalogue.css` and `.github/workflows/knowledge-website.yaml` here. No plugin change.

## [1.6.8] - 2026-10-23

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.55.2](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/600b61b91446922d12453cfbcc843a6ab86c8fd5...9b1c1fcc43e7e079facd070a1a73c0d139260339).** The release changed `.lokf/scripts/knowledge-preflight.sh` and `.lokf/scripts/knowledge-sync.sh` here.

## [1.6.7] - 2026-10-21

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.55.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/d5c7817f57ac4e68cd48721a309825afaacd8994...600b61b91446922d12453cfbcc843a6ab86c8fd5).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/workflows/knowledge-release.yaml`, `.github/workflows/knowledge-sync.yaml`, `.lokf/scripts/knowledge-librarian.sh`, `.lokf/scripts/knowledge-conventions.sh`, `.lokf/scripts/knowledge-conventions.py`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-provenance.sh`, `.lokf/scripts/knowledge-feedback.sh`, `.lokf/scripts/knowledge-apply.sh`, `.lokf/scripts/knowledge-apply.py`, `.lokf/scripts/knowledge-report.sh`, `.lokf/scripts/knowledge-sync.sh`, `.lokf/.gitignore`, `.lokf/justfile` and `website/src/components/KnowledgeGraph.astro` here. No plugin change.

## [1.6.6] - 2026-10-19

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.53.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/2801e26f2fc99675eb395b639670ec789e49eb08...d5c7817f57ac4e68cd48721a309825afaacd8994).** The release changed `.github/workflows/knowledge-librarian.yaml`, `.github/workflows/knowledge-sync.yaml`, `.github/PULL_REQUEST_TEMPLATE/knowledge-sync.md`, `.lokf/scripts/knowledge-librarian.sh`, `.lokf/scripts/knowledge-apply.py`, `.lokf/scripts/knowledge-sync.sh`, `.lokf/.gitignore`, `website/scripts/config.mjs`, `website/scripts/markdown-ktl.mjs`, `website/scripts/sync.mjs`, `website/src/components/KnowledgeGraph.astro`, `website/src/pages/graph.astro`, `.github/workflows/knowledge-website.yaml` and `website/scripts/raw-html.mjs` here. No plugin change.

## [1.6.5] - 2026-10-19

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.52.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/b7d15e5c58554d6af4b71dfe35ef2a6bfe8c45d8...2801e26f2fc99675eb395b639670ec789e49eb08).** The release changed `.github/workflows/knowledge-registrar.yaml`, `.github/PULL_REQUEST_TEMPLATE/knowledge-sync.md`, `.lokf/scripts/knowledge-conventions.sh`, `.lokf/scripts/knowledge-conventions.py`, `.lokf/scripts/knowledge-preflight.sh`, `.lokf/scripts/knowledge-report.sh` and `.lokf/scripts/knowledge-sync.sh` here. No plugin change.

## [1.6.4] - 2026-10-17

### Security

- **The sidecar copies and the skills pin are at Knowledge Trust Ladder [v0.47.0](https://github.com/noelmcloughlin/knowledge-trust-ladder/compare/13f847f1988ec1a7f1c41f63cc3f1945c2010231...b7d15e5c58554d6af4b71dfe35ef2a6bfe8c45d8).** The release changed `.lokf/scripts/knowledge-preflight.sh`, `.github/workflows/knowledge-sync.yaml`, `.github/PULL_REQUEST_TEMPLATE/knowledge-sync.md` and `.lokf/scripts/knowledge-sync.sh` here. No plugin change.

## [1.6.3] - 2026-10-17

### Security

- **The sidecar copies and the skills pin match `v0.46.0`.** The release changed `.github/workflows/knowledge-release.yaml`, `.lokf/scripts/knowledge-federate.py`, `website/package-lock.json` and `website/package.json` here; its [changelog](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/13f847f1988ec1a7f1c41f63cc3f1945c2010231/CHANGELOG.md) says how.

## [1.6.2] - 2026-10-17

### Security

- **The sidecar copies and the skills pin match `v0.45.1`.** The release changed `.lokf/scripts/knowledge-apply.py` and `.lokf/scripts/knowledge-federate.py` here; its [changelog](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/d38e52b20d99c21ff201be9252a01b1da28fff57/CHANGELOG.md) says how.

## [1.6.1] - 2026-10-16

### Security

- **The sidecar copies and the skills pin match `v0.45.0`.** The release changed `.lokf/scripts/knowledge-report.sh`, `.lokf/m365/ktl-docent-m365.md`, `website/scripts/sync.mjs`, `website/src/components/ConceptCard.astro`, `website/src/content.config.ts` and `website/src/styles/catalogue.css` here; its [changelog](https://github.com/noelmcloughlin/knowledge-trust-ladder/blob/08c13b5e30a6e0c4c6a2373658ee2c3ebbf4ae8e/CHANGELOG.md) says how.

## [1.6.0] - 2026-10-16

### Changed

- **A confirmed concept that a question put back to draft reads Confirmed, with the handoff "Reopened - a question waits for the curator".** It read "Draft - not yet curated", as if no person had ever checked it. The review card and the queue say "reopened" too, the words ktl-curator's report uses from Knowledge Trust Ladder 0.45.0.

## [1.5.1] - 2026-10-16

### Security

- **The skills pin matches `v0.44.0`.** The release changed none of the sidecar copies this repository carries. No plugin change.

## [1.5.0] - 2026-10-16

### Changed

- **The knowledge bundle's namespace is `https://w3id.org/ktl/curator/knowledge/`.** It was the placeholder `https://ktl-curator.example/knowledge/`, and every concept's id moved with it, so the bundle can join the KTL federation. No plugin change.

## [1.4.1] - 2026-10-16

### Fixed

- **The website's link check reads an address in a code span without its closing backtick.** A concept that named the site's address in backticks failed the build with a broken link in `llms.txt`. The script matches ktl-website's fixed template. No plugin change.

## [1.4.0] - 2026-10-16

### Added

- **A website for the knowledge bundle.** `website/` builds an Astro Starlight site from `.lokf/knowledge`, the README, `docs/` and this changelog, with a trust label on every concept page; `knowledge-website.yaml` publishes it to GitHub Pages once `KNOWLEDGE_WEBSITE_ENABLED` is `true`. No plugin change.

## [1.3.21] - 2026-10-15

### Security

- **The skills pin matches `v0.43.1`.** The release changed none of the sidecar copies this repository carries. No plugin change.

## [1.3.20] - 2026-10-15

### Fixed

- **`.lokf/justfile` takes a domain schema as one variable.** It was the copy from before ktl-sidecar `v0.38.0`, which the sidecar sync never carried. No plugin change.

## [1.3.19] - 2026-10-15

### Security

- **The skills pin matches `v0.43.0`.** The release changed none of the sidecar copies this repository carries. No plugin change.

## [1.3.18] - 2026-10-14

### Security

- **The sidecar copies and the skills pin match `v0.42.0`.** Conventions rule 13 no longer reads a move of the bundle's `base_iri` as an edit of every confirmed concept. No plugin change.

## [1.3.17] - 2026-10-14

### Security

- **The sidecar copies and the skills pin match `v0.41.0`.** The scheduled librarian takes an agent that wants its prompt somewhere other than after `-p`, named by the repository variable `AGENT_PROMPT_FLAG`. It writes its patch with the agent's own file tool, so an agent refused a shell write no longer gives up. Both came with the `v0.40.0` copies, which 1.3.16 included without an entry; `v0.41.0` changes only ktl-website, which this repository does not use. No plugin change.

## [1.3.16] - 2026-10-14

### Changed

- **The architecture and for-the-curious pages lose their dead sentences.** The host-by-host section and the independence paragraph say each fact once, and link what the skills' pages already record. No plugin change.
- **The README is a doorway, in the style of Knowledge Trust Ladder's.** It keeps the poem, the opening paragraph and the agents note, and links the quick start, the architecture and the usage pages. What a bundle is, the two vaults, which folder is the bundle, privacy, the development layout and the credits moved to `docs/architecture.md`; the quick start and the install routes to `docs/install.md`; the panel, the review card and its five verbs, the commands and the settings to `docs/using.md`. No plugin change.

## [1.3.15] - 2026-10-14

### Security

- **The sidecar copies and the skills pin match `v0.39.0`.** The preflight looks for ktl-website among the installed skills. The librarian and release workflows say their variables go under Repository variables, never on an environment, which neither job can read, and the scheduled librarian installs a ktl-librarian whose setup page says the same. No plugin change.

## [1.3.14] - 2026-10-13

### Changed

- **The sidecar's README links OKF's specification in its own repository.** Google moved the Open Knowledge Format to `GoogleCloudPlatform/open-knowledge-format` and froze the copy under `knowledge-catalog/okf/`.

### Security

- **The sidecar copies and the skills pin match `v0.38.2`.** The registrar, librarian and release workflows run the justfile's `lokf-check-refs` recipe, and their actions move to newer pinned releases. The docent's Copilot instructions prefer a retelling for a younger reader, and give the adult concept's label with it. The pen no longer adds a second "edited since" note to a log line that already has one. The scheduled librarian installs a ktl-librarian that retells a confirmed concept for younger readers when the curation policy declares a band. No plugin change.

## [1.3.13] - 2026-10-07

### Security

- **The sidecar copies and the skills pin match `v0.37.1`.** The provenance gate reads a `verified` or `generated` event that spans lines, or that sits behind a byte order mark or CRLF line endings, so a forged confirmation cannot hide in either. The unattended check follows a renamed concept. The pen refuses a provenance key in any letter case, and keeps a curator's send-back. The report reads every timestamp and event layout, names a retired concept's successor, marks a concept a reader disputed, and counts reliance through all thirteen relation fields, as this plugin now does. Conventions rule 14 refuses a commit that records a person's confirmation and also changes what the concept says. No plugin change.

## [1.3.12] - 2026-10-07

### Fixed

- **"N other concepts rely on this" counts a Metric's `measures` and a Role's `memberOf` and `holder`, counts each relying concept once, and leaves retired concepts out.** The LOKF schema ranges thirteen slots over `Concept` and the plugin's list had the first ten. The list now comes from the pinned schema manifest, as the classes do, with the hard-coded list as the fallback, and the smoke test holds both to the manifest. A concept that named one target through two fields counted twice, and a retired concept counted and was counted; ktl-curator's trust-fields.md says once and neither, and the sidecar's `knowledge-report.sh` applies that rule, so the card and the report now agree. `scripts/build-vocab.mjs` keeps each slot's range and cardinality in the manifest.

## [1.3.11] - 2026-10-05

### Security

- **The sidecar copies and the skills pin match `v0.34.2`.** The preflight reads the CI variables by indirect expansion rather than `eval`, so a scanner that searches for `eval` finds none, and its output is unchanged. When `knowledge-feedback.sh` or `knowledge-report.sh` is missing, it names ktl-curator and an earlier ktl-docent as the skills that need it, since ktl-docent now runs its own copies. The scheduled librarian installs a ktl-librarian that reads LOKF's schema from a commit rather than a tag (Snyk W012). No plugin change.

## [1.3.10] - 2026-10-05

### Fixed

- **A concept whose `verified` list is empty reads as *nobody has checked this yet*.** The plugin counted any `verified` key as a check, so `verified: []` or a bare `verified:` showed as *checked by automation only* in the concept's label and the health line, and came later in the review queue than an unchecked concept. KTL's `trust-fields.md` and its report script count events, not the key, and the plugin now does too. `docs/for-the-curious.md` states the rule the same way.

## [1.3.9] - 2026-10-05

### Security

- **The sidecar copies and the skills pin match `v0.34.1`.** The Copilot docent's instructions, `.lokf/m365/ktl-docent-m365.md`, label a concept as the report script does. A retired concept carries no other label, *edited since a person last confirmed it* takes the place of *confirmed by a person*, and an empty `verified` list reads as *nobody has checked this yet*. A Miss in its gap report starts with the reader's question and says whether a concept looked relevant from `index.md`. No plugin change.

## [1.3.8] - 2026-10-05

### Security

- **The sidecar copies and the skills pin match `v0.34.0`.** The pin names the tag's commit too, in `TRUST_LADDER_SKILLS_SHA`, and the librarian's install step installs nothing unless the tag still names that commit. The librarian workflow has a third job, `earlier`, which reads the workflow's earlier pull requests under a token that reads pull requests and nothing else. A scheduled run then opens no second pull request beside an open one, and does not propose again what a person declined. The pen refuses a patch that would change a person's record, and writes each frontmatter value back as the file held it. The registrar gate and the release workflow install the toolkit with `uv sync --locked`, and the conventions script and the pen pin PyYAML. A week is quiet again once the librarian has asked about a source it cannot act on.

  `CONTRIBUTING.md` says the two pin values move together, and no longer says the librarian workflow carries local changes. No plugin change.

## [1.3.7] - 2026-10-05

### Security

- **The sidecar copies and the skills pin match `v0.33.0`.** The scheduled librarian's one output is now `.lokf/patch.yaml`. `knowledge-apply.sh`, new here, checks every operation in it and writes the bundle, and keeps an index in the shape a person gave it. `publish` reads each person's event and note off the patched tree before it pushes, and the registrar gate asks the person behind a confirmation that a change removes, as it asks the one behind a confirmation it adds. `knowledge-report.sh`, also new, computes the health line and the record changes the pull request carries. A scheduled week with nothing waiting runs no agent, though a month's first week always does. A handled feedback entry moves to `.lokf/questions.md`, and the librarian's hand-off reaches the pull request in a code block. Release assets take their name from `KNOWLEDGE_RELEASE_NAME` when it is set, and a retrieval score runs only once `KNOWLEDGE_RETRIEVAL` is `true`.

  Conventions rule 12 holds an index bullet equal to its concept's title and description, so the apply script's `reindex` operation re-derived the bullets of the eight concepts here that had drifted. Rule 13 fails a change to a confirmed concept that does not move its `generated` stamp past the confirmation. The scripts' comments read plainer. `SECURITY.md` names the new path and checks, and says the workflow copy differs from its template only in the pin. No plugin change.

## [1.3.6] - 2026-09-24

### Security

- **The sidecar copies and the skills pin match `v0.27.0`.** Releases now carry the docent as a Microsoft 365 Copilot skill: `knowledge-release.yaml` attaches `ktl-docent-m365-<tag>-<repository>.zip` beside the bundle zip, checks each zip against its checksum and attests each one. The new `.lokf/m365/` holds that skill's instructions, `ktl-docent-m365.md`, and `knowledge-m365.sh`, which builds it from a snapshot of the bundle; `knowledge-preflight.sh` compares both with their templates, and `CONTRIBUTING.md` and `SECURITY.md` count them among the copies that move with the pin. The release workflow stays inert until `KNOWLEDGE_RELEASE_ENABLED` is `true`. No plugin change.

## [1.3.5] - 2026-09-24

### Security

- **The sidecar copies and the skills pin match `v0.26.0`.** Conventions rule 11 rejects an `at:` later than the commit that recorded it; the three librarian times in this bundle that broke it now carry that commit's time. `knowledge-librarian.yaml` matches its template apart from the pin. No plugin change.

## [1.3.4] - 2026-09-24

### Security

- **The sidecar copies and the skills pin match `v0.25.0`.** The scheduled librarian installs its skill from that release. `knowledge-release.yaml` is new: it attaches the bundle to a release as `knowledge-<tag>-<repository>.zip` unless the bundle matches the last release's, runs when dispatched by hand and on each published release once `KNOWLEDGE_RELEASE_ENABLED` is `true`, and is otherwise inert. The librarian workflow and wrapper hand the agent its credential, the `AGENT_API_KEY` secret or the job's own token with `AGENT_USE_JOB_TOKEN`, under the name `AGENT_API_KEY_ENV` gives and to nothing else; the job requests `copilot-requests: write` for Copilot CLI, idle until then, and sets up Node 22 for an `npx`-run agent. `knowledge-preflight.sh` compares the new workflow with its template.

## [1.3.3] - 2026-09-24

### Security

- **The sidecar's preflight and skills pin match `v0.23.1`.** The preflight now compares a librarian workflow with the template's apart from `TRUST_LADDER_SKILLS_REF`, which each repository moves on its own schedule. This repository has no bare `skills/` directory for that check to compare against, so its output does not change; no plugin change.

## [1.3.2] - 2026-09-23

### Fixed

- **The scheduled librarian installs its skill from `v0.23.0`**, the release that ships `knowledge-feedback.sh`. 1.3.1 still pinned `v0.22.0`, so the copied script matched no tag the pin named.

## [1.3.1] - 2026-09-23

### Changed

- **The README and `docs/for-the-curious.md` are restyled for the reader**: shorter sentences, plain statements, labels set off with a colon. The host-by-host layouts now live once in the skills' `docs/obsidian.md`; this repository keeps only what each layout means for the review card.

### Fixed

- **The scheduled librarian installs its skill from `v0.22.0`**, the first tag with `skills/ktl-librarian`; the weekly run had failed at that step since the plugin took the KTL name.

### Security

- **The sidecar carries `knowledge-feedback.sh`.** ktl-docent records a reader's gap through it and never opens `feedback.md`, so no other reader's text enters its session (Snyk W011). It is copied from the `ktl-sidecar` templates ahead of the release that ships it, as `knowledge-registrar.yaml` was.

## [1.3.0] - 2026-09-22

### Added

- **A dimmed counterpart for all three diagrams**, `*-dimmed.svg` beside each original: the same geometry on warm grey paper rather than a dark one. Shared byte-for-byte with the other repositories.

### Changed

- **The dark-mode source is the dimmed set.** Each `prefers-color-scheme: dark` source now points at `*-dimmed.svg`; the `*-dark.svg` files from 1.2.0 stay in `.assets/` but nothing references them.

### Fixed

- **The dimmed ink follows the dimmed paper.** The light diagrams sit right on 4.5:1, so darkening only the backgrounds would have dropped every faint label under it.
- **Three labels that never met 4.5:1 now do**, on the greyed-out roles in the plugin card - the darker ink reaches them as well.

## [1.2.0] - 2026-09-20

### Added

- **A dark counterpart for all three diagrams**, `*-dark.svg` beside each original. Same geometry and wording; only the palette differs, re-toned role for role from the light one. Shared byte-for-byte with the other repositories.
- **The README picks by theme.** Each diagram is a `<picture>` with a `prefers-color-scheme: dark` source over the existing file, so the light original stays the fallback and its path is unchanged.

### Changed

- **The ribbon and tab carry the trust ladder**, not Lucide's `gem`: two rungs - a draft, then checked by automation - under the check mark a person puts on top. Line art at Lucide's weight, in `currentColor`, so it sits with Obsidian's own icons and follows any theme. KTL Registrar's is the same ladder without the check, since it never vouches for a record.

### Fixed

- **A dark copy carries no stale content credential.** The originals embed a C2PA manifest that signs their own bytes; recolouring changes those, so the copies ship without one rather than with a signature that cannot verify.

## [1.1.9] - 2026-09-20

### Fixed

- **The description fits Obsidian's 250 characters and names LOKF.** It was 260 and never said LOKF or OKF; it now calls the plugin the curator's assistant. The manifest, the package and the community listing entry carry the same sentence.

## [1.1.8] - 2026-09-20

### Fixed

- **The type-check survives a TypeScript 7 / `@types/node` 26 bump.** `moduleResolution: "bundler"` drops the `"node"` package.json export condition by design; a newer `@types/node` gates its `node:fs`/`node:path`/`node:url` subpaths on that condition, so `scripts/smoke-test.ts`'s plain-Node imports stopped resolving. `customConditions: ["node"]` in `tsconfig.json` re-adds it. `lib` moves to `ES2022` for `Array.prototype.at()`, already used in three files; `esbuild.config.mjs`'s own output target is unaffected.

## [1.1.7] - 2026-09-19

### Fixed

- **The scheduled librarian installs `v0.21.0`**, up from `v0.19.7`, so it runs the current skill rather than two releases behind.
- **The publish job's path check reads a concept named outside ASCII.** It listed the patch's paths with git's default quoting, so such a path arrived C-quoted and was refused as outside the bundle. Synced from the skills repository's template: it now lists with `core.quotePath` off.

## [1.1.6] - 2026-09-19

### Fixed

- **An external `source` or `definedBy` is no longer flagged as dangling.** Both slots are documented as taking an off-site URL, but the audit reported any untyped IRI target as missing. Nothing in this bundle tripped it - every target happens to point at a concept.
- **The predicate list cannot go stale again.** It had drifted against the schema, missing `holder`, `measures`, `memberOf` and every reified `relations` entry; `--check-refs` reads the slots from the schema instead.
- **The scheduled librarian checks the relations it writes.** Its validate step covered frontmatter shape only, leaving a fabricated target - an agent's likeliest mistake - for the registrar gate to catch. It passes `--check-refs` now.

### Changed

- **The registrar gate validates once.** `--check-refs` rides on the existing validate step, replacing a second `lokf validate` run through `uvx --from rust-just just`.

## [1.1.5] - 2026-09-19

### Security

- **The provenance gate reads a concept whatever its name.** Synced from the skills repository's v0.19.5 templates: both gates list paths with `core.quotePath` off and refuse a path git still has to quote, so a `human:` confirmation in a non-ASCII-named concept no longer passes unread.

## [1.1.4] - 2026-09-19

### Changed

- **The scheduled librarian installs `v0.19.7`**, up from `v0.19.2`, so it runs the current skill rather than one five releases behind.
- **`LOKF_SKILLS_REPO`/`LOKF_SKILLS_REF` are now `TRUST_LADDER_SKILLS_REPO`/`TRUST_LADDER_SKILLS_REF`**, following the skills repository's own rename: the names said "LOKF" for a repository now called `knowledge-trust-ladder`. The skills keep their `lokf-*` names.

## [1.1.3] - 2026-09-19

### Added

- **The family logo**, `.assets/knowledge-trust-ladder-logo.svg`: a ladder rising out of an open book, its top rung the check mark, the rungs grey then amber then the curator's blue. Shared byte-for-byte with the other two repositories; beside the README title, and the mark to use as the repository avatar.
- **Both diagrams carry the mark and the wordmark**, from the same shared definition.

### Changed

- **The diagrams no longer glare.** A pure-white canvas was the brightest thing on the page, with the tinted cards sitting below it; it is now the warm `#E4E1D7`, so the cards read as raised.
- **Small grey labels are legible again**: the faint ink moved from `#888780` to `#6E6D66`, clearing 4.5:1 where it had been 3.6:1.
- **The skills repository is now `knowledge-trust-ladder`**, formerly `lokf-agent-skills`: upstream LOKF ships its own bundled skills, and a third-party repository named after the format read as their official home.
- **Every link here follows it**, and `LOKF_SKILLS_REPO` in the scheduled librarian names the new repository. The skill names, the pinned `LOKF_SKILLS_REF` and this plugin's own name are unchanged; GitHub redirects the old paths either way.
- **A label hidden behind its own card.** The curator card's "a few at a time" was painted before the card that contains it; two labels in the plugins card came within 3px of their edges.
- **Both diagrams match the skills repository's copies byte for byte.**
- **The bundle's log keeps the name the skills repository had on each day.** The rename pass had rewritten entries written weeks before it; `CHANGELOG.md` was left alone, and the log is the bundle's own record.

## [1.1.2] - 2026-09-18

### Fixed

- **Retitling a pull request re-runs the release checks.** The title check told the author to retitle, but the workflow listened only for the default pull-request types, so a title change fired nothing and the check stayed red whatever the author did. The trigger now names `edited`.

## [1.1.1] - 2026-09-17

### Security

- **The sidecar's scheduled-agent wrapper restores `.git/config` and `.git/hooks/` on every exit.** The copy here predated the `EXIT` trap, so an agent that poisoned `core.hooksPath` and then failed, or a cancelled job, left it for the workflow's later steps to read.
- **The registrar gate reads a confirmation whole, not its `by:` line.** Re-dating an existing `human:` event, moving its `revision` or writing it in flow style added no `by: human:` line and so passed the old gate unseen. The gate also refuses a `human:` id it cannot look up, resolves a commit-shaped `revision` against the tree, and now runs under a top-level `permissions: {}` with no checkout credential on disk.

### Fixed

- **Two bundle concepts named a resource git ignores.** They pointed at the curator skill's installed copy under `.agents/`, which exists only on a machine that has it, so the new conventions gate failed on a clean checkout. Both now name the published file at the release the workflow installs.

### Added

- **The sidecar gains the preflight, the forge-free provenance gate and the conventions parser** - `knowledge-preflight.sh`, `knowledge-provenance.sh` and `knowledge-conventions.py` - plus `.lokf/.gitattributes`, keeping the bundle on LF so a Windows checkout gives CI's verdict.
- **A pull request that would release is held to its release notes and its title.** The `plan` job refuses an empty `## [Unreleased]`, which semantic-release itself skips on a pull-request event, and refuses a title with no releasing type, since a squash merge takes its commit subject from the title.

### Changed

- **The pinned toolkit is lokf 0.8.0**, and `src/lokf-vocab.json` is rebuilt from it. `npm run build-vocab` reads the schema from the sidecar's pinned toolkit, not a sibling `../lokf` checkout; `LOKF_SCHEMA` still overrides it. No plugin behaviour change.

## [1.1.0] - 2026-09-14

### Fixed

- **The curation policy's own table was only half readable.** `policies/knowledge-curation.md` names classes in prose ("Glossary terms", "people") but the parser matched literally, so `GlossaryTerm`, `AttestedComputation`, `Policy` and `Person` never bound - unnoticed while their intervals matched the defaults. The parse now ignores spaces and plural forms.
- **Deleting a concept's `## Open questions` section** left two blank lines behind when content followed it, failing markdownlint's MD012. One blank line now.

### Added

- **Known LOKF types** (*Settings → Type vocabulary*): the classes a concept's `type` may name, defaulting to the pinned schema's fifteen and refreshed on upgrade while untouched, as in KTL Registrar's setting of the same name. A bundle validated against a domain schema (`lokf validate --schema <file>`) lists that schema's classes here, since the schema sits outside the vault: they stop counting against the report's *Vocabulary fit* line, and `policies/knowledge-curation.md` can set a review interval for them.
- **`src/settings-model.ts`**: the settings shape, defaults and saved-data merge rule, moved out of the Obsidian-bound `main.ts` so the rule is a pure function the smoke test covers. A drift guard catches a settings control naming a setting that does not exist.
- **Smoke-test coverage of the write paths and the two record templates.** Both templates are asserted to produce records this project's own tooling accepts, and the policy template is parsed back with the plugin's own parser, which is what surfaced the table bug above.

### Changed

- **README rewritten around how to use the plugin**, as an extension of the [`lokf-agent-skills`](https://github.com/noelmcloughlin/lokf-agent-skills): an early notice that it works on the exhibition, never the workshop vault you already keep; *Where it works*, with the bundle as its own vault first; a four-step *Quick start*; *Using it* with the verb table; the command table; *Which folder is the bundle*; *Install*; *Settings*. Shared material - the role table, the library metaphor, the trust labels - now lives in the skills' README and is linked once, and host-by-host layouts move to `docs/for-the-curious.md`; no plugin change.
- **This repository's own sidecar follows the current `ktl-sidecar` templates**: `just lokf-link` creates the `knowledge_bundle` doorway link, now committed at the root, and the wrapper and both workflows describe the bundle's second name as the templates do. `.lokf/.gitignore` keeps Obsidian's workspace state out of git, and markdownlint and lychee skip the link's duplicate path; no plugin change.
- **`CONTRIBUTING.md` is a checklist again**, with the release pipeline and the signing guide documented once in the skills repository's `docs/` and linked from here. `npm run check` runs build, lint and smoke test together, the settings-tab and `createEl` lint rules are errors rather than warnings, and CI fails an action not pinned to a commit; no plugin change.
- The README says which line of defence this plugin's work is, and points readers who work under that model at the skills' page on the rest; no plugin change.
- **The registrar gate checks what `lokf validate` cannot**: `.lokf/scripts/knowledge-conventions.sh` from the sidecar templates (one ISO-date log heading per day, quoted timestamps, `verified` as a list, open questions in the curator's shape) and the justfile's `lokf-check-refs`, on every `.lokf/**` pull request; no plugin change.
- **`SECURITY.md` is a policy, not a threat model**: a surface table that links to the skills repository's `docs/threat-model.md` instead of restating it, held to a word budget by `npm run check`; no plugin change.

## [1.0.0] - 2026-09-13

### Changed

- **A vault with no bundle is left alone.** With nothing configured, a root `index.md` carrying a LOKF header makes the whole vault the bundle and a top-level `knowledge_bundle/` makes that the bundle, as before; a vault with neither now has *no bundle* - no report, no queue, nothing written, status bar *Curate: no bundle*, the panel says why - rather than being read as one whole-vault bundle. Mirrors KTL Registrar. The workshop is never mistaken for the exhibition.
- README trimmed: the *For the curious* section is now `docs/for-the-curious.md`.

### Added

- **Treat the vault root as the bundle** (Scope, off by default): the break-glass switch that restores the old whole-vault reading for a vault whose root `index.md` carries no LOKF header.

### Fixed

- `npm run lint` failed on `.github/scripts/changelog-release.mjs` (outside ESLint's project); it now passes.

## [0.3.0] - 2026-09-12

### Added

- **Bundle detection for the sidecar convention.** A top-level `knowledge_bundle/` with its own `index.md`, in a vault whose root `index.md` carries no LOKF header, becomes the bundle root with nothing configured - the health line and queue then cover only the bundle. Kept identical to KTL Registrar.
- **Semantic release.** The version is computed from Conventional Commits on `main`, and `CHANGELOG.md`'s `## [Unreleased]` section is promoted into a dated heading and used as the release notes; `manifest.json`, `package.json` and `versions.json` bump as they always did. The resulting tag runs the same build, attestation and draft release as before, and a hand-pushed tag still does too. See [CONTRIBUTING.md](CONTRIBUTING.md).

### Changed

- **A dot-folder bundle root is accepted, not refused** - a community plugin can expose one to Obsidian's index. The report checks the live index first and explains an absent root instead of assuming.
- **"How this fits" rewritten** around one desk that is always the person's: this plugin is the curator's assistant, KTL Registrar the registrar beside it. It covers both ways of reaching a bundle - the doorway opened as its own vault, or a real `knowledge_bundle/` folder inside your own vault - and names the vault the **workshop**, the bundle the **exhibition**: what a person confirms goes on exhibit.

## [0.2.0] - 2026-09-11

### Added

- **Look up a LOKF field** (command): a searchable reference of the LOKF frontmatter fields and what each expects - so a curator unsure what a property means can look it up in the editor (Obsidian's Properties widget has no per-property description API). Descriptions come straight from the schema's own slot definitions via a pinned vocabulary manifest (`src/lokf-vocab.json`, filled by `scripts/build-vocab.mjs` from `lokf vocab --all --json` or `lokf.yaml`); `src/fields.ts` only chooses which fields to surface and in what order, so the wording never forks from the schema. A smoke test asserts every surfaced field is a real schema slot and that each description stays modal-sized. Ported from KTL Registrar to keep the two plugins in step; import-free (of Obsidian), Node-tested `src/fields.ts`.
- **Shared trust-tier label** (`src/trust-label.ts`): one import-free vocabulary - *Confirmed* / *Automation* / *Unchecked* / *Draft* / *Retired* - shared by the status bar, inline marker, and review card. The status bar now shows the active note's tier beside the confirmed count (e.g. `Draft · 3/12`).
- **Inline trust marker** (Settings → In-editor): a CodeMirror 6 badge on a concept's frontmatter showing its tier as you edit, derived live from the note's text (Source mode only). `@codemirror/*` added as types-only devDependencies (external at runtime).
- **Handoff hint** (§5): one phrase for where a concept sits in the librarian → curator → docent loop - *Drafted by the librarian*, *Has open questions*, *Edited since confirmed*, *Past its review date*, *Confirmed by `<id>` on `<date>`*, or *Not yet checked* - on the queue's "why" line and the marker tooltip (`handoffLabel`); `TrustRecord` gains the confirming actor/date and `generated.by`.
- **Frontmatter value autocomplete** (Settings → In-editor): an `EditorSuggest` for hand-typed values - the `human:<curatorId>` actor, the lifecycle `status`, and dates for `at`/`stale_after` - never key names (import-free `src/suggest-context.ts`).
- **Review commands + keyboard access**: "Review the next concept in the queue" and "Review the active note" open the review card (never a blind verdict); queue cards are keyboard-operable (`role="button"`, Enter/Space, focus ring).
- Recognizes the KTL Registrar-generated `diataxis.md` map as a reserved bundle file, so it never appears in the trust report or review queue as an unchecked concept.

### Fixed

- **The concept-type vocabulary now tracks the pinned schema.** `src/bundle.ts` derives its known LOKF classes from the schema manifest (`src/lokf-vocab.json`) rather than a hard-coded list, so `Role` - a valid concept type the list had omitted - is no longer wrongly flagged as "doesn't fit the built-in vocabulary", matching KTL Registrar; the curation-policy-table parser reads the same list. (The `ktl-curator` skill's "14 classes" wording lives upstream in lokf-agent-skills and should be refreshed there.)

## [0.1.0] - 2026-09-11

### Added

- Initial `ktl-curator`, a fresh identity forked from KTL Registrar release/0.3.0 (manifest, package, and plugin id all its own): a read-only trust report (health line, ranked "worth ten minutes today" queue, open questions) and a one-concept-at-a-time review session writing **Confirm** / **Send back** / **I corrected it** / **Retire** / **Later** into frontmatter and `log.md`, per the skill's `trust-fields.md` / `review-session.md`. Adds the `Create curation policy` and `Record something missing` commands and multi-bundle-root scope (from KTL Registrar's `bundle.ts`).
- `npm run smoke-test`: runs `bundle.ts` / `trust.ts` / `edits.ts` under plain Node against a fixture bundle covering every trust-label state, including the guardrail that each verb touches only its own keys.

### Fixed

Pre-release, from reviewing the first implementation against the plan:

- Verdicts silently no-op'd for any concept outside the top-`queueSize` queue (the card looked its record up in the queue, not among all scanned concepts).
- The **Due soon window** setting was ignored (30-day window hardcoded); reliance counting ran per-bundle so cross-bundle citations counted for nobody (now one IRI-keyed id map across every bundle); a cached `base_iri` was never invalidated after a root `index.md` edit.
- The day's `**Curation**` tally resumed from an earlier day's line; a `https://` source was mangled on resolve (the `:` read as a line separator); "N more not yet checked" over-counted; body edits used read-then-write instead of atomic `vault.process`.

### Changed

- Verbs refuse to write to `index.md` / `log.md` and say why; "Wrong - I corrected it" asks "the note hasn't changed - did you mean Confirm?" instead of staying disabled; the review card shows every recorded source, `fields`/`distribution` counts for tables, and a collapsible open-questions list; the feedback line reports how many entries wait, or "not reachable from this vault".
