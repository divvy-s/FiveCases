# Five Cases · Verification, demonstration and release

**Scope** Codegeist 2026 Jira Cloud app. Every run starts **unverified**. Never convert a planned check, simulated error or fictional outcome into a claim about a live tenant.

**P5.5 status.** [The handoff](BUILD_STATUS.md) separates earlier staged API-backed standalone runs from the outstanding hosted issue-action test. Verify each release gate on the exact candidate.

## 1. Release gates

| Gate | Evidence required | Decision |
|---|---|---|
| G0 · Host | Jira shows the deployed page. Signed-in access, enhanced search, real comment shape, project type and KVS options confirmed or specifically flagged | Resolve integration before building features that depend on it |
| G1 · Integrity | At least one real API-backed case from a permitted Jira project works. Two valid endings produce identical early evidence. Before authorized reveal, no later text, raw Jira identifiers or sample endings reach the client. Local evidence labels and opaque handles are expected | Block the release if broken |
| G2 · Safety | Same-user checks, second-user or isolated binding tests, source mutation, restricted material, expiry and idempotence pass. No prose sent to storage, telemetry or AI by the app | Block unsafe paths. No broadening privileges |
| G3 · Experience | Keyboard-only decision, doubt and reveal work. Error and sample paths have a way out. Timed live debrief and a verbalized next check within 300 s on a qualifying site | Simplify copy and steps before extras |
| G4 · Optional features | Contrast tested in sequence, after a skip and with a direct attempt to reveal the second case first. Only a completed pair shows a comparison. Rovo tested on a real supported site, with disabled and failure paths exercised | Remove any unverified optional feature and associated claims |
| G5 · Submission | External installation tested, judge instructions reproducible, public YouTube playback under 5 minutes, required fields complete, submission confirmation saved | A draft, localhost build or CLI-only installation does not pass |

Record results with fields **ID, build/version, host or mock, data origin, observed behavior, elapsed seconds, pass/fail/blocked, fix or remaining limitation**. Use synthetic identifiers and counts. Never attach secrets, private excerpts, raw network exports, customer data or credential-bearing URLs. Retest the production build after the last material change.

## 2. Canonical demonstration corpus

Create these five **fictional** threads as backend-only fixtures in the implementation phase. Mirror the verified Jira v3 shape, including ADF paragraph/text bodies, numeric string IDs, non-app author type, no visibility restriction or security level, explicit timestamps, project type and Done category. Use the same eligible ordinary business project for A and B. Sample issues never link to real Jira. Use 8–12 December 2026 respectively. Times below are IST (+05:30). Set updated equal to created on unedited comments, and set the issue update at or after the last comment. Each row below represents a separate comment. Keep the texts complete.

### A · Replacement with evidence of dispatch

| Local time | Expected slot | Fictional comment |
|---|---|---|
| 09:04 | E1 | A customer wants a replacement before the 4 pm cutoff. The order is missing from the dispatch dashboard. |
| 09:12 | E2 | The carrier shows a pickup scan for the original parcel, but the dashboard is blank. Should we release the replacement now? |
| 09:26 | L1 | We released the replacement to make the afternoon collection. |
| 16:40 | L2 | The customer reported that both parcels arrived and asked how to return one. |

Expected lens **repeat**. E1 alone is shorter than 110 characters and has no explicit fork. Pause at 09:12. Pin E2, Verify, “The first parcel may already be moving. A second could duplicate delivery.” Keep, “A blank dashboard is still uncertain. Ask the depot whether the first parcel has left.” A different historical move must never produce an incorrect-answer treatment. The comments establish a sequence. They cannot prove that waiting would have prevented a duplicate.

### B · Same request, different carrier state

| Local time | Expected slot | Fictional comment |
|---|---|---|
| 10:02 | E1 | A customer wants a replacement before the 4 pm cutoff. The order is missing from the dispatch dashboard. |
| 10:09 | E2 | The carrier shows label voided for the original parcel, but the dashboard is blank. Should we release the replacement now? |
| 10:21 | L1 | The depot confirmed that the original parcel was still on the shelf. We released one replacement. |
| 17:05 | L2 | The customer reported receiving one parcel. The original is back in stock. |

Expected lens **repeat**, opposing markers, sufficient shared early words. Pin E2 and allow Act, Verify or a reasoned alternative. A voided label alone might still be inadequate proof. Ask “Which independent check, if any, would make it safe to go ahead?” Do not tell the learner they must switch. On the second debrief compare A/B only when both were completed. Sample A precedes B even if a live search would sort them differently.

### C · A valid decision with no verified result

| Local time | Expected slot | Fictional comment |
|---|---|---|
| 11:02 | E1 | The campaign is due at noon and the owner is away. The team has approval for last week's wording. |
| 11:06 | E2 | Approval pending for the revised claim. Can we publish the previous version instead? |
| 11:19 | L1 | We escalated the wording question to the campaign owner and paused the scheduled post. |

Expected lens **permission**. No inference of approval, correctness or eventual publication. “Done” is deliberately uninformative. Try Escalate and Keep. A useful response asks what decision authority is missing.

### D · Scope of disruption

| Local time | Expected slot | Fictional comment |
|---|---|---|
| 13:02 | E1 | An import job is blocked for one region. The next batch is due in twenty minutes. |
| 13:06 | E2 | Two other regions have healthy queues, yet the same version runs everywhere. Should we continue the rollout to all regions? |
| 13:16 | L1 | We paused only the affected queue and checked the shared worker. |
| 13:34 | L2 | The worker reported normal processing outside the original region. |

Expected lens **scope**. Neither restricting the pause nor widening it is automatically correct. This has conflicting scope phrases, so do not force pairing. Try Hold and Unsure, then ask what would indicate a wider problem.

### E · One initial entry, mistake corrected

| Local time | Expected slot | Fictional comment |
|---|---|---|
| 15:00 | E1 | A supplier request for a revised delivery date is due today. The receiving team says capacity is unclear. Should we promise the earlier date? |
| 15:25 | L1 | We sent the earlier date to the supplier before hearing from the receiving team. |
| 15:48 | L2 | The receiving team confirmed the dock was full. We sent a revised date. |

Expected lens **general**. E1 is self-contained. Test the unconfirmed-report hypothetical instead of removing all context. Ask what evidence would make a commitment defensible. Never label an employee negligent.

### Prove the real path independently

On an authorized **test** site create ordinary Jira business or software issues manually via Jira's own UI. The app remains read-only. Set deliberately revealing summaries such as “Replacement duplicated” to catch title leaks. Add A and B as separate sequences of plain, unedited comments, then transition each to a Done-category status. Confirm distinct actual timestamps. If the host adds time metadata automatically, accept those times instead of inventing historical dates. Do not use a service project, staff names or private customer records. Wait for Jira indexing and check the signed-in user's search. Test an additional fresh paraphrase without hardcoded keywords in the title.

For a strong live proof, use a separate synthetic issue with a distinct paraphrase of both the early A comments and its later observation, then edit the later comment **between** loading and revealing in another tab. Expect invalidation. Add a new unedited observation before rerunning. Keep the principal recording fixtures clean. Never change existing organizational work to make a demo pass.

Measure three separate cohorts. **Untouched** refers to existing demo-site or approved organization threads, identifying seeded data explicitly. **Staged live** refers to developer-written test content loaded through real Jira APIs. **Built-in** refers to the app's backend examples. Report each truthfully. A staged run demonstrates integration. It cannot establish natural discovery yield.

## 3. Automated matrix

Use Vitest with fixed clocks and deterministic adapters. Add focused UI tests with React Testing Library. Prefer parameterized cases to snapshots of enormous responses. High-priority suites must run without Forge credentials. Include assertions on negative space, especially keys and payload bytes that must never appear.

| ID | Input or action | Expected invariant |
|---|---|---|
| T01 | Run A–E through the real normalization and selection functions | Expected evidence IDs, cutoffs and lenses above. All have a continuation. No special-case branch in the compiler |
| T02 | Reverse comment order, use equivalent timestamps with different offsets, duplicate normalized text | Stable chronology and display IDs. Duplicates collapse at first occurrence |
| T03 | Two comments share a timestamp at the proposed cut | Whole group belongs together. If group exceeds prefix cap, skip that pause. Never split by ID |
| T04 | Missing timezone, duplicate ID, update earlier than creation, malformed ADF or missing total | Reject the malformed candidate or entry per architecture. Never guess a timestamp or silently truncate a page |
| T05 | E2 edited after cutoff, L1 edited, old event deleted, imported recap with “turned out” or “root cause” | Edited rows excluded entirely, obvious spoilers rejected. Insufficient viable evidence yields no case |
| T06 | Only closing status, “thanks”, app comments or one opening request | Abstain. Never manufacture a lesson or result from Done |
| T07 | Include unsupported media, link marks, mentions, emails, phone numbers, keys, code and possible credentials | No active link, executable markup, unsupported block rendering, secret or raw author object. Test redaction against representative international formats |
| T08 | Append a contradictory fact to an overly long entry, exceed node/depth bounds | Skip oversized or ambiguous entries. No clipped negation |
| T09 | Put different unique sentinel strings in summary, updated description, role-limited comment, later comments, current status and source URL | None present in early response JSON, DOM, accessibility names, UI logs or static production assets |
| T10 | Same prefix, later comments alternatively report success, failure or a follow-up question plus later action | Deep equality on early case, cutoff, prompt and feedback. Ignore random handle and expiry. Do not compare different eligibility sets |
| T11 | First two entries meet uncertainty rule, an explicit “should we” follows later in one branch | Freeze after the first two in both branches. A future question cannot move the cut |
| T12 | More than three eligible later updates | First two and last returned only after reveal, with visible omission flag. If the sole action would be omitted, abstain |
| T13 | Two candidates have identical prefixes and different endings | Suppress duplicate prefix in one set. No scoring by how dramatic the result is |
| T14 | Different eligible counts 0, 1, 2, 5 and 8 | Honest EMPTY or count 1–5. First case order stable. No hidden padding or sample mixing |
| T15 | A/B, unrelated same-lens pair, cross-project items, negated “no pickup scan”, both marker sets | Only genuine marker opposition with overlap and same project qualifies. No disclosure of contrast before the second reveal |
| T16 | Four moves × three stances with different valid pins, removal and reliability treatments | All 12 combinations per treatment return neutral specific prompts. No dependence on hidden outcome, spelling, prose length or match with history |
| T17 | Missing/extra request fields, user-supplied JQL or issue IDs, invalid pin, bad UUID, index overflow | No arbitrary fetch, crash or leaked data. Typed error or inaccessible response |
| T18 | Other account uses the same UUID or same user on a second installation | Bound record cannot be resolved. No source existence oracle |
| T19 | Viewer loses permission, project changes to service type, visibility changes, author classification changes, digest changes or an issue moves | Fresh check blocks replay, display clears, no old continuation is returned |
| T20 | Clock just before, at and after expiry, expired row still physically present | Logical expiry enforced before and after reads. Receipt TTL never extends usable session |
| T21 | Double submit identical choices, network loss after successful write, concurrent different choices | Exactly one first commitment. Same choice safely retries after revalidation. Conflict produces no alternate reveal |
| T22 | Sample mode, no Jira permission to individual items, no eligible live content | Samples use no Jira read and cannot expose live keys. Mode always obvious. A broken Forge installation is a separate failure |
| T23 | Zero Recent hits, nonempty but unusable hints, Jira 400 on text query, 401, 403, 404, 429 with Retry-After, 5xx, dropped request, storage failure | Allow one same-window fallback after zero Recent hits, no usable case in up to four eligible targeted scans, or a supported JQL field/syntax error. Retain the type check with every query. No privilege escalation, hot loop or unconfirmed reveal. Retry respects cooldown |
| T24 | 24 search hits, missing types, 31 visible comments, repeated project IDs, exhausted budget | Up to 8 issue comment scans, 4 discovery project lookups, concurrency ≤3. Full-page checks and current direct revalidation still enforced |
| T25 | Switch live to samples while waiting, double click, skip first case, expire mid-response or refresh | Ignore stale completions and duplicate events, no comparison after skip, no draft restored from storage or page history, no old check on Finish after a skip |
| T26 | Paste long strings, emoji, whitespace and HTML-like text into both fields | Trim validation works. Escaped text stays in tab memory. No arbitrary input in bridge request, KVS, URL or log |
| T27 | Inspect action call across enabled/disabled agent, cancellation, invalid labels and direct chat launch | Only enum payload in explicit message. No raw ticket, user note or key. Disabled chat cannot block debrief |
| T28 | Role-restricted, service desk, non-null security, unknown project type or missing permissions | Filter as designed, before hydrating unsupported projects. No restricted evidence even for a privileged tester |
| T29 | Change the continuation after an earlier successful reveal then retry same commitment | Recheck occurs again. Old receipt never overrides revocation or a changed source |
| T30 | Wide query captured by mock and new search starts | Older updated range only. Never claim there is no usable work in the entire site |

**P2 retrieval amendment for T23–T24 and T30.** Test four noncompiling targeted threads followed by a novel implicit case on the broad page. Repeated IDs must consume no additional scans. Inspect novel IDs first, then unused targeted candidates. A first-batch success keeps the remaining scans targeted. A successful Recent fallback drops only the comment filter. A recognized syntax or field rejection drops both optional predicates. Test two empty pages, duplicate-only results, exhausted time and call limits, and a failed second query. Never issue a third search, broaden for access, throttling, service failure, source change or revalidation, or automatically enter Older. Prove the combined cap of two pages of 24, four project lookups, eight unique scans, three concurrent requests and 17 requests including direct validation. Report hits, scans, pauses and usable continuations separately by window and data origin.

**Important distinction for T09** — Later text must appear only in authorized reveal responses. A browser running a development test fixture may include test data in tooling. Check the actual production UI bundle, source maps and network payloads independently. Inspect display IDs, accessible text, hidden nodes, analytics, URLs and error messages. Network capture review should use fictional content and stay local.

**Semantic review beyond automation** — Read at least five candidate prefixes without their endings if available. Record whether a reasonable person could describe the problem, choose two plausible moves and identify a relevant fact. Have a second reader inspect for spoilers if available. Verify all later excerpts against Jira after revealing. If no reviewer or natural cases are available, say so. Suppress misleading patterns even if this reduces yield. A perfect fixture run cannot establish absence of semantic leakage.

### P1.5 decision detection

Run `npm test -- tests/signals.test.ts tests/evaluation/detection.test.ts --silent=false` for the focused regressions and per-cohort metrics. The 41 additional fictional threads stay under `tests/evaluation`. They never enter the five examples. The original 22 development cases informed rule changes. After its first evaluation the 11-case holdout became a reviewed validation set. Eight fresh cases were reserved for the final blind check. All are now regression data. Future claims of generalization require fresh unseen examples.

Measure the whole compiler including filtering and the displayed continuation. A positive needs a case, and every returned positive must also match the labeled first complete group and its redacted excerpts. Count exact cuts over **all** expected positives, including misses in the denominator. Count accepted retrospective negatives separately. Report undefined precision when there are no predictions. Use 2TP / (2TP + FP + FN) for F1. Keep A–E separate.

Require zero false alarms, no wrong cuts, stable output and no new misses on recovered cases. Known misses can become hits. Passing this suite does not establish recall on unfamiliar discussions. Recheck built UI assets for evaluation IDs, excerpts, A–E text, hidden markers and source maps. Preserve T09–T14 and test cosmetic duplicates alongside negated or changed clues. P4 owns actual comparison selection.

**P6 amendment · regression baseline.** On compiler v2, A–E passed 5/5. The exact-cut counts were 11/13 development, 3/6 reviewed holdout and 0/5 final blind, with zero false positives among 17 negatives including six recaps. Check the known misses by ID in `tests/evaluation/detection.test.ts` so new hits cannot hide losses. Preserve the original release gates and verify the production bundle and hosted T09 independently.

## 4. Hosted integration and UX

**P2 amendment · discovery coverage.** In T23–T24 and T30, verify both nonempty Recent branches. A usable first batch keeps the search targeted. Four unsuccessful eligible scans or exhaustion of the targeted page permit the same-window broad query within budget. Also test zero hits, the permitted syntax fallback and explicitly selected Wide. Confirm distinct issue IDs, all existing limits and fresh rechecks. Compare search hits, comment pages read, pauses and usable continuations using safe aggregate counts only.

### Minimum hosted run

1. On a Forge demo development site verify the installed global page appears under Jira Apps, opens without a blank iframe and honors host theming. Confirm actual project and comment response shapes without committing a response dump. Inspect whether comment timestamps agree on unedited records.
2. Run Recent and Older **before** creating demonstration records. Record timing, projects eligible by type, candidates inspected, usable case count and aggregate rejection reasons if available. Use developer-only coarse instrumentation. Record a zero. Avoid loading more work than the bounded design to improve the headline.
3. Create the staged A and B issues manually in a permitted test project. Confirm the search indexes them. Load as a non-admin user with Browse access if available. Pin E2, Verify and Keep. Compare projected dates, excerpts, source key, actual issue navigation and recorded choice. Restart and choose Act and Keep to demonstrate non-hardcoded coaching.
4. Test a second identity without Browse access if possible. Also test a restricted comment under a user who could otherwise see it. Remove access or edit the source while the first viewer is deciding in a second tab. Confirm revalidation. If a real second identity is unavailable, mark this blocked and separately document the mocked binding and live source-change checks. Do not claim a multi-user pass from a simulation.
5. Use a nearly empty site or empty authorized project set to exercise honest empty state and five examples. Examples must work on the installed production app, including when chat is off. Altering a production manifest to fake an empty result is prohibited.
6. Reload during a draft, navigate away and back, use Skip and End, test single-case finish, all-skipped exit, first-case skip followed by second and a second session with a different source. Confirm no local/session storage contains answers. Simulate throttling in adapters. Never intentionally flood Jira.
7. Run keyboard only and at 320, 768, 1024 and 1366 px available width in a local browser harness. Include 200% zoom, light/dark, reduced motion, a long issue excerpt, validation messages, focus after reveal and a screen reader spot check if available. Verify real iframe layout and Rovo drawer separately.
8. Rebuild final assets. Confirm no development fixture switch, leaked keys, absolute local asset URLs, console errors, missing styles or network calls to external services. Run one production-only pass with tunnel off.

### Contextual rehearsal

Use an authorized, unresolved fictional replacement-parcel request in the same ordinary project as separate Done A and B above. Time from choosing **Practice this decision** until an independent, observable check is stated on **Current issue**. Include loading, reading, retries and typing. Record success or the first failed transition, then confirm return separately. Distinguish technical rehearsals from first-time users.

1. Check one dated past discussion, hidden continuation and no issue key. For a supported investigation, try one question or bypass it. A/B go directly to Decide.
2. Pin E2, choose a move and explain it. Check removal, Keep or Change, a private hypothetical check, restoration and dated continuation. Repeat from the issue with the other stance.
3. Take **Apply to this issue** directly after one reveal. Confirm a blank field without earlier prose. Write a fresh check, choose **Back to issue** without copying and confirm the same issue and a cleared draft on reopening. Test an unrelated open item next. Expect **No related decision found**, standalone guidance and Close.
4. Separately test **Break my rule** where supported, Skip and Apply after both reveals. Check expiry, a closed origin and access loss. Repeat keyboard and zoom checks in the actual modal. No automatic samples, navigation, chat or Jira writes.

For video, show the contextual entry, one complete case and return together only after this path passes. Label staged fiction, show the changed assumption and distinguish the new check from the past record. If blocked, use the standalone sequence below. Show a source link only on global live Review. Keep optional comparison or Chat footage separate.

### Five-minute stopwatch

Start at opening the page after installation and permissions. Stop only when the learner has seen the live continuation and can say an appropriate next-time check. No coaching from the builder. Include reading, their own typing, search waits, skips and any retries. Record task completion, time and feedback independently.

| Milestone | Working budget | Cumulative |
|---|---:|---:|
| Understand start and begin | 20 s | 20 s |
| Discover and read evidence | 55 s | 75 s |
| Pick action, pin and explain | 75 s | 150 s |
| Reconsider and name a check | 60 s | 210 s |
| Reveal, read and verbalize next step | 60 s | 270 s |
| Slack | 30 s | 300 s |

Time three technical walkthroughs if possible, including one cold open. Human goal for later testing is 4 of 5 first-time users within five minutes on eligible sites. Report total attempts, including failures, and give discovery coverage separately on **all** tested sites. A five-minute completion on a supplied example does not count for the Jira objective. With a tiny sample, raw times and counts are more honest than a percentile.

### Optional Rovo gate

- Real enabled host. Inspect preview, Cancel and Open. Use a fictional decision only. Confirm the named agent invokes the read-only practice action, presents an initial question, waits, changes exactly one condition and asks about reasoning. Observe its actual action choice through the host or a content-free local development indicator. Repeat with a different lens and stance. Verify it handles a valid disagreement.
- Verify that the application-supplied prompt contains only the fixed template and approved categories. No pasted text from the incident or learner. Check direct agent use with missing enums. Simulate unknown categories and instruction-like Jira content in local mocks. Never run live attempts to evade provider safeguards.
- Test disabled, rejected and unsupported bridge paths. Closing the sidebar must leave the debrief usable. Do not wait for a chat callback. Remove the feature and bonus entry if its real action, two-turn behavior or consent cannot be verified.

## 5. Assess reasoning fairly

There is no automatic employee grade. For demo readiness, compare these four responses against the same prefix without its outcome.

| Plausible response | What a reviewer can observe | Useful question |
|---|---|---|
| “Verify the scan against the parcel ID. If the depot still has it, I'd release one.” | Identifies a duplication risk and a testable condition | How long can verification take before the deadline matters? |
| “I'd act if the replacement can be stopped at the depot. I'd check that stop is available before release.” | An alternative balances delay with reversibility | What evidence would make that safeguard reliable? |
| “Do what the last team did. They probably knew best.” | No specific evidence or independent check | Which recorded detail matters here? |
| “I don't know whether this scan belongs to the order. Check the parcel reference.” | Calibrated uncertainty and a concrete test | What would each result lead you to do? |

**Fairness checks.** Compare terse and verbose equivalents, imperfect grammar, different choices with the same evidence, conflicting records and missing outcomes. No feedback path should award agreement with history, use language fluency as a proxy or penalize asking for more information. A stance of Keep can be defensible when another signal survives. A stance of Change alone is not evidence of learning.

**Post-hackathon evaluation.** Recruit consenting users, remove identifiable information and prohibit employment use. Create parallel unseen cases matched on decision family and difficulty, with domain reviewers checking that more than one response can be defended. Randomize learners to Five Cases or equal-time reading of the same history with the result visible. Counterbalance case order. Use identical neutral prompts for both groups, withhold all assessment continuations until answers are locked and avoid reusing training items. Give both groups a pretest, a new case immediately afterward and another unseen case about seven days later. Separate factual recall, change sensitivity and retention.

Two reviewers blind to group, historical result and assessment time independently mark whether an answer (1) cites a relevant available fact, (2) connects it to a coherent next action and trade-off and (3) identifies an observable condition that could change or sustain the decision. Each dimension is absent/present, with “insufficient evidence to judge” recorded separately. Review disagreements after recording independent ratings. Report dimension-level change from baseline, group differences, uncertainty intervals, missing follow-ups, agreement and examples of defensible dissent. Predefine the delayed comparison as primary and size the study after a pilot. Do not convert this research rubric into production scores. A short demo can show an opportunity to practice, never a measured reduction in repeat mistakes.

## 6. Production distribution and judge reproduction

Use the exact [Forge distribution flow](https://developer.atlassian.com/platform/forge/distribute-your-apps/), [CLI deploy](https://developer.atlassian.com/platform/forge/cli-reference/deploy/) and [install](https://developer.atlassian.com/platform/forge/cli-reference/install/) references. The entrant controls accounts, production deployment, public sharing, YouTube and Devpost submission. A coding agent should run external actions only within granted authorization.

- [ ] Verify the real app ID, owner, environment and current manifest. Production is unlicensed, Jira-only, never submitted for Marketplace listing, and contains exactly the tested features.
- [ ] Clean dependency install using committed lockfiles, tests, type check, UI build, production asset inspection, `forge lint` and local release identifier. Confirm no runtime secrets or tunnel dependency.
- [ ] After authorization deploy with `forge deploy -e production`. Check successful deployment and any major-version or scope upgrade requirements. Inspect the version in Developer Console. Install or upgrade the correct production environment on the recording site as needed.
- [ ] Developer Console → correct app → Distribution → edit distribution controls → **Sharing**. Complete required details accurately, select Jira, save and copy the installation link. “Sharing within organization” is insufficient for external judges. Do not regenerate the URL once submitted.
- [ ] Open the exact link as a non-contributor administrator on another Jira Cloud site outside the owner's organization where possible. Verify the app name, permissions, install and exercise including examples. An incognito login to the owner's account is not an independent test. If independent access is unavailable, use a second authorized site and a separate session for the best available evidence and label the remaining risk explicitly.
- [ ] Preserve proof of the build, testing and confirmation outside the public submission if it contains administrative metadata. Do not paste access tokens into chat or Devpost.

### Judge instructions to adapt after testing

> Install through the submitted link as a Jira Cloud site admin. Choose Jira and grant the displayed permissions. Open Jira → Apps → Five Cases as a signed-in user. No external account, import, project mapping or model key is required for the exercise.
>
> Select Find a case to check visible Done items in ordinary business or software projects. The app looks for an early decision and later comments. It skips service projects, restricted comments and weak discussions. If this search has no suitable history, try Search older work or select Try five examples. Examples are fictional and clearly labeled.
>
> Pin one update, choose a move and give a short reason. Lock your call. Reconsider it with the chosen clue removed or weakened, enter a check and reveal the record. Only a live case has a Jira source link. Notes stay in this tab until cleared. You can finish after one case.
>
> To verify fresh discovery in a test project, create a plain issue and add three separate, unedited comments in this order. “A customer wants a replacement before collection. The first parcel is missing from dispatch.” Then “The carrier shows a pickup scan for that parcel. Should we release the replacement now?” Then “We checked the depot register and confirmed the original parcel was in transit.” Mark it Done, wait for search indexing and run Find a case. A small search sample means busy sites may surface another eligible issue first.

Append the following **only when verified and entered**.

> On the global page with Rovo Chat available, select Challenge my assumption with Rovo after revealing a case. Review the category-only message and open Five Cases Coach. Answer its fictional scenario and reconsider when it changes one fact. Your chat is subject to Rovo retention and your organization's settings. Without Rovo the complete Jira practice path still works.

## 7. Film and submit

Follow the [official rules](https://codegeist2026.devpost.com/rules), [event overview](https://codegeist2026.devpost.com/), [video guidance](https://codegeist2026.devpost.com/updates/47934-lights-camera-context-tips-for-your-demo-video) and [submission checklist](https://codegeist2026.devpost.com/updates/47935-one-week-left-your-codegeist-submission-checklist). Aim for **3:15–3:45** with room to cut. Use actual product footage, English narration and readable captions. Record only fictional data on a permitted site. Keep names, email, private URLs, customer information, unrelated tabs and unlicensed media or marks out of frame.

| Time | Shot and narration goal |
|---|---|
| 0:00–0:15 | Start on a decision. “The customer wants a replacement by four. Do you send another parcel if the carrier already scanned the first?” |
| 0:15–0:35 | Name the rotating operations teammate and the cost of learning only how yesterday ended. Show the Jira entry and real Find a case |
| 0:35–1:10 | Show the staged Jira thread through the app, visibly marked in narration as fictional data in real Jira. Pin the scan, choose Verify and type a plausible reason |
| 1:10–1:35 | Remove the clue. Leave the question visible. Keep the decision, explain the surviving uncertainty, enter a check and reveal |
| 1:35–2:05 | Show both deliveries in the later record and open the Jira source. Point out that matching the historical action would have earned no special credit |
| 2:05–2:35 | If available, show the voided-label comparison. Otherwise demonstrate a second independent decision, clearly marking any built-in example |
| 2:35–2:55 | Show a short proof of the boundary, such as changed-source invalidation on a disposable case. Explain Forge, current-user reads and separate reveal in one sentence |
| 2:55–3:25 | Only if shipped, show the agent obtaining a fictional card and responding to a learner after one fact changes. Otherwise use the time for the empty-site experience or finish early |
| 3:25–3:40 | End on the check the learner can take to the next shift. Include a timed observation only if actually measured and labeled |

**Form audit before 21:00 IST, 22 December 2026**

- [ ] Joined the event, reviewed §3 eligibility, existing-project requirements, sponsorship exclusions, ownership and third-party licenses. Solo entry or any actual team invitations accepted. Use true project start date and describe changes made during the submission window if work existed earlier.
- [ ] Public **YouTube** URL plays signed out, video strictly under five minutes. Verify audio, captions, resolution after processing and end-to-end footage. English materials or English translations.
- [ ] Exact production installation URL, correct Developer Console App ID and complete setup/testing instructions. No placeholder links, contributor-only pages or request for developer credentials.
- [ ] Clear text explanation of functionality and Forge/Jira implementation, specific Business Teams rationale, limitations and source labels. Select Best Agents only with a working demonstration and matching write-up. No other bonus claims in this plan.
- [ ] Disclose actual use of Codex and other AI tools accurately. Complete Forge feedback, project date, survey questions, eligibility boxes and every current form requirement. Check the live form for additions. A public repository is not stated as a universal requirement in the public rules. Provide any additional material the form actually requires without secrets.
- [ ] Press Submit and verify the accepted status and confirmation. Reopen the submitted entry and recheck links. The hard cutoff is **23 December 2026 at 01:30 IST**. Editing before cutoff is possible. Do not depend on a last-minute change.
- [ ] Freeze the working entry. Do not alter the installed judging build or invalidate its links after the deadline. Work on a separate copy if continuing. Preserve access through judging, 5 January–3 February 2027 Pacific time, and preferably through results around 15 February. Follow organizer instructions for any exceptional correction.

**If time collapses** — film one honest live exercise and one clearly labeled example from the five supplied, use a direct recording with clear narration and complete setup instructions. Retain permission checks and source separation. Drop the agent claim and pair claim if absent. An example-only prototype does not satisfy the intended live product promise.
