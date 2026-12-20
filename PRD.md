# Five Cases · Product requirements

**Decision date** 21 December 2026 · **Audience** solo builder, designer and reviewer · **Status** proposed release scope, unbuilt and untested

**Pitch** — Practice a difficult call from your team's Jira history. Pick the clue that matters, see if your decision survives without it, then find out what the team actually recorded.

Enter **Apps for Business Teams**. Tell the story of a customer operations colleague deciding whether to release a replacement order. Launch in ordinary Jira Cloud business and software projects. Keep a separate, clearly labeled example set for empty sites. Protect the Jira path, the moment a selected clue disappears, and the source-backed reveal. Add one optional Rovo agent only if that core passes.

[Architecture](ARCHITECTURE.md) specifies the algorithms and trust boundaries. [Design](DESIGN.md) owns the interaction. [Implementation](IMPLEMENTATION.md) contains the clock and paste-ready prompts. [Testing](TESTING.md) owns fixtures, evidence and the submission checklist. [Repository instructions](AGENTS.md) govern development.

## 1. The decision this product changes

A new operations specialist sees a missing dispatch email. A senior colleague remembers last month's duplicate shipment and asks whether the carrier has already collected this one. A search for “missing dispatch” mostly teaches the specialist how the last story ended. What they need to practice is recognizing which piece of evidence makes it dangerous to repeat that solution.

The job is **learning what to check before acting on a familiar-looking exception**. A successful first session gives the person a check they can state in their own words. It is valuable even when the old decision was poor, undocumented in part, or no longer aligns with policy.

### Who it is for

| User and situation | Value in one sitting | Boundary |
|---|---|---|
| Primary · new or rotating customer operations specialist working in ordinary Jira | Rehearse an exception without waiting for a buddy or risking a live order | Training only. Never trigger an order or instruct a real customer |
| Returning operations teammate | Test whether a shortcut still holds when one signal weakens | No policy certification |
| Software engineer entering a service rotation | Compare a retry with a duplicate side effect, or isolate a scope signal | No production controls or telemetry needed |
| Team lead choosing how to onboard | Point someone to Apps → Five Cases instead of manually writing a lesson | No employee scores, activity feed or manager dashboard |

This is useful to small teams with no training department and to individual contributors in larger organizations. For the first release, broad appeal comes from the recurring decision pattern. It does not require integrations for every department. A service desk with only JSM requests, a team that keeps all substantive discussion in chat, or a regulated team wanting signed training records is a poor initial fit.

## 2. Evidence for the problem and its limits

| Source | Observation | Product consequence |
|---|---|---|
| [GitLab Support onboarding buddy guide](https://handbook.gitlab.com/handbook/support/training/onboarding_buddy/) | A colleague finds challenging tickets, discusses next steps and arranges shadowing | Automate the search for practice material. Keep human mentorship for exceptions |
| [Google SRE onboarding](https://sre.google/sre-book/accelerating-sre-on-call/) | A facilitated exercise can occupy 30–60 minutes and draws on outage experience | Offer brief individual repetitions between richer team exercises |
| [Atlassian Community request](https://community.atlassian.com/forums/Jira-Service-Management/How-to-build-knowledge-base-articles-from-Servicedesk-issues/qaq-p/3112004) | A practitioner has hundreds of resolved tickets and wants to reuse responses | Prioritize immediate use of existing records. This shows interest in reuse. Demand for simulation remains unproven |
| [Reddit helpdesk discussion](https://www.reddit.com/r/ITCareerQuestions/comments/s7qxym) and [sysadmin handover example](https://www.reddit.com/r/sysadmin/comments/q3s8ik) | Workers describe brief handovers, patchy documentation and turning to old tickets | Remove manual authoring and give the learner one concrete situation first |
| [Closing practice on Atlassian Community](https://community.atlassian.com/forums/discussion/2288263/best-practice-for-closing-information-when-closing-an-issue) and [Zendesk practitioner discussion](https://community.zendesk.com/support-7/enfocing-agents-to-document-resolution-22536) | Closure may follow silence. Some resolution steps never make it into tickets | A Done state is a discovery hint. Require a later substantive record and surface uncertainty |

These are documented practices and anecdotes. They establish a plausible problem. They do not establish adoption, average time saved, willingness to pay or how many Jira projects have usable evidence. Some evidence comes from service desks while this build targets ordinary Jira. Validate that gap first.

**Fast falsification** — In the first 90 minutes inspect visible comment shapes on a provisioned site and create one authorized synthetic thread in Jira. During development count qualifying threads in two bounded searches, separate unmodified seed data from deliberately staged issues, and sample the rejects. If mostly empty, improve retrieval or narrow the advertised audience. The app must still decline weak cases. A sample run cannot count as success on a populated workspace.

## 3. Competitive position

The market already includes historical replay and practice before a reveal. Avoid “first ever”, “unique use of AI” or implying the publicly visible gallery is complete. These observations describe published claims. I did not verify these installations.

| Alternative | What it already does | Reason to choose Five Cases |
|---|---|---|
| [JSM similar requests](https://support.atlassian.com/jira-service-management-cloud/docs/what-are-similar-requests/) and [Resolve with Rovo](https://support.atlassian.com/jira-service-management-cloud/docs/resolve-with-rovo-in-the-work-item-view/) | Retrieves similar items and proposes sourced steps on live work | Rehearse before seeing what someone else proposed |
| [WorkshopIQ](https://marketplace.atlassian.com/apps/1234213/workshopiq) | Capture, connect and surface retrospective lessons in Jira | Start from recorded exchanges without a lesson-writing step |
| [Workbooks for Confluence](https://marketplace.atlassian.com/apps/3815234750/workbooks-for-confluence) | Author exercises, track participation and support Rovo drafts | One private session with no course or administration |
| [Nova AI Ops Incident Replay](https://novaaiops.com/platform/incident-response/incident-replay) | Time-locked incident playback and diagnosis before resolution | This is close. Test reliance on a chosen cue across everyday business exceptions without observability setup |
| [Zendesk conversation training](https://support.zendesk.com/hc/en-us/articles/8802500946970-Installing-and-using-the-conversation-training-simulator-app) | Simulate customer conversations with authentic ticket context | Examine a specific decision and its historical evidence in Jira |
| [Incident Rehearsal](https://devpost.com/software/incident-rehearsal), Codegeist 2026 | Drills from Confluence runbooks, assessed objectives and exercise records | Fast personal judgment practice where no authoritative answer key exists |
| [Second Shift](https://devpost.com/software/second-shift-how29p), Codegeist 2026 | Reconstruct triage fields to test support policies against old cases | No field mapping. The learner commits a personal rationale and tests dependence on evidence |
| [Hindsight](https://devpost.com/software/hindsight-ycn02h) and [Precedent](https://devpost.com/software/precedent-tvqyzi), 2026 | Forecast change risk or surface prior decisions | Deliberately postpone historical guidance until after a choice |
| [Magic Quiz](https://devpost.com/software/magic-quiz) and [Lessons Learned AI Agent](https://devpost.com/software/lessons-learned-ai), earlier Codegeist projects | Generate quizzes from pages or lessons from comments | Make a choice under uncertainty and see exactly which assumption you relied on |

**Defensible demonstration** — Take the learner's own selected clue away before showing history. Changing course is permitted. Holding course with independent evidence is equally interesting. Repeat on another case when possible. This particular interaction, its evidence trail and the absence of authored answer keys are the differentiation to prove. A polished timeline alone would be easy to confuse with another replay tool.

## 4. One complete experience

### The replacement shipment

1. Open Jira → Apps → Five Cases. A short note says what will be read and what stays in the tab. Select **Find a case**. A secondary choice opens labeled examples immediately.
2. Two dated, redacted excerpts remain. A customer wants a replacement before dispatch closes. A separate carrier scan suggests the original parcel is already moving. Later updates and the identifying link are withheld.
3. Pick **Verify**, pin the scan and type “A blank dashboard doesn't rule out a parcel in transit.” Choose **Lock my call**. No ticket is changed.
4. The scan folds away. A banner says **What if this update had never arrived?** Choose **Keep**. The missing dashboard entry still leaves uncertainty. State a concrete check such as “Ask the depot whether the original parcel has left.” This variation never changes the record.
5. **Reveal the record** restores the original facts and exposes later dated comments. The team released a replacement. Both parcels arrived. The app distinguishes the observed sequence from any explanation. It asks what evidence could have justified acting quickly.
6. If another qualifying case exists, take it. In the paired example a voided label changes the situation. After its reveal, compare the two pinned clues and identify the condition that mattered. Finish after any reveal. On a Rovo-enabled site an optional agent can challenge the rule with a fictional variation.

**The name** means a short set of up to five cases. One is a complete session. Show the actual count, never a quota. Two strong examples beat padding. A new search reads current history, with no promise of novelty across reloads.

### Other journeys

- **Sparse workspace** — Try the older search once or start the example set. Explain that a plausible decision and subsequent evidence were missing. Do not disclose inaccessible projects. A user can switch back to live discovery without reinstalling.
- **Recognized or unsuitable record** — Skip, with no reason required. Do not send a report containing text or mark the learner wrong. Advance or offer a new search.
- **Permission changed mid-case** — Remove the displayed excerpts and draft when invalidated. Explain that the case is no longer available. Never reveal an old copy. A transient service error instead allows retry of the same choice.
- **No AI** — Identical core completion, including a specific challenge for the chosen action and response. No API key prompt or empty chatbot panel.
- **Only one usable early update** — A visibly hypothetical lower-confidence version replaces removal. Ask what changes if that report is unconfirmed. This preserves the situation when removing it would leave a blank screen.

## 5. Product contract

| ID | Priority | Requirement and observable acceptance |
|---|---|---|
| R1 | P0 | A signed-in employee starts from one global Jira page. No project setup, ingestion or colleagues needed after installation and consent |
| R2 | P0 | Search recently updated Done work, bound the sample, identify a decision from the early discussion, rank it and return one to five cases or an honest empty state |
| R3 | P0 | Show one to three eligible pre-cutoff excerpts with time and provenance. No current title, issue key, resolution, predicted answer, later text or derived outcome labels reach the client before reveal |
| R4 | P0 | Require one action, one cited clue and a short reason. Lock the visible choice before the hypothetical. Allow skip and restart, never a silent rewrite |
| R5 | P0 | Reconsider the chosen clue, select Keep, Change or Unsure, and articulate a check. All three lead to feedback without pass/fail |
| R6 | P0 | Reauthorize on reveal. Show up to three later entries, source link on live records, original choice, an alternative trade-off and a next-time question. A recorded action is not an official policy |
| R7 | P0 | Five clearly labeled synthetic threads pass through the same compiler and reveal boundary. Never silently fill a live set with samples |
| R8 | P0 | Respect the current viewer, exclude unsupported projects and restricted material, keep prose local to the tab, expire session references and fail safely |
| R9 | P0 | Keyboard operation, readable dark and light themes, narrow frames, reduced motion, recoverable errors and no misleading progress |
| R10 | P1 | Put a credible related contrast second when available. After both reveals compare selected evidence from this tab. No claim that two real cases differ only in one variable |
| R11 | P1 | Optional “Challenge my rule” opens a same-app Rovo agent for a fictional follow-up from predefined categories only, after preview and consent. No dependency on chat for R1–R9 |
| R12 | Release | A non-contributor admin can install the production app through a sharing link. A judge can reproduce the video using the instructions and distinguish prepared Jira records from built-in examples |

P0 means release-critical. P1 can be removed independently. Prefer R10 over R11 if time forces a choice. If no credible live contrast appears, a deliberately paired example still teaches the idea with accurate labeling.

## 6. What counts as learning

- **Protect prediction.** [Fischhoff](https://www.cmu.edu/epp/people/faculty/faculty-images-and-files/jep-hpp-hindsight-foresight-1975.pdf) found that knowing the outcome changes judgments of its predictability. [Baron and Hershey](https://pubmed.ncbi.nlm.nih.gov/3367280/) showed outcome bias in evaluations of decisions. Require the reason first and keep later events out of the coaching function.
- **Support comparison.** [Gentner, Loewenstein and Thompson](https://www.kellogg.northwestern.edu/academics-research/research/detail/2003/learning-and-transfer-a-general-role-for-analogical-encoding) found benefits of guided comparison in negotiation studies. Point to a specific difference and ask whether it matters. A one-clue hypothetical is a design adaptation that still needs validation.
- **Use an evidence-based debrief.** [Keiser and Arthur](https://pubmed.ncbi.nlm.nih.gov/32852990/) studied structured after-action reviews. Show the learner's own decision beside a sourced account, including uncertainty. Jira comments report observations and may be mistaken.
- **Test transfer separately.** [Pan and Rickard](https://pubmed.ncbi.nlm.nih.gov/29733621/) found transfer conditional on testing and task characteristics. An immediate answer, completion or changed choice cannot establish retention.

The product reflects the learner's actual choice, states its plausible benefit and cost, then asks for a missing check. It never assigns an AI score, treats word count as quality or equates confidence with competence. A facilitator can evaluate a separate consented study using blinded ratings in [Testing](TESTING.md). No assessment log ships.

### Decision metrics

| Question | Method and provisional target | What would change the plan |
|---|---|---|
| Can one employee get value within five minutes? | From opening after consent to first live debrief plus a stated next-time check. Aim for at least 4 of 5 first-time participants on qualifying workspaces within 300 s. Until recruited report only timed walkthroughs | Cut steps and copy first. Count failures, skips and timeouts |
| How often is there material? | In every tested workspace record recent and older yields, eligible reads and empty sessions separately. Report natural, staged and sample data in separate rows | Frequent empty searches mean retrieval or source fit needs work |
| Is evidence trustworthy? | Every displayed historical excerpt maps to the correct source and time. Zero known spoiler, access or sample-label failures in release tests | Block release of that path |
| Was practice meaningful? | Ask for a fact that would reverse or sustain the action. Look for relevant evidence and a feasible check, including justified disagreement | Rewrite generic feedback when users cannot verbalize what to do differently |
| Does it last? | Later compare performance on unseen cases immediately and at seven days against time-matched reading | Do not promise workplace improvement before measuring it |

No analytics SDK or personal telemetry is required. Record timings and counts manually with authorization. Targets are hypotheses, never results.

## 7. Competition strategy

[Official rules](https://codegeist2026.devpost.com/rules) and [event overview](https://codegeist2026.devpost.com/) checked 21 December 2026. Submit a working Forge app with Jira integration. Registration and submission close **22 December 2026, 12:00 PST = 20:00 UTC = 23 December, 01:30 IST**. At 03:48 IST on 21 December, 45 h 42 min remained. Use the 20-hour plan with up to three hours of reserve. Target a complete entry by **21:00 IST on 22 December**.

**Category choice.** Business Teams explicitly covers support and other business functions. The replacement example makes impact intelligible in seconds. Software Teams fits a future deployment rehearsal version but overlaps incident drills. Specialized Industries requires deeper domain specificity and credibility than a generic operations case offers. Each category has first, second and third cash awards of $15,000, $8,000 and $5,000. No reliable entrant distribution supports a claim that one is easier.

**Prior winners.** Atlassian's [2025 results](https://www.atlassian.com/blog/developers/meet-the-winners-of-codegeist-2025-atlassian-williams-racing-edition) feature Frank for HR and onboarding, Secure Notes for Jira for governed in-context data, and FleetOps for a specific reporting workflow. Sherlock Sync addressed knowledge recovery. [2024 results](https://www.atlassian.com/blog/developers/codegeist-2024-winners) include Images for Confluence and JiraDoc AI. My inference is to demonstrate a recognizable task, trustworthy native interaction and a finish users can reach. These examples do not reveal judge preferences or winning probabilities.

Stage one checks viability, theme and reasonable use of the platform. Stage two has five equally weighted dimensions. Ties follow the published order below and then a vote.

| Criterion | Evidence to put on screen | Failure to avoid |
|---|---|---|
| Technology · 20% | Fresh Jira retrieval, a changed source invalidating a case in tests, withheld replay and one independently created example | A single hardcoded storyline |
| Design · 20% | The learner's pinned detail disappears, then returns with a dated continuation | A form surrounded by dashboards |
| Potential impact · 20% | Name a user, their duplicate-shipment risk, the specific check they learned and an observed time if measured | Invented ROI, unmeasured prevention claims |
| Innovation · 20% | A decision can differ from history for a good reason. Ask what happens without its supporting evidence | Selling summarization or replay as unprecedented |
| Presentation · 20% | Start with the hard call, show the app working inside Jira, finish with the changed condition | Explaining architecture while the audience waits for the product |

### Bonus decisions

Each bonus has six $1,500 awards. A submission can win at most one grand and one bonus prize. Participation swag is limited to the first 300 eligible entrants, maximum four per submission. Ignore it for scheduling.

| Bonus | Qualification under the rules | Decision |
|---|---|---|
| Best Agents | Forge `rovo:agent`, `rovo:agentConnector` or eligible reusable skill/action combination | Conditional yes. Use an actual same-app agent and a read-only practice action. Show one meaningful follow-up. Drop if unavailable or distracting |
| Atlassian MCP | Expose tools through `rovo:mcp`. Using a coding assistant's MCP client does not qualify | Skip. This introduces a second consuming surface and admin setup. [Module docs](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) |
| Teamwork Graph | Ingest into the graph or consume its API. Jira REST alone does not qualify | Skip. [New apps use curated or persisted queries](https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/) and visibility grants can leave gaps. No essential cross-tool question here |
| Marketplace | Published listing URL or listing review ticket URL | Skip. [Submitting for listing or enabling licensing disables ordinary installation-link sharing](https://developer.atlassian.com/platform/forge/distribute-your-apps/). Protect the judge build. Consider a separate distribution plan after judging |

Forge LLMs are optional and the event offers no usage credits. Do not spend the deadline implementing a second AI path. [Official final checklist](https://codegeist2026.devpost.com/updates/47935-one-week-left-your-codegeist-submission-checklist) adds form details including the App ID, start date, AI usage and surveys. See the release runbook in [Testing](TESTING.md).

## 8. Scope decisions and risks

| Considered | Decision and reason to revisit |
|---|---|
| Generate five polished narratives with an LLM | Reject. Fluency can hide unsupported facts and add startup delay. Revisit only with audited citations and clear value over extracts |
| Build a historical index, embeddings or overnight sync | Reject. Bounded on-demand reads meet first-use needs. Revisit when measured recall suffers at scale |
| Reconstruct full issue state from changelogs | Reject for this release. Mutable rich text, permissions and imports make completeness hard to substantiate. Show a partial comment chronology |
| Expose a live-work issue panel | Defer. It could leak the outcome, dilute the practice experience and add another surface |
| Add JSM, HR, finance or compliance modules | Defer until project history, internal comment visibility, redaction, governance and policy content are reviewed |
| Score staff, assign courses, save profiles or streaks | Reject. These features create surveillance incentives, unfair assessment and persistence burdens |

**Largest risk** — an ordinary populated Jira site may have no usable pre-decision discussion. A second risk is surfacing an apparent outcome already embedded in an early comment. Test both before visual refinement. A third is that reflection feels generic. The demonstration must make one specific learner-selected clue matter and show a plausible opposing choice. A marketplace release would additionally require privacy review, support commitments, evidence-quality evaluation on consenting tenants, accessibility testing, administration controls and a distribution plan.

**Recommendation** — a credible contender if live evidence is plentiful enough and the user can explain the changed decision without narration. If only the supplied examples are compelling, limit the claim to a prototype and invest the spare hours in finding real usable exchanges. More badges will not solve that problem.
