# Five Cases · 20-hour implementation plan

**P5.5 scope freeze · 21 December 2026.** The schedule and prompts below are historical estimates. Use the current phase request and [handoff](BUILD_STATUS.md) for actual versions, permissions, evidence and remaining budget. P6 is verification only.

Use this file to run **one phase per fresh Codex conversation**. Copy the original prompt for the current phase and read its marked amendments alongside it. Each prompt assumes the repository files are present and requires no prior chat. If using a remote Codex workspace, make the same working tree and authorized tool environment available in each phase.

**Outcome** — A Jira Cloud employee opens Five Cases, practices a judgment from historical comments, removes a clue to reconsider it, then sees a freshly authorized continuation. A working installation and a persuasive video are part of the deliverable. Submit in Apps for Business Teams. Optional Best Agents only if tested. No Marketplace listing of the judging app.

## 1. Time and operating rules

[Devpost deadline](https://codegeist2026.devpost.com/rules) is Tuesday 22 December 2026 at noon PST (UTC−8). Add 13 h 30 min for IST. **Wednesday 23 December 2026 at 01:30 IST**. Calculation at 03:48 IST on 21 December gives 24 h to 03:48 on the 22nd plus 21 h 42 min to cutoff, **45 h 42 min total elapsed budget**. Recalculate from the actual current time at every phase. This plan assumes 20 productive hours across two days, including deployment, testing and submission, with up to three extra productive hours available only for recovery.

**Base schedule, IST.** Breaks are deliberate. Shift the blocks for actual availability while preserving the dependency order. Keep the 22 December evening for delivery. The 21:00 submission target leaves 4 h 30 min wall-clock margin. Using all three reserve hours after that target would still leave 90 minutes. Never plan to use the last 90 minutes for feature work.

| Phase | Start and finish | Hours | Cumulative | Depends on | Deliverable |
|---|---|---:|---:|---|---|
| P0 | Dec 21 · 09:00–10:30 | 1.5 | 1.5 | Authorized account and dev site for hosted checks | Host, scope and source viability |
| P1 | Dec 21 · 10:30–13:00 | 2.5 | 4.0 | P0 layout and captured shape assumptions | Tested deterministic compiler and fixtures |
| P1.5 · completed locally | Dec 21 · 06:29–06:43 actual | 14 min from unused P1 time | Included in 4.0 | P1 compiler and projections | Deterministic decision detection and regression corpus |
| P2 | Dec 21 · 14:00–17:00 | 3.0 | 7.0 | P1.5 compiler, P1 projections, P0 consent | Real discovery and authorized reveal |
| P3 | Dec 21 · 18:00–20:30 | 2.5 | 9.5 | P2 contract | Complete, plain interactive app in Jira |
| P4 | Dec 22 · 08:00–11:00 | 3.0 | 12.5 | P3 vertical slice | Polished design, contrast if viable |
| P5 | Dec 22 · 11:30–13:00 | 1.5 | 14.0 | P4 green, eligible Rovo tenant | Conditional Rovo coach or reliability work |
| P6 | Dec 22 · 14:00–16:30 | 2.5 | 16.5 | Feature freeze | Production build and installation verification |
| P7 | Dec 22 · 17:30–21:00 | 3.5 | 20.0 | P6 install link | Recording, submission and verification |

Phase IDs P0–P7 refer to time blocks. Product priorities P0 and P1 in [PRD](PRD.md) mean required and optional. A failed optional feature consumes no time from P6–P7.

### How to work with Codex

- Use a single integration branch and a clean checkpoint at each boundary. Keep installed app identifiers stable. Do not direct two agents to edit the same manifest, schemas or lockfile simultaneously. Independent test review can run alongside a UI change.
- Have the coder read [AGENTS](AGENTS.md) and the relevant sections of [PRD](PRD.md), [Architecture](ARCHITECTURE.md), [Design](DESIGN.md) and [Testing](TESTING.md). Each phase ends with changed files, actual commands and results, hosted evidence, elapsed/remaining budget, cuts and the next blocking action. Keep a compact development handoff in the working tree during implementation, e.g. `BUILD_STATUS.md`. No private records, credentials or signed links.
- Check the clock at start, halfway and at the stop condition. Work from an acceptance test. Prefer direct changes over scaffolding a generic rules framework. If blocked on human authentication, continue local fixture or UI work and mark the integration unverified. Never claim success based on a mock.
- The entrant owns API-token entry, rights and eligibility declarations, external publication and final submission. The prompts authorize local development for the named phase when subsequently used. They do not automatically authorize account creation, remote changes, production deployment or public posting. Use actual current authorization and minimize handoffs.
- Start the slow administrative work early. Check the Devpost form, YouTube upload ability, site-admin availability, Rovo visibility and recording software in P0. Reserve an independent tester or site as soon as possible. Do not wait for the tester to build the solo experience.

### Critical cuts

| Condition | Response |
|---|---|
| Page loads but real API paths still unverified by hour 2 | Keep local progress going. Prioritize the minimal current-user Jira call over visual polish. Remove P5 from the commitment until it passes |
| Recent search yields zero | Check JQL, index lag, project type shape, ADF and tuple of comment timestamps. Run older search and an authorized staged thread. Keep untouched and staged results separate |
| Still no end-to-end live case by hour 9.5 | Day two begins with the live path. Cut AI, then automatic pairing. Keep the single-clue challenge and honest examples |
| Fewer than 8 productive hours remain | Freeze scope immediately. Spend at most two hours repairing the core, then preserve at least six hours for release and video |
| Fewer than 6 hours remain | Stop feature work. Run critical access, leakage, install and demo checks, record one continuous take and submit the defensible scope. Do not ship a known unsafe path |
| App works but secure reveal fails | Fix authorization and projection first. Reduce candidate count and skip comparison. Never move the full record to the browser or change to app-user reads |
| Sharing blocked | Verify production deployment, unlicensed app ID, Distribution → Sharing and Jira selection. If already licensed/submitted, follow the [unlicensed copy procedure](https://developer.atlassian.com/platform/forge/distribute-your-apps/) only with authorization. Retest and update the exact ID and link |
| Rovo agent is unreliable | Remove its UI, handlers and manifest modules. Leave the complete deterministic debrief. Update video, instructions and bonus selections |

When extra time exists, spend up to 90 min on an unfamiliar workspace and better retrieval, 45 min on access and narrow-screen regression, and 45 min on the recording or upload. That is the entire three-hour reserve.

## 2. P0 · Prove the host and the data · 90 min

**Work** — 15 min for accounts, versions and form inspection. 25 min for the smallest Custom UI shell. 30 min for deployment and a read-only probe. 20 min to inspect an approved thread and check Rovo/distribution feasibility. Provisioning can overlap setup. The [Codegeist resources](https://codegeist2026.devpost.com/resources) describe a seeded development site. Use the more specific [Forge CLI requirements](https://developer.atlassian.com/platform/forge/getting-started/) for Node. Use a separate safe test site for a real installation. Never ask for an API token in conversation.

**Exit** — A working Jira page and a current-user read of an ordinary issue and comments, or a named blocker and the local interface tested against the documented shape. Confirm KVS availability without persisting content. Verify an unedited timestamp and a usable project-type check before calling the probe complete. Begin with untouched records before staging A/B.

### Fresh Codex prompt · P0

```text
You are implementing phase P0 only of Five Cases for Atlassian Codegeist 2026. The repository contains AGENTS.md, PRD.md, ARCHITECTURE.md, DESIGN.md, TESTING.md and IMPLEMENTATION.md. Read AGENTS, this phase, the architecture host and discovery sections and the testing release gates. There is no prior conversation to rely on. Check the current IST time and working tree. Budget 90 productive minutes. Preserve all user work.

Build the smallest runnable Jira Cloud Forge Custom UI shell for a solo decision-practice product. Inspect installed Node, npm, Forge CLI and account status without printing secrets. Verify current CLI requirements from official Forge docs. Reuse a correct registered app when present, otherwise use the supported creation flow with authorization, staging outside a nonempty root if necessary. Never overwrite these documents or fabricate an app ID. Use TypeScript, React, a relative-path Vite build, one blank-layout jira:globalPage named Five Cases, one resolver and the two approved scopes from ARCHITECTURE. Provide reproducible root commands for build, typecheck and tests. Add a minimal host theme-aware state.

Prove one current-user resolver read through @forge/api with route, enhanced Jira POST search, an ordinary project type check and a full comment page. Check spaceType JQL support and the fallback without that clause. Return only safe aggregate diagnostics in development. Never return an issue title, ID, comments, payload or user identity in this probe. Check a short-lived KVS write and read with nonpersonal dummy data if possible. Do not write Jira. Verify shapes for ADF, created/updated, permissions, issue identifier, project type and status category. Remove or isolate the temporary probe so it cannot ship. With authorized development access build, lint, deploy and install to the correct demo site and verify the page. Check Rovo availability without making it required. If authentication or site access is unavailable, complete the local shell and typed adapter boundary and state precisely what remains unverified.

Return changed files, checks with actual results, blockers, time remaining, safe observations about data shape and the smallest next step. Update the local handoff for P1. No ranking engine, full exercise, production deployment or submission yet.
```

## 3. P1 · Prove the pause · 150 min

**Work** — 30 min for shared contracts and five synthetic Jira-shaped threads. 45 min for ADF and timestamp eligibility. 40 min for earliest pause, continuation gates, quality and projections. 35 min for invariance and rejection tests. Stub only external boundaries. Pair selection can wait until P4.

**Exit** — The known A–E cutoffs and expected lenses work, two different endings cannot alter the pre-decision result, and an unsupported or insufficient thread produces no case. Domain functions have no dependency on Forge runtime modules. If time is short, narrow accepted ADF and skip optional pair selection.

### Fresh Codex prompt · P1

```text
Implement only P1 of Five Cases, the Jira decision-practice app. Start from the repository's AGENTS.md, BUILD_STATUS.md if present, IMPLEMENTATION.md P1, ARCHITECTURE.md sections 2–5 and TESTING.md sections 2–3. Check the working tree and remaining IST budget. You have 150 productive minutes. No prior chat is assumed. Preserve the registered app and existing work.

Create a strict shared type-only contract and pure, separately testable server domain functions. Use the five exact fictional threads A–E in TESTING as backend-only fixtures shaped like observed Jira REST v3 ADF. Do not put fixtures or hidden future text in UI imports. Normalize plain redacted evidence with bounded ADF traversal, stable sorting, visibility and author exclusions, unedited timestamp checks, complete-page checks and grouped ties. Freeze at the first eligible chronological group. Later explicit forks cannot move the pause. Require a substantive later observation. Reject unclear material. Derive the lens, score only early evidence and select up to five distinct candidates. Preserve fixed validated A–E sample order. Build explicit allowlisted early and late projections. Do not use mutable issue fields as evidence, do not score people, and leave optional matching for P4.

Write automated tests for all five cutoffs and lenses, rejected weak cases, equal instants, edits, hidden markers, oversize data and swapped continuations including later questions. Assert early deep equality for both valid futures and absence of canary strings and forbidden fields. Implement pure challenge copy keyed by move, pin, treatment and stance or a typed table for the client, with no dependency on later evidence. Never add a grading model.

Run focused and full available tests, typecheck and build. Report real outcomes, any deviations or retrieval limitations and what P2 must integrate. Update the local handoff. No new remote services, deployment, full interactive UI or AI.
```

## 3a. P1.5 · Deterministic Decision Intelligence · completed locally

**Amendment · 21 December 2026.** The intermediate phase used time left in the original P1 block. The other rows above retain their planned times and totals. All phase IDs, time-based cuts and the six hours reserved for P6–P7 stand.

**Implemented.** Compiler v2 combines a recognizable situation with an action question, a choice or evidence of a pending trade-off. It checks missing prerequisites, time pressure, conflicting reports, capacity, authority, scope and consequences. It handles nearby negation, rejects additional recaps, recognizes more recorded actions and suppresses cosmetic duplicates. See [Architecture §3](ARCHITECTURE.md#3-compile-an-honest-exercise) for the rules. The first complete qualifying timestamp group still freezes before the separate continuation check. Evidence minimums, ranking weights, five-case cap, four lenses, projections, neutral question and outcome-independent coaching remain intact.

**Evidence and limits.** All 242 local tests passed, including A–E at their original cutoffs and lenses. Across 41 additional fictional threads, v2 recovered 11/13 development positives, 3/6 reviewed validation positives and 0/5 fresh blind positives. Every recovered cutoff matched and all 17 negatives were rejected. The first holdout informed a revision, so only the final eight cases were blind to that revision. Both P1 and v2 missed all five positives there. Unfamiliar phrasing, indirect timing constraints and capacity comparisons remain weaknesses. Live yield and G1 remain open. [Testing §3](TESTING.md#3-automated-matrix) describes the regression checks.

## 4. P2 · Live discovery and separate reveal · 180 min

**Work** — 50 min Jira adapter, project gates and budget. 45 min session descriptors and reauthorization. 40 min resolver validation and retry receipts. 45 min integration tests and deployed smoke test. Use an adapter mock for failures plus a real host for the critical path. This is the highest-risk engineering phase.

**Exit** — The same operations handle live and sample input. A re-read changed after discovery fails safely. Independently altered choices cannot overwrite a receipt. If time tightens, limit discovery to four candidates, preserve fresh checks and support fewer returned cases. Do not put all case data in a client state object.

### P1.5 amendment · P2 discovery and revalidation

- Measure untouched Recent and user-selected Wide results separately before staging. Record safe aggregate counts for candidates read, eligible pauses and usable continuations. Keep built-in, staged and untouched evidence separate. Search terms must never influence the pause, ranking or coaching.
- Exercise the fixed date-bounded searches without relying solely on keyword matches. Wide already omits comment hints. For Recent, verify the existing same-window fallback under T23. The proposed six hinted plus two broader candidates remain an experiment for mock evaluation. A successful nonempty query does not trigger another search. Preserve T23, T24 and T30, including the budget for direct rechecks.
- Use the current compiler version (2 at handoff) in session validation. Recompile authorized source data and check version and digest before serving live cases, including reveal retries. Fail closed on mismatch. Preserve the existing bridge allowlists and test the five backend samples separately from the test-only corpus.

### Fresh Codex prompt · P2

```text
Implement only P2 of Five Cases. You are working in a repo containing AGENTS.md, PRD.md, ARCHITECTURE.md, IMPLEMENTATION.md, DESIGN.md and TESTING.md. Read AGENTS, current handoff, IMPLEMENTATION P2, ARCHITECTURE sections 2–4 and TESTING T17–T30. Inspect the P1 compiler and P0 Forge registration before changing files. Budget 180 productive minutes. No prior conversation is required.

Connect the pure compiler to Forge. Implement discover, open and reveal with the exact typed allowlists. Use trusted resolver identity and api.asUser().requestJira with route only. Implement enhanced POST search, fixed recent and older windows, type verification, ordinary Jira only, visible comments, bounded concurrency and deadlines, and direct source rechecks. Never use arbitrary JQL, customer IDs from the client, mutable title evidence, an asApp fallback or Jira writes. Store only random-handle-bound descriptors and commitment receipts in installation-scoped @forge/kvs. Implement 30-minute logical expiry, source digests that cover every eligibility field, fail-if-exists commitment and identical retry behavior. Re-read permissions and source before any reveal, including a duplicate. Support the same API for backend-only examples without Jira calls.

Cover altered source, wrong actor, edited or restricted comments, unknown project, expiry despite a stale row, timeout, rate limiting, empty result, invalid pin, idempotent retry and concurrent choice conflict. Inspect serialized output against future canaries. Ensure no session persistence of raw bodies or learner prose. Remove any P0 diagnostics from the release path. Use a minimal development-only invocation harness if necessary to verify a real Jira round trip on an authorized development site. Never expose it in production. If no site is accessible, complete mock tests and state the exact missing hosted proof.

Run tests, typecheck, build and Forge lint. Update the handoff with actual results and remaining risks for P3. Do not expand to Rovo, Marketplace, external APIs, broad deployment or full UI design.
```

## 5. P3 · Complete one session · 150 min

**Work** — 25 min bridge and local state transitions. 40 min pin, decision and private fields. 30 min hypothetical and debrief. 25 min loading, expiry, skip and restart. 30 min keyboard, retry and real Jira smoke. End day one with a usable exercise even if the visual details need work.

**Exit** — All core screens, a live discover → reveal flow, open for subsequent cases, two different responses and the one-clue fallback work. Confirm no prose leaves React memory. If only one case is available show one. Defer motion and side-by-side comparison.

### Fresh Codex prompt · P3

```text
Implement P3 only for Five Cases. Read AGENTS.md, any local build handoff, IMPLEMENTATION.md P3, DESIGN.md screens S0–S5, ARCHITECTURE.md resolver contract and deterministic coaching, plus TESTING.md T16 and T23–T29. Verify existing P2 response types and build commands. You have 150 productive minutes. No earlier chat is needed.

Build a usable Jira Custom UI vertical slice in React and strict TypeScript. The user starts a current-user Jira search or chooses explicitly fictional examples. Display only projected early excerpts with times. Make the learner choose one move, pin one evidence ID and write a nonblank reason in the tab. Freeze that response, remove the pinned clue or make a sole report unconfirmed, then ask Keep/Change/Unsure and one next check. Submit structured enums only. Reveal through the authorized resolver and show the dated outcome separately from neutral move/stance feedback. Use Forge router to open an actual source only after successful live reveal. Provide next case, skip, discard confirmation, finish and start over. Keep prose entirely in memory. Clear on expiry, invalidation, exit and mode change. Never bundle a sample ending or infer a correct action.

Handle pending requests, double click, stale response after mode change, consent failure, no results, older work search, rate limit, conflict and exact retry. Use semantic controls, labeled sources, focus and visible validation now. Write focused rendered tests and exercise the app in Jira if authorized. Confirm the user's private text never appears in bridge payloads or persistent storage. Time one complete real API-backed exercise. If unavailable mark the gap and test with a mock, clearly separated.

Run the verification commands and update the handoff for P4 with evidence, failures and time. No optional pairing, animation-heavy polish, Rovo or public release yet.
```

## 6. P4 · Make the interaction memorable · 180 min

**Work** — 65 min editorial layout, host light/dark tokens and mobile. 30 min pin removal, restoration, focus and motion. Up to 45 min for a simple genuine contrast. 40 min for accessibility and timed walkthrough. Keep paired recognition internal until both reveals. A failure here must not block the single-case experience.

**Exit** — A muted clip communicates the missing clue and return of history. Keyboard-only completion is possible. The single-entry branch remains honest. A/B are compared only when both completed and qualified. If pairing misses its gate, cut it and preserve good ordinary case navigation.

### Fresh Codex prompt · P4

```text
Implement only P4 of Five Cases. Read AGENTS.md and the current handoff. Review DESIGN.md in full, IMPLEMENTATION.md P4, ARCHITECTURE.md sections 3–5 and TESTING.md A–E plus T15, T25 and the hosted UX checks. Assume no prior chat. Budget 180 productive minutes. The existing P3 exercise and private-state boundaries are mandatory.

Make the app visually excellent within Jira Custom UI. Follow the token palette, restrained wordmark, readable timeline, two-column layout and narrow-frame behavior. The signature moment is the learner's own clue being removed with stable layout, a clear hypothetical label, then restoration and continuation on successful reveal. Preserve the one-entry unconfirmed-report branch. Use native keyboard controls, visible validation, focus transfer, reduced motion and good dark mode. Ensure no inferred solution or later text leaks into visual or accessibility markup. Test wide and narrow screens, keyboard and long content.

Once that works, time-box automatic pairing to 45 minutes. Use only early token overlap, same project and lens, and explicit opposing markers per ARCHITECTURE, with abstention and no extra Jira calls. Only show the comparison after both qualified reveals with a first receipt and local first-move and pin label. Do not save prior evidence prose or disclose a suggested reversal. Test the A/B sample, negations, conflicting markers, skip and missing matches. If this risks the core, remove pairing as a feature and document the cut. Do not fake it with random records.

Run tests, types, build and lint. Time the actual installed experience after permissions where authorized, separately describing natural, staged and sample runs. Report known visual or hosted gaps and update the handoff. No agent, public sharing or production change.
```

## 7. P5 · One conditional Rovo feature · 90 min

Only start the agent if the hosted case, permission boundary and user experience are green and Rovo is available. Otherwise use the full block for real-case retrieval and release regression. Do not compensate with a second AI vendor.

**Work** — 10 min capability and version check, 25 min agent/action, 20 min handoff consent, 25 min real interaction and disabled-path tests, 10 min keep/remove decision. If no working launch by minute 55, cut it. A short meaningful conversation is worth more than a module judges cannot use.

**Exit** — A working, clearly labeled fictional practice round responds to the learner and a changed condition. Otherwise ship Jira-only and omit the prize. Re-run build and manifest checks either way.

### Fresh Codex prompt · P5

```text
Execute P5 of Five Cases in this repo only. Start with AGENTS.md, current handoff, IMPLEMENTATION.md P5, ARCHITECTURE.md section 5, DESIGN.md S6 and TESTING.md optional agent gate. No prior chat. Budget 90 minutes maximum. Preserve at least six productive hours for release and submission. Inspect the clock, installed Jira path, permission tests and ability to use Rovo Chat before editing.

If the core is not green, if Rovo cannot be tested on a real authorized site, or if release time is at risk, skip the agent entirely. Use the phase to fix the highest-priority live retrieval, usability or reliability failure and record that Best Agents is excluded. Do not add a placeholder.

Otherwise implement a single same-app rovo:agent named Five Cases Coach with key five-cases-coach and one modules.action GET get-practice-card with a dedicated pure handler. Verify against current official Rovo module and bridge docs. Accept only validated business enums lens, move and stance. Return one fictional practice card with a changed condition and a relevant challenge from the documented table. No actual Jira or KVS call in the action, no written or retrieved history, no professional advice or performance grading. Instruct the agent to ask one question, wait, introduce one change, then challenge the user's reasoning with respectful feedback. After debrief only, check rovo.isEnabled, show a preview of the exact fixed outbound text and chat retention/review notice, then use explicit opt-in and same-app rovo.open. No notes, excerpts, identifiers, timestamps or company data in that message. Never wait for a model reply inside React.

Test category validation, blocked/disabled chat, cancellation, successful action use and two real turns on a permitted site. If launch fails by minute 55 or the agent is unreliable, remove the optional code and manifest changes you added without touching other work. Run tests, typecheck, build and Forge lint. Report the exact feature decision and evidence for P6. Do not submit, enable public sharing or claim a prize.
```

## 7a. P5.5 · Journey and release scope

Keep standalone practice independently usable after one case. P4.5 adds a single related case from the issue action. Require the [hosted return check](TESTING.md#contextual-rehearsal) before demonstrating it. P4.6 offers one optional question only on supported early evidence. P4.7 offers **Break my rule** after a qualifying reveal. A second commitment unlocks the comparison. That comparison covers P4.8 in full. No dashboard, scoring, alternative timeline or additional inference.

P5 stays optional on global Review with preview and consent. Verify the actual release host before making agent claims. Keep P4 comparison and the one-case route if any optional step fails. Test each retained path on the exact candidate. Earlier development results and mocked timings do not satisfy the release gates.

## 8. P6 · Test the exact judge build · 150 min

**Work** — 35 min regression and leak checks, 30 min hosted permission and failure tests, 25 min production deploy and sharing, 35 min independent link and instructions test, 25 min fixes and recheck. Confirm admin availability before starting. There is no time here for a redesigned flow.

**Exit** — Record G0–G5 status, marking the video and submission parts of G5 pending until P7. Have a working installation link, production identity, feature list and test instructions. Freeze the production version. If an external admin check is blocked, preserve that exact caveat and perform the strongest safe substitute.

### P1.5 amendment · P6 compiler regression

Within the existing regression block, rerun [the P1.5 suite](TESTING.md#p15-decision-detection) and applicable T01–T16 on the exact judging build alongside the full release checks. Verify A–E, complete ties, negation, recap rejection, duplicate handling, hidden markers and identical early output under opposing valid endings. Compare the three cohorts separately against the P1.5 baseline. Investigate new misses, false positives or shifted cuts before freezing. Inspect built assets, source maps and the hosted pre-reveal path for fixture and future leakage. Record the compiler version and observed results. G0–G5 still require their original evidence.

### Fresh Codex prompt · P6

```text
Run P6, the release verification phase for Five Cases. Read AGENTS.md, the current handoff, IMPLEMENTATION.md P6, TESTING.md in full and the current official Forge distribution instructions. Assume no prior conversation and inspect the working tree and actual manifest. Budget 150 productive minutes. No new features.

Run clean locked dependency installation, tests, type checks, production UI build, bundle leak inspection and Forge lint. Exercise real and example flows, an edited source, identity separation, KVS expiry, throttling mocks, keyboard and narrow layout, one-clue branch and optional features that survived. Use only authorized synthetic test data for recording. Distinguish staged Jira reads, untouched seed data and built-in examples. Resolve release-critical defects with small scoped fixes and rerun the affected checks. Do not change to app-user reads or client-held futures. Remove an unverified optional integration if necessary and record the cut.

Check the registered app ID, production target, Jira-only selection, lack of licensing or Marketplace submission and distribution status. If explicitly authorized for this account and environment, deploy the final build to production, enable external Sharing and verify the exact installation link on a non-contributor admin site with tunnel off. Otherwise prepare the exact console steps and complete all independent local work. Never create a public listing, regenerate an existing submitted link, impersonate an admin or post externally without authorization. Verify the actual host behavior after any major-version upgrade. State whether an independent installation was really tested.

Return a release report for gates G0–G5, actual commands, times, ship/cut features, remaining risks and precise human actions required. Record sanitized version and outcomes in the local handoff. Keep credentials, sensitive links and customer records out of tracked files. Provide judge instructions matching only features that passed. No Devpost submission or video publication in this phase.
```

## 9. P7 · Demonstrate, publish and verify · 210 min

**Work** — 25 min rehearse a real reproducible story, 50 min record, 35 min trim and caption, 20 min start upload and verify processing, 45 min complete submission, 35 min signed-out checks and confirmation. If editing runs late, use one clear screen recording with narration. Start upload before perfecting the text.

**Exit** — A public, under-five-minute English YouTube demonstration, tested installation URL, correct app ID, truthful feature and bonus write-up and verified Devpost submission. The public checklist includes additional form fields. See [the official update](https://codegeist2026.devpost.com/updates/47935-one-week-left-your-codegeist-submission-checklist). A saved draft is insufficient. After the deadline preserve the exact judging version and all access.

### Fresh Codex prompt · P7

```text
Handle only P7 of Five Cases, the Codegeist 2026 release presentation and submission phase. Read AGENTS.md, the real P6 release report and handoff, PRD.md competition section, TESTING.md sections 6–7 and IMPLEMENTATION.md P7. Inspect the current deadline, official rules, public final checklist and actual shipped behavior. No earlier conversation is assumed. Budget 210 productive minutes. Target submission by 21:00 IST on 22 December 2026. Absolute cutoff is 01:30 IST on 23 December 2026.

Create a factual 3:15–3:45 English demo script, timed shot list, short Devpost pitch, feature explanation, Forge implementation explanation, Business Teams rationale, judge installation/test instructions and a compact form checklist. Use the replacement shipment decision, pin, hypothetical and historical disagreement. Show an actual current-user Jira read with clearly disclosed fictional data. Distinguish staging from built-in examples. Use the real verified app ID and installation link only where appropriate. No unsupported metrics, fabricated outcome claims or untested integrations. Include Best Agents only if P6 confirms the live agent and P7 captures its footage. Remove every absent feature from the script. Check dates, eligibility questions, ownership, survey, start date and truthful AI usage disclosures with the entrant.

If authorized and the required tools/accounts are available, help record and validate the working application, verify a public YouTube video under five minutes, verify the exact judge installation and complete authorized submission steps. Public upload and Devpost submission each require actual authorization. Leave identity and eligibility attestations to the entrant. Never invent missing personal details, access or confirmations. If external work is blocked, finish all independent materials, state the missing action precisely and prioritize the shortest path to an accepted submission. A draft is not a submitted entry.

Return the real submission status, confirmation if observed, test evidence, remaining critical actions and time to deadline. Do not add app features, regenerate a shared link, alter the frozen production build or start a Marketplace listing. Preserve judging access through the official judging period.
```

## 10. Final management decision

At hour 9.5, insist on a complete live attempt before styling further. At hour 12.5, decide whether Rovo earns 90 minutes. At hour 14, freeze features. At hour 16.5, the story must already be reproducible by a judge. The MVP is a useful, trustworthy learning loop. Scope cuts are successful when they protect that loop and the submission deadline.
