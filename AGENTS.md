# Five Cases · Repository instructions for Codex

## Mission

Build the smallest credible Jira Cloud app in which one employee can practice a real decision from a past discussion in under five minutes. Let the learner pick an action, cite the clue that mattered, explain why, reconsider without that clue and then inspect the later record. The original team can have been mistaken. Never equate matching history with good reasoning.

The initial audience is customer operations in ordinary Jira business and software projects. Codegeist 2026 category is Apps for Business Teams. A production installation link, trustworthy demonstration and complete submission matter as much as the local code. This repository may initially contain only the six planning documents. Their examples, timings and targets are **proposals**. Inspect the actual tree, environment and results.

## Start of every task

1. Read the user's current request, this file, [the phase plan](IMPLEMENTATION.md) and any current local handoff. Locate the requested phase. Work only within its scope unless the user changes it. Planning or review requests alone do not authorize implementation.
2. Read [PRD](PRD.md) for product requirements, [ARCHITECTURE](ARCHITECTURE.md) for protocols and trust boundaries, [DESIGN](DESIGN.md) for screens and [TESTING](TESTING.md) for fixtures and release gates. A phase prompt supplies the immediate job. Resolve disagreements using the user's latest instruction, actual platform behavior and the relevant document. Never silently weaken a privacy boundary.
3. Inspect the repository status, existing conventions, package scripts, lockfiles, registered Forge app ID and current environment. Preserve unrelated work and credentials. Never overwrite an existing app registration, reset unrelated changes or assume that the previous phase passed. If no repository exists, use the designated project path and preserve the documents.
4. Compute the real remaining time in Asia/Kolkata. Deadline **23 December 2026, 01:30 IST**. Target **22 December, 21:00 IST**. The original plan budgets 20 productive hours, including 6 for P6–P7, with at most 3 extra for recovery. When the date is past, report that fact and follow the current task. Never present historical milestones as future deadlines.
5. State the acceptance check, first risk and smallest change. Work through feasible local tasks while external access is pending. Do not promise a deployment or a passing result the environment cannot verify.

## Scope rules

**P4.5 amendment** — The sole live-work exception is one large `jira:issueAction` named “Practice this decision” sharing the global page’s resource and resolver. `discoverRelated({})` uses only trusted action context. Match one recent Done case in the verified project using a sanitized open summary server-side and early facts only. Bind the session to both sources and recheck both on use, reveal, retries and return. The independent application check stays in memory until explicit copy or dismissal. No Jira write, new scope or automatic handoff. Preserve standalone discovery and pairing.

- Core first. One Forge Custom UI `jira:globalPage`, one resolver function, current-user Jira reads and short-lived installation-scoped KVS references. No server outside Forge, indexes, vector DB, background workers, third-party calls, new browser permissions, dashboards or Jira mutations.
- One useful case is sufficient. Cap a set at five, show its real size and keep fictional examples separate. Never silently fill a live queue. Allow zero and offer an honest recovery action.
- Conditional additions in order are same-project contrast and the Rovo agent. If over budget drop the agent before contrast. Preserve testing, a usable one-case flow and submission. No secondary capability purely for a badge.
- Use [official Forge docs](https://developer.atlassian.com/platform/forge/getting-started/), current CLI help and [Jira v3 REST](https://developer.atlassian.com/cloud/jira/platform/rest/v3/intro/) to check changing behavior. Document any necessary departure from the plan, its reason and tests. Do not invent unsupported endpoints or treat a discussion post as an API guarantee.

## Code organization and conventions

Retain a sensible existing layout. For a fresh project prefer these boundaries, adapting the template's paths where necessary.

| Location | Responsibility |
|---|---|
| `manifest.yml` | Stable real app identifier, host page, resource, handler, runtime and scopes. Conditional agent declarations only if tested |
| `src/index.ts` | Register resolver methods and optional exports. Thin validation, identity and error mapping |
| `src/domain/` | Pure normalization, eligibility, chronological split, ranking, optional matching and allowlisted projections |
| `src/adapters/` | Jira current-user REST, KVS, source fingerprinting and sample adapter |
| `src/fixtures/` | Synthetic backend-only data using the canonical A–E threads |
| `shared/` | Client-safe types, enums, validation constants and outcome-independent coaching only |
| `static/app/` | React client, bridge adapter, screens, local reducer, CSS and relative-path Vite assets |
| `tests/` or colocated tests | Unit, contract, component, integration and security invariants separated by boundary |

Use Node.js 24.x supported by the current Forge CLI, TypeScript strict mode, npm and committed lockfiles for each package. Use a small reproducible root command set regardless of UI subdirectory. Favor named functions, explicit discriminated unions, narrow exports, immutable values at the projection boundary, injected clock/ID functions in tests and short modules. Follow local formatting. Avoid implicit `any`, blanket casts, unchecked JSON, giant generated components and dependencies that replace a few clear lines. Comments should explain unusual invariants or platform constraints. Keep test doubles out of production bundles. No import from server modules through a shared export barrel.

## Rules that must survive every refactor

### Identity and access

- Use trusted resolver `context.accountId` and installation isolation. Require a signed-in actor. Never take identity, issue ID, arbitrary JQL, URL or tenant selection from an untrusted payload. Use `api.asUser().requestJira` with `route` in the backend. No `asApp`, impersonation, REST from browser or manual tokens at runtime.
- Limit scopes to `read:jira-work` and `storage:app`. Search through the enhanced POST `/rest/api/3/search/jql` with fixed time windows. It is the only Jira POST. Verify current ordinary project type before reading comments. Skip service/unknown projects, non-null issue security, restricted comments, incomplete pages, edited evidence and unsupported content. Never treat unrestricted Jira visibility as proof of JSM public status.
- Confirm eligibility, project, authorization and source digest on each served live case and each reveal, including retries. Fail closed on uncertainty. A source change invalidates the display. Handle consent separately. Do not cache tenant data in process globals or disk.

### Evidence and commitments

- Keep original discussion text, issue identifiers and hidden continuations server-side except the selected allowed excerpts and the live issue key returned **after** reveal. Parse bounded ADF as text. No raw HTML, executable links or mutable issue summary/description as evidence. Redaction is partial. Avoid logs of any raw payload.
- Freeze the first eligible chronological group and keep ties together. Never use a later question, final result, future count or issue title to shape the early question. Use an allowlist for each DTO. Test two opposing endings against the same prefix. Preserve a separate continuation gate and early-only quality ranking.
- `discover` returns opaque session, source, count, expiry and first early case. `open` accepts only session and index. `reveal` adds the chosen move, pin and stance. Follow the precise types in [Architecture](ARCHITECTURE.md). All three methods validate input server-side. No caller-supplied issue lookup.
- Keep handles random, installation- and actor-bound. Persist only versioned references, digests and short-lived receipt data. Enforce a 30-minute absolute deadline server-side even if storage deletion lags. Recheck before response. First valid structured submission wins. Identical retries reauthorize, different ones conflict. No saved prose, comment cache, score or history profile.
- Free-text reason and next check stay in React memory. Both are 1–240 trimmed characters. Never put them in storage, logs, URLs, Rovo or bridge payloads. Local lock precedes the hypothetical. After leaving a completed first case only retain move and pin label for optional comparison. Finish from a debrief keeps only its current next check until returning home or expiry. Ending after a skip never restores earlier prose. Exit, expiry, page hide, history restoration, invalidation or source switch clears the client session. Do not suggest the app can verify someone's intent or learning.

### Experience and AI

- Keep recorded evidence, personal reflection and hypothetical material visibly distinct. Use the four moves Act, Verify, Hold and Escalate, then Keep, Change or Unsure. One entry means weaken its reliability. Multiple entries mean remove the selected clue. Restore the historical view on successful reveal. Show missing context explicitly.
- Compute feedback from structured choice, selected pin, treatment and stance only. No assessment of employee ability, policy compliance, fluency or agreement with history. Never infer why the original team acted. Separate what the record reports from what one might reconsider.
- One page should remain usable without Rovo, colleagues or configuration. Enable theme tokens, keyboard operation, focus restoration, reduced motion and sensible 320 px layouts. Do not use remote fonts, external analytics, injected scripts, or a hardcoded case in client assets.
- Optional Rovo requires an explicit preview, affirmative action and real verification. Use a same-app `rovo:agent` with a single read-only `modules.action` for fictional practice. The handoff includes only predefined lens, move and stance categories. No personal data or live Jira access in the action. No app dependency on chat output. Remove the entry point and prize claim if unavailable or unverified.

## Verification workflow

**P1.5 amendment.** Read the marked amendments in [Implementation](IMPLEMENTATION.md) with the original phase prompts. The local compiler is version 2 at P1.5. Keep `tests/evaluation/` test-only and separate from the five backend samples. For compiler changes and P6, rerun [the decision regressions](TESTING.md#p15-decision-detection) alongside the checks below. Report each cohort separately. For P2, preserve T23 fallback conditions and measure live retrieval independently of synthetic detection results.

For a new project make root commands `npm run typecheck`, `npm test` (non-watch) and `npm run build` run the appropriate packages. Respect equivalent existing scripts and report their actual names. Use clean locked installs before release. Verify current command syntax with CLI help. Run `forge lint` after building the resource. Inspect proposed scope changes manually. Never blindly apply auto-fixes. A clean local build does not prove the iframe works.

- Pure compiler change → run T01–T16 in [Testing](TESTING.md) as applicable, including ties, author filtering, edits, visibility and invariant projections.
- Adapter/contract change → test access loss, cross-user and installation separation, source mutation, TTL, invalid input, concurrent retries, timeouts, throttling and bundle canaries. Test real Jira reads on a permitted site.
- UI change → test actual interaction, screen width, theme, skip, retry, private text containment and lack of future data in DOM and payload. Verify the built UI inside Jira with the tunnel off before release.
- Agent change → test enabled and disabled hosts or documented simulations, action inputs, preview, consent, actual conversation and fallback. Prove useful behavior in a real conversation before retaining the bonus.
- Release → use G0–G5 in [Testing](TESTING.md). Distinguish mocked, built-in, staged live and untouched data in every report. Never claim an independent admin test, adoption, improved judgment or a submitted entry without evidence.

## Handoff and release discipline

Record only safe details in a short local `BUILD_STATUS.md` during implementation. Include phase, time spent, remaining productive budget, decisions and cuts, changed paths, commands and observed pass/fail/blocked status, live-host checks, highest remaining risk and next step. Avoid exporting personal data or sensitive installation links into tracked notes. Do not create new planning packs to postpone coding.

Use existing authorization for named environments. Handling credentials, creating accounts, changing a shared site, production deployment, public sharing, publication and final submission require appropriate authorization. Never ask a user to paste a token into chat or commit one. Keep the judging app unlicensed and separate from any Marketplace submission. External judges need **Sharing** in the Developer Console and a production installation URL. Keep the submitted link and judging build stable. [Official rules](https://codegeist2026.devpost.com/rules) and the [final checklist](https://codegeist2026.devpost.com/updates/47935-one-week-left-your-codegeist-submission-checklist) govern delivery.
