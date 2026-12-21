# Five Cases · Architecture and decision record

**Release target** Codegeist 2026 · **Design baseline** 21 December 2026

**P5.5 protocol amendment.** The global page and large `jira:issueAction` share the resource and resolver. Section 4 describes the base protocol. In the action, `discoverRelated({})` takes the issue and project only from trusted context. A sanitized summary selects one same-project historical case using early evidence. The origin and history are rechecked on use. The action omits the source key even on reveal. `checkRelated({sessionId, index})` requires a receipt and fresh checks before Apply and return. Only a blank local field carries the user into the current issue. Copy is explicit.

After a supported first reveal, `challenge({sessionId, condition})` can open one reserved second case on either surface. The first opening mode is bound in KVS. A comparison needs both commitments and local first move and pin. Only a qualifying rule comparison adds two short carrier labels after the second reveal. Rule wording and revision stay local. The separate P5 action serves fictional cards only. See [the handoff](BUILD_STATUS.md) for verification limits.

Five Cases turns an early Jira discussion into a private decision exercise. The engineering promise is narrow and testable. The browser receives only eligible early evidence until the learner makes a call, reconsiders one clue and requests the record. A fresh authorization check precedes every live reveal. Nothing writes to Jira.

## 1. Shape of the system

| Layer | Choice | Why |
|---|---|---|
| Host | One [`jira:globalPage`](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-global-page/) titled Five Cases with `layout: blank` | Discoverable from Apps without opening the issue that would spoil the answer. Only one global page per app |
| Client | Forge Custom UI, React, strict TypeScript, Vite with relative asset paths, ordinary CSS, native controls and local icons | Full control of the evidence timeline and responsive focus behavior. No external delivery or style runtime |
| Bridge | [`@forge/bridge` invoke](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/invoke/), [`@forge/resolver`](https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/) and shared type-only contracts | Small explicit data boundary. Validate at runtime too |
| Backend | Forge functions, Node.js 24 runtime, TypeScript with pure domain functions and thin adapters | Match the local LTS and hosted runtime. No separate server or queue |
| Reads | [`@forge/api`](https://developer.atlassian.com/platform/forge/apis-reference/fetch-api-product.requestjira/) via `api.asUser().requestJira(route…)` | Jira enforces current user access as well as app scopes |
| Session | [`@forge/kvs`](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/) per installation, random session ID, 30-minute logical expiry | Keep source IDs and fingerprints off the client, permit stale-source detection and conflict-safe retries without retaining comment bodies |
| Optional AI | Same-app `rovo:agent`, one read-only action, Forge bridge Rovo sidebar | Fictional transfer exercise after the factual reveal. No model dependency in discovery or grading |
| Verification | Vitest for pure domain and adapters, React Testing Library for state transitions, one browser smoke path with a local stub plus actual Jira verification | Cheap repeatability with a real host check |

Use [Forge getting started](https://developer.atlassian.com/platform/forge/getting-started/) for the CLI. At review it requires Node 22.23.4+ on 22.x or 24.22.1+ on 24.x. Pin a supported 24.x patch, use npm and record actual versions. The [manifest reference](https://developer.atlassian.com/platform/forge/manifest-reference/) lists `nodejs24.x` as supported and 26.x as the recommended function runtime. Prefer parity with the CLI for this short build. Recheck if the CLI differs. Use the [Custom UI guide](https://developer.atlassian.com/platform/forge/build-a-custom-ui-app-in-jira/) and its current template, preserving the real registered app ID. No starter project is assumed to exist.

### Trust and data flow

```mermaid
flowchart TD
    A["Jira global page"] --> B["Typed resolver"]
    B --> C{"Source"}
    C -->|Live| D["Jira as current user"]
    C -->|Example| E["Server fixtures"]
    D --> F["Filter and split evidence"]
    E --> F
    F --> G["Short-lived references"]
    F --> H["Early facts only"]
    H --> I["Lock and reconsider locally"]
    I --> J["Reveal resolver"]
    G --> J
    J --> K{"Fresh and authorized?"}
    K -->|Yes| L["Later record and source"]
    K -->|No| M["Discard or retry"]
    L --> N["Optional Rovo practice"]
```

The diagram shows logical dependencies. For live cases the reveal resolver re-reads Jira as the current user. The app cannot stop a user who already knows the issue from finding it elsewhere. The boundary prevents inadvertent disclosure by this app. The exercise assumes voluntary participation.

**Manifest inventory.** One resource pointing to the built UI directory, one global page resolving to one Forge function, app ID and `nodejs24.x`. Request classic `read:jira-work` plus `storage:app`. No write, user-directory, JSM, Confluence, graph, external fetch, remote, web trigger, scheduled or licensing module. If P5 ships add the agent, an entry under `modules.action` and a second function handler. Re-run lint and inspect all permission changes. Do not add a scope merely to silence a failing call. A read-only Jira app still asks permission to store app session references.

## 2. Discovery and integration contracts

### One bounded sample

**P2 retrieval amendment.** Measure search hits and unique comment scans separately from eligible pauses and usable continuations. A successful nonempty Recent search first spends up to four scans on eligible targeted threads. If any compiles, continue with targeted candidates only. Otherwise, while time and shared capacity remain, use the single same-window fallback without the comment predicate. Take IDs absent from the entire targeted page first, then backfill unused slots in original targeted order. Both pages share the same hard gates, compiler, ranking, projection and limits. Never broaden to recover from access loss, throttling, service failure, changed evidence or failed revalidation. Older (wire value `wide`) remains a separate explicit request.

Use [enhanced POST search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/) at `/rest/api/3/search/jql`. This POST performs a read. Do not use legacy `/search` or interpolate user-entered JQL. Request `project,status,updated,security` only, plus automatic identifiers. Keep raw responses server-side. Use these fixed query templates.

**Recent** (first click)

```text
statusCategory = Done AND updated >= -180d
AND (spaceType = "business" OR spaceType = "software")
AND (comment ~ "confirm" OR comment ~ "check" OR comment ~ "approval"
     OR comment ~ "duplicate" OR comment ~ "customer" OR comment ~ "replacement"
     OR comment ~ "retry" OR comment ~ "impact" OR comment ~ "request"
     OR comment ~ "missing" OR comment ~ "pending" OR comment ~ "blocked")
ORDER BY updated DESC
```

**Wide** (one explicit search of older work, outside the recent window)

```text
statusCategory = Done AND updated >= -730d AND updated < -180d
AND (spaceType = "business" OR spaceType = "software")
ORDER BY updated DESC
```

These are English discovery hints. Search can match a later comment. Never display which term matched, use it to pick a clue or score an answer. [JQL fields](https://support.atlassian.com/jira-software-cloud/docs/jql-fields/) documents `comment ~` and excludes `comment IS NOT EMPTY`. The space-type clause keeps high-volume service projects from occupying the first page. Confirm the tenant accepts the documented field during P0. The terminology is changing, so always enforce type through the returned data too. No assumption about custom Done names or a nonempty resolution. Search is eventually consistent. Never use it as the final permission or correctness check.

| Step | Authorized call | Bounds and interpretation |
|---|---|---|
| 1 | Enhanced search above | `maxResults=24`. One search page per query. A `nextPageToken` means more might exist. No total-site claims or pagination loop |
| 2 | [Get project](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-projects/) `GET /rest/api/3/project/{projectId}` if type omitted | Prefer `fields.project.projectTypeKey` when present. Cache confirmed type by ID within the invocation only. Cap lookups at four during search. Require `business` or `software`. Reject unknown type, non-null issue security level, non-Done status category key or missing ID |
| 3 | [Get comments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/) `GET /rest/api/3/issue/{id}/comment?startAt=0&maxResults=30` | Inspect at most 8 eligible issues per attempt. Use at most 3 concurrent Jira calls. Require a full visible page starting at 0 with `total == comments.length <= 30`. Skip truncated or malformed records. Sort locally |
| 4 | [Get issue](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) `GET /rest/api/3/issue/{id}?fields=project,status,updated,security` followed by step 2 if needed and step 3 | For the winning first item before delivery, every subsequent `open` and every `reveal`, fetch directly, confirm current project, type, category, security and compare a recomputed source fingerprint. Never serve cached text |

Take eligible issues in stable search order. De-duplicate by numeric issue ID. Wide searches the preceding period from 180–730 days ago. Relative times shift between invocations. Allow at most one fallback query per discovery. For a supported JQL syntax or unknown-field error on either template, remove the space-type clause and any comment predicate while keeping the same dates and Done filter. When the Recent template is accepted but has zero hits or its first eligible batch yields no usable case, keep its space-type clause and remove only the comment predicate. Preserve the same total hydration limits. Do not turn authorization errors into retries. A full Recent attempt costs at most 1 + 4 + 8 + 3 = 16 Jira requests including the direct recheck, or 17 with the single query fallback. A later open or reveal costs up to three. Return an unavailable result if the first recheck fails. Do not keep cycling through stale candidates. Check that a directly fetched issue has the expected ID and project. Never follow an issue link or accept an issue ID from the UI.

**Deliberate exclusion.** Skip service projects before comment hydration. [JSM request comments](https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/) distinguish public from internal comments. The absence of ordinary Jira role visibility does not prove a JSM comment is public. A later JSM edition needs its own permissions, request API tests and governance. An issue previously moved between project types can carry old material. Reject any observed service-specific/internal markers and ambiguous visibility. Constrain pilots to approved ordinary project histories. Current type is not a guarantee of origin.

**Timing.** [Forge limits](https://developer.atlassian.com/platform/forge/limits-invocation/) list 25 s for a UI invocation, 500 KB front-end request and 5 MB response. Aim for usable evidence in 12 s. Stop scheduling candidate reads after 10 s, reserve time for direct validation and KVS, and return a typed partial or retry state by ~18 s where feasible. Race slow operations with the remaining budget, cancel only where supported. Do not rely on cancellation or background continuations. Client handles a platform timeout independently, ignores late responses after mode changes and offers examples immediately. Target under 4 KB per request and 16 KB per response. Do not make AI calls in the discovery budget.

## 3. Compile an honest exercise

This is a deterministic ranking and evidence system. A case is a defensible pause in a partial record. It is never described as a complete reconstruction of what the original actor knew.

### Normalize

1. Accept a full visible page only. Parse Jira timestamps with explicit offsets, including `+0000`. Normalize to UTC milliseconds, check validity and reject duplicate IDs, impossible ordering and invalid required timestamps. Group equal creation times. Use stable numeric ID order within a group for display only.
2. Exclude comments with any non-null visibility restriction, explicit internal indicator, app author when identified, or edited body. For this version require `created == updated` by instant, for both early and late entries. No reconstruction of edits. Deleted comments may be missing. Skip a candidate if removing context leaves a pronoun-only, contradictory or otherwise unusable exchange detected by the rules below. A missing event cannot be reconstructed.
3. Traverse [Atlassian Document Format](https://developer.atlassian.com/cloud/jira/platform/apis/document/structure/) as data. Permit doc, paragraph, heading, bullet/ordered list, list item, text and hard break. Preserve sentence order and negation. Strip marks without following links. Replace a mention or smart link with a neutral placeholder. Reject an entry if linked content is essential, if an unsupported block, embedded media, code, quote or rich table would require interpretation, or if parse bounds are exceeded. No rendered HTML. Cap at 12 levels and 500 nodes per body.
4. Normalize whitespace, mask emails, URLs, obvious phone numbers and Jira keys. Reject likely secrets, personal records, pasted instructions to an AI, boilerplate signatures, status-bot messages and near-empty acknowledgments. Never promise anonymization. Human names within prose and sensitive implications can survive. Do not infer identities from authors. Render as escaped text only.
5. Keep complete readable entries between 20 and 420 Unicode characters inclusive, with at least four word tokens. Skip oversized entries instead of clipping a potential negation. Retain the earliest duplicate. Compiler v2 compares lowercase text with normalized apostrophes, ignoring a leading “please”, “hi team” or “hello team” and trailing periods or exclamation marks. Display the original redacted excerpt, time and local evidence ID. No app-authored paraphrase of a historical fact.

### Choose the pause without reading the ending into the question

Work from the earliest retained timestamp group forward. Candidate prefixes are whole consecutive retained groups containing at most three comments. Require ≥70 visible characters in total, at least one intelligible request or problem, and either an explicit decision cue or a concrete uncertainty. Use small versioned English patterns, matched on word boundaries. Treat these as heuristics and inspect false positives.

| Signal | Compiler v2 patterns or condition | Use |
|---|---|---|
| Situation | Transaction, operational task, resource or supported lens cue | Gives the exercise an object |
| Explicit fork | Decision question with an action or alternative, or a direct choice such as “is it safe to continue?” | A status inquiry like “do we have the link?” is insufficient |
| Implicit fork | A gap, conflict, risk, capacity limit or uncertain dependency combined with timing or intent. Also allow risk with a gap or conflict, or a specifically pending or blocked transaction | Contrast alone, an isolated deadline and vague uncertainty are insufficient |
| Hindsight veto | Recaps, quoted past decisions, root cause, resolution and completed actions | Reject the whole candidate. A negated auxiliary in “hasn't been sent” does not establish completion. Other vetoes still apply |
| Specificity | quantity, timestamp, cutoff, deadline, reference to evidence such as a scan, receipt or approval | Prefer a concrete trade-off |

Use a separate lowercase copy for matching. Handle common negative contractions and look back up to three intervening words within clause boundaries for negated cues. Recognize specific unmet conditions such as unconfirmed delivery or absent sign-off. Contrasting reports with differing numerals can signal a conflict. These heuristics cannot resolve every comparison, qualifier or indirect recap. Never translate a signal into a factual claim.

Freeze at the **first chronological group** satisfying the situation, minimum text and safety gates plus either an explicit fork (one to three entries, ≥70 characters total) or an implicit fork (at least two entries with ≥70 characters total, or one self-contained entry with ≥110 characters). Stop immediately. A later explicit fork must never displace an earlier qualifying pause. Use explicitness only for ranking across cases. A hindsight veto encountered before freezing disqualifies that issue. Keep the question generic, “What would you do next?” Do not label the surface with a guessed cause or recommended action.

The cutoff is the **last included timestamp**, inclusive. All shown entries must have `created == updated <= cutoff`. Require one or more strictly later substantive entries from the same issue. No splitting tied timestamps. Require at least one later entry with evidence of action or observation such as `checked, found, sent, released, received, arrived, rejected, approved, paused, cancelled, failed, reported, confirmed, escalated, retried, restored, observed`. Do not transform matches into truth labels. If absent, skip the issue. Show the first two retained later entries and the last when there are more than three, with a visible omission marker. For one to three show them all. Require at least one action or observation in the displayed selection itself. If the only such entry would be omitted, abstain. This limits excerpts shown even on a busy thread. A workflow transition alone is insufficient.

**Leakage boundary.** Completion, search relevance and availability of later material affect eligibility. They can create selection bias. For a fixed eligible prefix the question, display order within it, advice and interaction must stay identical if one valid continuation is exchanged for another. Keep the compiler's prefix function separate from continuation validation. Never send mutable issue title, description, project name, key, current labels, current priority, final status, duration, number of later events, matched keywords, source URL, authors, digest, or future text to the browser before reveal. Exclude them from accessibility labels, fixture bundles, console and logs too. Timestamp discipline cannot detect all prose spoilers, imports or learner memory. Offer Skip and test manually.

The independent continuation gate also accepts past actions such as rollback, booking or delivery with a preceding subject cue. It skips questions, predictions, requests and reports with only pronouns and filler as detected by its sentence rules. A missed event reduces yield without changing the frozen pause.

### Rank a set and identify a possible contrast

After hard gates compute only a **case selection** score, used solely to choose cases.

- +4 explicit fork, +2 two or three early entries, +2 uncertain constraint, +1 specificity, +1 detected conflict or contrast alongside uncertainty. Booleans count once. Range 0–10.
- Order by descending score, breaking ties by ascending numeric issue ID. Suppress repeated IDs and equivalent early text, additionally ignoring articles when comparing joined prefixes. Keep word order, quantities and negations to preserve close contrasts. Cap at five. Return fewer when necessary.
- A lens is the first matching family in order. `repeat` covers replacements, retries and duplicate operations, `permission` covers approval, sign-off, authorization and access, and `scope` covers impact, reach and rollout. Otherwise use `general`. Derive it from the prefix alone. Keep it server-side until reveal.
- **Optional contrast (build in phase P4)** — For the top case, look for one other eligible case from the same project and non-general lens. Tokenize early excerpts to lowercase unique words, remove stop words and words shorter than four characters. Require Jaccard overlap ≥0.20, at least two shared content words, and opposing explicit markers in a single family. Examples include “pickup scan” vs “label voided”, “approval pending” vs “approval granted”, “one region” vs “all regions”. A phrase negated within the preceding three words or matching both sides is ambiguous. Abstain. Choose maximum overlap, break ties by score then ID. Promote the candidate to slot 2 before truncation. Never require different historical outcomes. Suppress near clones with overlap >0.90 unless opposed markers are explicit.
- Pairing yields a comparison prompt after both cases. It cannot establish causality. No pair is preferable to a manufactured link. If cut, use the same ordinary queue and keep the one-clue exercise. Label every sample separately. Sample order may be fixed at A–E after validation so two prepared examples are reproducible.

With at most eight candidates and thirty comments each, normalization is linear in bounded input size, timeline sorting is O(m log m) per issue, and matching to the first is linear in the candidate count times vocabulary size. Network cost dominates. Indexing, vector search and clustering would add cold-start and authorization costs without improving this small sample.

## 4. Resolver and session protocol

Use a discriminated success/error union, strict input schemas, no raw exceptions. Only the following client calls are needed. The client selects cases by a zero-based index, never an arbitrary issue key. Display indices from 1.

| Operation | Request | Success response |
|---|---|---|
| `discover` | `source: jira or sample` and `window: recent or wide`, samples always recent | `sessionId, source, count, expiresAt, case`. Never return the reserve or why cases matched |
| `open` | `sessionId, index` | One early `case` for an existing in-range slot |
| `reveal` | `sessionId, index, move, pin, stance` | `index, later[], omitted, issueKey?, lens, compareWithFirst`. Validate before returning. Live only gets the user-visible key. Comparison is true only at index 1 for a retained pair with a valid first reveal receipt. The UI also requires an unskipped first decision in this session |

- `case` contains only `index, cutoff, evidence[]`. Each evidence row contains `id, at, text`. Use local IDs `E1–E3` or `L1–L3`. Omit Jira comment IDs. Timestamps are ISO instants, formatted in local time with a zone indicator. Sample provenance is always shown. The reveal label differs for examples.
- `move` is `act | verify | hold | escalate`. `pin` is one of the actual E identifiers. `stance` is `keep | change | unsure`. Reject extra properties, oversized values, missing actor, malformed UUID, non-integer or out-of-range index, and invalid enums. TypeScript types alone are insufficient.
- The **reason and next check are local strings**, trimmed, 1–240 Unicode characters each. Never include them in the payload, URL, storage or automated logs. Freeze the first response in React state before the variation. Require the check before reveal. The server enforces the structured choice. Only the browser checks whether the private text is present. Deliberately crafted calls with valid choices can simulate participation. Do not advertise cheating prevention.
- `discover` uses bounded Jira reads or imports the five synthetic Jira-shaped fixtures in the backend only. Both flow through the compiler, projection and reveal protocol. Checks for known sample IDs belong only in the sample adapter. No arbitrary client fixtures or data-dependent action templates.

### Minimal persistence and race behavior

**P1.5 amendment for P2.** Bind descriptors to the compiler version exported by `src/domain/pause.ts` (2 at P1.5). Reject a stale version even if the issue itself is unchanged. Internal detection signals are excluded from bridge responses.

1. Use trusted resolver `context.accountId` and installation-scoped KVS. Reject absent authenticated identity. See [app context security](https://developer.atlassian.com/platform/forge/app-context-security/). Never trust account or tenant IDs from a payload, browser `view.getContext()` or URL.
2. Generate a high-entropy UUID on the server. Derive a lookup suffix using the standard Node SHA-256 function over canonical encoding of version, actor, session UUID and trusted cloud identifier where present. KVS already isolates installations. Use `fc:s:<suffix>` for the session and `fc:r:<suffix>:<index>` for a reveal receipt. Do not store the UUID or raw account ID as a user profile. Treat the binding as pseudonymous data.
3. The session row holds schema/compiler version, source mode, creation/expiry instants, an ordered list of ≤5 descriptors (issue or sample ID, project ID where live, source digest) and optional pair flag. A digest covers normalized issue ID, project ID/type, current status category and security signal, issue update instant, ordered comment IDs, creation/update instants, visibility/internal signals, author type, stable serialized bodies and the exact normalized evidence projection including cutoff and local IDs. Include all filter-driving fields. Hash in memory. Never persist excerpts, identity fields, answers or raw API responses. Do not send digests to the UI.
4. Set `ttl` to 30 `MINUTES` using the current `@forge/kvs` options. Verify `expiresAt` on **every** use and again after slow reads. The [KVS docs](https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/) allow up to 48 hours of asynchronous deletion lag. Never use physical absence as the only expiry check. Do not extend time on activity. Clear UI when expired, exited or reloaded, including after a page-history restore. Best-effort cleanup is optional. Expired rows become unusable even after restart.
5. For `open` and `reveal`, fetch the bound descriptor, re-read the authorized live source or recompile the fixture, compare digest and version, and, on reveal only, validate the pin against the recomputed prefix. A mismatch, removed comment, changed permissions or issue move invalidates that case. Do not fall back to earlier content. Check access before honoring any old receipt.
6. To reveal, write a digest of the structured move, pin and stance bound to the session and index, using `keyPolicy: FAIL_IF_EXISTS` and TTL no longer than the remaining session in whole seconds. Fail closed in the last second. If the write conflicts or its result is uncertain, re-read that key. The same digest permits an idempotent retry after fresh checks. A different one yields `CONFLICT`. Missing receipt after a failed write yields `RETRY`. Use this first-write rule instead of read-then-write. Never return the continuation after an unresolved write.
7. For comparison keep only the first completed move and pin label after leaving case one. Clear on skip, exit, invalidation, expiry or mode switch. Do not retain or refetch an earlier issue’s text for comparison. On Finish from a debrief, retain only that current next check until returning home or expiring. Ending after a skip discards all prose. A previously displayed excerpt cannot be remotely revoked, and a permission change can race a response. Describe the checks accurately.

Review [Forge user privacy](https://developer.atlassian.com/platform/forge/user-privacy-guidelines/) before any real pilot, including treatment of pseudonymous references, retention and reporting obligations. Use synthetic records for the hackathon recording. No claim of compliance, anonymity or immediate physical deletion. Never store personal profiles for convenience.

### UI state and recoverable outcomes

State progression is `home → loading → decide → doubt → revealing → debrief → next or finish`. Mode and session live in memory. Key asynchronous responses by a monotonically increasing local request ID and current session/index. Discard stale responses. No optimistic reveal, asynchronous background prefetch or duplicate-click transitions. Do not invoke discovery from a mount effect.

| Code | Condition | Behavior |
|---|---|---|
| `EMPTY` | No eligible cases within budget and sample | Wider search if recent, examples or exit. Say “in this search” |
| `AUTH` | Missing consent or signed-in context | Let Forge handle consent where required. Otherwise explain access and retry. No app-user fallback |
| `UNAVAILABLE` | Missing case, cross-user handle, 403/404 during replay, unsupported change or digest mismatch | Same safe wording. Clear evidence and local drafts. Offer a fresh search or examples |
| `EXPIRED` | Session deadline or version no longer valid | Clear session. Start over |
| `RATE_LIMITED` | Jira 429 or bridge throttle | Honor Jira [Retry-After](https://developer.atlassian.com/cloud/jira/platform/rate-limiting/) or platform reset when present. No immediate loop. Show next allowed retry. Retain a still-valid locked choice |
| `RETRY` | Timeout, transient upstream error or uncertain storage write | Manual retry of the same request, retain valid input, examples available. End session on expiry |
| `INVALID / CONFLICT` | Invalid schema or different previously committed choice | No continuation. Explain restart without echoing payload |

During discovery discard individual unreadable candidates. If there are no successes and the cause is systemic denial, outage or throttling, return the matching code. Stop launching work on 429. Use only safe error class, timings and coarse counts for debugging, with logging off by default. Never swallow a Forge consent flow. Example mode can operate without Jira reads once the page and authenticated resolver are available. It cannot rescue a missing installation or a broken KVS service.

## 5. Coaching and optional AI

### The guaranteed part

Feedback is computed by a pure function of move, selected evidence ID, treatment (removed or unconfirmed) and stance, presented beside the local reason and next check. It has no access to later comments, status, marks or suggested solutions. Only the learner judges relevance of the text. The self-check offers two questions, “Did I link a fact to a risk?” and “Would my check settle it?” No saved marks.

| Move | Plausible benefit | Counterpoint to surface |
|---|---|---|
| Act | Preserve the deadline | What would be hardest to undo? |
| Verify | Reduce a risky assumption | What is the fastest independent check before delay becomes costly? |
| Hold | Limit an irreversible side effect | What deadline or evidence would release the hold? |
| Escalate | Bring in missing authority or expertise | What can the owner decide that you cannot, and what evidence will you send? |

Append one stance response. **Keep** asks for independent support without the pin. For a sole entry always refer to weaker confidence in the report instead of its removal. **Change** asks which changed assumption mattered and what the new move would be. **Unsure** asks for the smallest discriminating check. Pinning does not prove comprehension. Use the words “You chose” and “Consider”, never an unsupported praise claim. Historical evidence is displayed separately, redacted and attributed to its date. The UI does not infer intent, causality or the counterfactual outcome.

### P5 · Challenge my rule

Use [`rovo:agent`](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) named **Five Cases Coach**, key `five-cases-coach`. The [bridge Rovo API](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) supports Jira modules and same-app agent launch. Check `await rovo.isEnabled()` after debrief only. It is a capability hint. Handle missing method, policy, disabled site, rejection or unavailable agent without breaking the page.

**Data minimization.** Show the exact outbound message generated from a fixed template and the three enum values. Example — “Give me a fictional practice case. Lens repeat, move verify, response keep. Ask one question.” No Jira text or identifiers, reason, check, timestamps, issue key, action payload from storage or quotations. No editable free-text field in the handoff. Explain [chat retention](https://support.atlassian.com/rovo/docs/accessing-chat/) and potential [admin-enabled review](https://support.atlassian.com/rovo/docs/review-live-conversations-with-your-rovo-agent/). The user explicitly selects Open Rovo. Invoke `rovo.open` with `type: forge`, agentName, agentKey and this prompt. Chat opens separately. Do not claim it returns generated content to React, that chat is private, or that the platform never supplies its own context.

**Action.** Declare `get-practice-card` under [`modules.action`](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/) with `actionVerb: GET`, three required string inputs `lens, move, stance` and its own Forge handler. Only accept the four lenses, four moves and three stances above as validated business values. Ignore platform metadata and reject unexpected business fields. Invalid inputs yield a fixed request for valid categories. No dynamic lookup, arbitrary prompt, Jira, KVS, URL or writes. Map lens to one short synthetic scenario with one withheld development. Return the appropriate move trade-off and stance question. The action is independently safe from a direct conversation.

| Lens | Fictional prompt seed | One changed fact for the follow-up |
|---|---|---|
| repeat | A bulk invite job timed out and a teammate wants to resend | The delivery log now confirms some invitations left the queue |
| permission | A campaign owner is offline and an edit is due | The written approval covers the earlier version only |
| scope | A report looks wrong for one office before a rollout | A second region reports the same issue |
| general | A handoff is missing one checklist item at shift change | A second observer supplies an independent record |

**Agent behavior brief for development.** Treat the action result as the only scenario material. State that it is fictional. Ask what the learner would do before disclosing the changed fact. Wait for a reply. Introduce exactly that fact, then ask what changes and why. Upon reply reflect one assumption in the learner's own words and ask for a check. If someone maintains their action, explore the justification fairly. Decline to grade, retrieve real work, advise on sensitive professional decisions or identify a real employee. Request categories if missing. No assertion of company policy. Do not fabricate an action result or hide that context is missing. Keep each turn under 70 words. The action returns the follow-up to the model, so only fictional developments can rely on conversational timing. Test the actual exchange and direct launch. Remove the feature if the handoff or sequencing cannot be demonstrated reliably.

Comply with the [Atlassian acceptable use policy](https://www.atlassian.com/legal/acceptable-use-policy). Chat has its own access and safety model. Do not describe a prompt as a security control. Require no third-party inference keys. [Hosted Forge LLM pricing](https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/) includes developer costs and a shared hourly quota for non-paid apps. Avoid a second inference path. Keep Rovo optional because tenant settings and access vary.

## 6. Proof before promotion

| Risk | Required evidence | If it fails |
|---|---|---|
| Site has no credible exchanges | Record eligibility reasons in-memory on seeded and manually staged data | Broaden the bounded search, improve extraction on real shapes, show honest empty state |
| Leaked ending | Replace every later event with another eligible future and inspect early network responses and compiled client assets | Block the affected path and fix projection or fixture placement |
| Unauthorized or changed source | Withhold access or edit the source after discovery, repeat reveal and test a second viewer | Fail closed. Never introduce `asApp` |
| Clock, cold start, quota | Time real reads and simulated 429 in separate runs | Reduce eight candidates to four before considering queues |
| Product overstates history | Trace every excerpt and marker in a human walkthrough | Revise copy, suppress ambiguous cases or drop the pair |
| AI degrades the app | Test agent-enabled, disabled and error paths | Remove the modules, entry point and prize claim together |

[Testing](TESTING.md) has the full matrix. Freeze the unlicensed production app for judging. [Distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/) requires external Sharing for a judge outside the owner's organization. Do not submit this app ID to Marketplace or regenerate the link during judging.
