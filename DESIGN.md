# Five Cases · Interaction and visual specification

**Product** A short, voluntary exercise in making a decision with incomplete Jira evidence. **Host** Jira Cloud → Apps → Five Cases. **Release** Codegeist 2026, desktop-first Custom UI that remains usable in a narrow frame.

## 1. The defining interaction

The user chooses a detail and sees it disappear. Its space in the record remains. The rest of the evidence stays in the same position. The question changes from “What would you do next?” to **“Would you still make that call?”** When history is revealed, the original detail returns and the timeline continues past the line where the learner paused.

This should be comprehensible with the sound off in a five-second video clip. The learner can stay with their original action or disagree with the historical response without seeing a red cross. The payoff is recognizing what makes the decision different.

Use three visibly distinct types of information.

| Type | Label and treatment | Guarantee |
|---|---|---|
| Historical record | “Recorded in Jira” with time, local ID and solid rule, or “Fictional example” on fixtures | Redacted source excerpts only. The record may be incomplete |
| Learner's response | “Your call” with pin and outlined inset | Display exactly what the user selected or wrote, escaped as text |
| Imagined condition | “What if” with amber dashed rule and explicit wording | Never presented as a Jira event. Never added to the source |

The interface is a focused reading and decision space. Spend visual weight on the evidence, the pending question and the user's choice. Avoid analytics dashboards, decorative AI effects, avatars, stock illustrations, achievement graphics and fake locks.

## 2. Identity and tokens

### Wordmark and voice

A small, original mark consists of five upright strokes. The first two and last two are slate. The third is interrupted at the horizontal decision line and uses the accent. Draw it locally with simple SVG geometry, 24 × 24 px, 2 px round strokes, 4 px spacing. Hide it from the accessibility tree beside the text **Five Cases**. No imitation Atlassian marks. The name refers to a maximum set size. The screen always displays the number actually available.

Use sentence case, short verbs, plain nouns and respectful uncertainty. Prefer “A later comment reports…” to “The correct solution was…”. Use the user's own sentence when possible. Avoid rating a colleague or attributing fault. The app does not advise on live operations.

### Surface and color

Call [`view.theme.enable()`](https://developer.atlassian.com/platform/forge/design-tokens-and-theming/) before first stable paint. Use host semantic CSS variables first, with the following fallback palette. Read the host's theme attribute for custom fallback values. Test the resolved colors in both themes and with forced colors.

| Semantic use | Preferred token | Light | Dark |
|---|---|---|---|
| Canvas | `--ds-surface-sunken` | `#F6F7F9` | `#171A1F` |
| Main surface | `--ds-surface` | `#FFFFFF` | `#20242B` |
| Primary text | `--ds-text` | `#172B4D` | `#E6EDF6` |
| Secondary text | `--ds-text-subtle` | `#44546F` | `#B6C2CF` |
| Decorative separators | `--ds-border` | `#D7DEE7` | `#414A57` |
| Control outline | `--ds-border-bold` | `#69788E` | `#93A4B7` |
| Primary fill | `--ds-background-brand-bold` | `#0C55C5` | `#87B6FF` |
| Primary label | `--ds-text-inverse` with contrast check | `#FFFFFF` | `#10233D` |
| Pin text and icon | Custom accent | `#00675F` | `#78E3D0` |
| Pin surface | Custom accent | `#E5F6F2` | `#153A38` |
| Hypothetical text | Custom caution | `#784400` | `#FFD58C` |
| Hypothetical surface | Custom caution | `#FFF4DA` | `#3A3020` |
| Blocking error | `--ds-text-danger` | `#AE2A19` | `#FF9C91` |

Use danger only for errors. Preserve host pairings where possible. Tune token use if a live contrast check fails. A thin decorative line can be lighter than a control border. Never use hue alone to communicate evidence selection or difference.

### Type, rhythm and controls

- Host font tokens or system UI, then platform sans-serif. No font downloads. Tabular numerals for times. Headline 30/38 px, weight 650. Screen title 24/32, section 18/26, evidence 16/25, body 14/21, metadata 12/18. Keep evidence near 60–70 characters per line. Never truncate a decision-changing clause with ellipses.
- Spacing scale 4, 8, 12, 16, 20, 24, 32, 48, 64 px. Panel radius 12, controls 6, subtle 1 px borders. One shadow only for an elevated dialog or sticky bar. Use whitespace and rules to separate individual paragraphs inside the record.
- Primary buttons 44 px minimum height with 16 px horizontal padding. Secondary actions use neutral outline or a text button. Keep the most important action last in reading order. One solid primary per active region. Hover darkens or lightens fill, pressed state adds an inset keyline, selected states use text and an icon. Always show a 3 px high-contrast focus ring with 2 px offset.
- Inputs use native fieldsets, radio semantics and visible labels. 44 px minimum target for interactive rows. Text areas default to three lines, allow vertical expansion. Character count if near limit. Trim only for validation, retain the entered phrasing. Both private fields allow 1–240 Unicode characters after trim. Disable browser spellcheck, autocomplete and autocorrect where supported. Clear drafts on page hide, and reset restored history views. Keep privacy claims limited to what Five Cases itself sends. Accessible validation explains whitespace or overflow. Never grade length.

## 3. Layout in Jira

Use one blank-layout [global page](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-global-page/). Jira supplies navigation. No duplicate sidebar or fake browser chrome. Fit to the available iframe width and allow document scrolling. Test against the actual Jira sidebar and Rovo drawer.

| Available width | Layout |
|---|---|
| ≥1040 px | Center at max 1184 px. 32 px gutters, 24 px column gap. Use 7/12 for evidence and 5/12 for the form. Align tops. Right column may stick 16 px from the top only while it fits |
| 760–1039 px | 20 px gutters. Two flexible columns of roughly 55/45 if each can retain 320 px. Otherwise one column. Disable sticky positioning |
| <760 px | 16 px gutters. Record first, choice second, single primary footer in normal flow. Use a two-column move grid until 420 px then a vertical list. Avoid fixed bottom bars over inputs |
| 320 px or 200% zoom | 12 px gutters, stack headings, tags, choices and controls. Wrap long tokens anywhere. Source timestamps may wrap to a second line. No horizontal scrolling |

A slim 56 px app header contains the wordmark, an always visible source label during practice, “Case 1 of 2” when relevant and End session. A progress line is optional. Use text for the stage “Decide”, “Reconsider” or “Review”. Do not reveal future case titles or issue keys. A 24 px gap separates the header from the workspace. The footer notes the partial evidence policy and the lack of Jira writes. On small screens the app header wraps naturally.

## 4. Screen contracts

### S0 · Start

**Heading** — “What would you do before you knew the ending?”

**Body** — “Practice one decision from recent Jira discussions you can read. Choose a clue, test your call, then see what happened next.”

Primary **Find a case**. Secondary **Try five examples** with “Fictional data” beside it. The button itself is enough consent to begin Jira discovery once Forge permission is granted. No pre-scan on mount. A compact expandable “How we use Jira” explains that the app checks up to eight recently updated Done items per search from business and software projects, filters early comments, reads again on reveal and never writes to Jira. It uses short-lived session references. Drafts live only in the tab. Redaction can be incomplete. Skip unfamiliar or sensitive material.

A quiet sample illustration may use a single fictional sentence and a horizontal pause line. Label it Example. Never include hidden fixture outcomes in static assets. Keep the start action within the first 400 px of page content.

### S1 · Looking for a decision

Replace the hero with the case layout, a labeled busy indicator and two neutral skeleton lines. Say “Looking for a decision in work you can read…” After 6 s show “Large discussions can take a moment.” At 12 s offer **Try examples** and **Return to start** if not already visible. Use no fake percentage, made-up search count or continuously cycling activity narration. Samples still require the resolver. Switching modes invalidates the in-flight UI response. At platform timeout show a retry state.

### S2 · Decide

**Left** — Title “What was known” followed by “Selected comments available by [date, time and zone]. Some details may be missing.” Use “Fictional example” instead of Jira attribution in sample mode. Number the redacted excerpts E1, E2, E3. Display absolute date and local time to the minute, retaining machine-readable instants and seconds on demand. Each item is an accessible radio row. The pin icon, accent line, lightly tinted background and “Pinned” label appear together. Group label “Which update weighs most?” No preselection even with one clue. Selection is exclusive and reversible before locking.

After the last excerpt draw a thin rule with a small pause icon and “You are here”. Below it put only “Later updates hidden”. Never indicate their count, timing, success or a suggested solution. No current issue title, key, source link or author. The pause is a deliberate decision point, never a claim that it is the exact minute a historical actor decided.

**Right** — Title “What would you do next?” Use four radio choices with a supporting phrase.

| Label | Help text |
|---|---|
| Act | Go ahead with the proposed step |
| Verify | Check one more fact first |
| Hold | Pause the action for now |
| Escalate | Bring in another decision-maker |

Display a compact reference to the pin, such as “Based on E2”. Label the first input **Why does that detail matter?** Supporting text “One sentence is enough. Five Cases won’t send this note.” Placeholder “It changes the risk because…” Button **Lock my call**. Secondary **Skip this case**. On submit, validate pin, move and reason in visual order. Focus the first missing field and announce its error. Avoid a disabled button that gives no explanation. State that the next step tests their call before revealing history.

**Example content** — A customer wants a replacement before the 4 pm cutoff. The carrier shows a pickup scan for the first parcel. The learner pins E2, chooses Verify and explains that releasing a second parcel could duplicate delivery. [Testing](TESTING.md) supplies authoritative fixture wording.

### S3 · Reconsider

Lock the original decision in place with a concise read-only summary including the pin ID and the user's own reason. Do not reprint the removed clue as an active fact. The learner's wording may refer to it, which is intentional. Do not suggest that a UI effect erases memory.

- With two or three facts, replace the selected row's body with **“E2 is out of the picture”** and “Imagine this update never arrived.” The number follows the selected pin. Keep the row at a stable approximate height and exclude the removed body from the accessibility tree. Other rows remain legible and static.
- With one fact, keep it visible in a dashed frame marked **“What if this was only an unconfirmed report?”** Ask the learner to reconsider reliability. No contradictory event is invented.
- Add an explicit “Hypothetical · the original record is unchanged” label. Keep the pause line. The right side asks **Would you still make that call?** The radio choices are Keep my call, Change my call and I'm unsure.
- Show a second private field **What would you check next?** Adapt the hint to the stance. Keep asks for another supporting fact. Change asks what could justify the new move. Unsure asks what would settle the doubt. The field is required, 1–240 trimmed characters. No score or recommendation is shown.
- Primary **Reveal the record**. Secondary Skip remains. Once submitted, lock all inputs, set busy state and change the button text to “Checking the record…”. A retry uses the identical structured choices. Never animate later data until the resolver succeeds.

### S4 · Review

Restore the original clue in place. Rename the dividing line “Your decision point”. Continue the same vertical timeline to **What Jira recorded next**, or **What happened in this example**. Label new rows L1–L3 and display timestamps. If the service signals omitted middle entries, place “Some later updates omitted” before the last entry. A standing note says “Selected excerpts. Other context may be missing.” A separate line reads “A recorded result doesn't establish the best decision.”

The live source button **Open [issue key] in Jira** uses [Forge router](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/router/) on explicit click with the validated issue target. Never auto-navigate. If unavailable, show the already revealed plain key for manual lookup. Examples have no live issue button.

The right panel shows **Your call** with move, original pin, reason, hypothetical response and next check in that order. Include a two-sentence challenge based on the chosen action and stance from [Architecture](ARCHITECTURE.md). For Verify and Keep, for example, “Checking first can prevent an unnecessary action. With E2 gone, what else could you check before a delay becomes costly?” For a single clue refer to the unconfirmed report. Keep prompts independent of the subject of the record. It may disagree with the team's behavior. It must never compare the reason to an answer key.

Under “Check your reasoning” put two unscored prompts, “Did I connect a fact to a risk?” and “Would my next check settle the uncertainty?” Leave them as text. Do not imply semantic assessment. The user may stop here. Primary **Next case** if available, otherwise **Finish**. Secondary **Finish now** when more remain. Optional Rovo follows the main content as a small text action.

### S5 · Related case and finish

Present the second case through the same S2–S4 sequence. Never disclose a future outcome or hint that a reversal is expected. If the back end confirms a contrast and the first case was completed in this session, append a modest **What changed?** panel after the second reveal. Show the two moves and their local pin labels. Keep the second clue visible and ask the learner to recall the first. Do not retain the first record's prose. Label the case numbers. Ask “Which difference mattered? Would the same rule work for both?” One comparison is enough. On loss of first-case state omit the panel. Never display side-by-side history before a second commitment.

On Finish replace the case with “One thing to take with you” and only the next check from the current debrief, held until returning home or session expiry. Remind them to verify current policy on real work. Offer **Return to start**. Clear all session memory on that action. When ending after a skip, omit the reflection and offer a new search. Never resurrect a past case’s check. No celebratory score, completion certificate or persistent summary.

### S6 · Optional Rovo handoff

Only after reveal, if enabled and verified, show **Challenge my rule** and “Try a fictional variation.” Open an inline preview with the exact fixed message, e.g. “Give me a fictional practice case. Lens repeat, move verify, response keep. Ask one question.” Explain that the app sends categories only. Chat may keep a record for 30 days and authorized reviewers may have access. Suggest keeping customer details out. Offer **Open Rovo** and **Cancel**. Cancel sends nothing. On failure announce “Rovo couldn't open. You can continue here.” Preserve the debrief. The host controls chat. Avoid a permanently spinning state that waits for an answer in React.

## 5. Empty, trust and failure states

| Condition | Visible copy | Action |
|---|---|---|
| No case in recent sample | “We couldn't find a clear decision with a later update in this search.” | Search older work · Try examples |
| Wide exhausted | “These threads didn't have enough detail for a fair replay.” | Try examples · Back to start |
| Permission/consent | “Five Cases needs permission to read Jira as you.” | Supported authorization flow · Retry |
| Source changed or no longer visible | “This case is no longer available. Its record or access may have changed.” | Clear it · Find another case |
| Expired | “This session has ended. Start again to check the latest record.” | Start over |
| Rate limit | “Jira needs a moment. Try again in [time].” | Preserve valid draft and enable retry when allowed |
| Network or timeout | “We couldn't check the record yet. Your choice is still here.” | Retry same submission · End session |
| Conflict | “A different response was already locked for this case.” | Start over |
| Unexpected app failure | “Five Cases couldn't load this view.” | Reload with clear warning about losing draft |

Show an inline confirmation before discarding a nonempty draft through Skip, End or mode switch. “Discard this draft?” with **Keep working** focused first. No confirmation for a blank form or completed debrief. Warn that refresh clears drafts. Do not trap browser navigation. On permission loss or expiry, clear content immediately without a discard prompt.

## 6. Motion and accessibility

| Event | Motion | Reduced motion |
|---|---|---|
| Pin | 120 ms accent fill and check appearance | Immediate selection |
| Lock | 180 ms opacity change of the chosen row, followed by hypothetical wording. Maintain layout | Immediate replacement with identical wording |
| Reveal | Restore pin and extend the timeline rule over 220 ms. Fade in already authorized entries together | Instant reveal, no automatic scrolling animation |
| Next | 120 ms content fade, reset focus and scroll to heading | Immediate replacement |

Use CSS opacity and transform only where motion adds meaning. No timers as the source of state, fake typing, ticking clock, sound or confetti. Use semantic heading levels, ordered lists, fieldsets with legends, labels and visible errors. Allow Tab and Shift+Tab between groups, arrows in radio groups and Space to select. Enter inside a textarea inserts a line break. Announce major transitions with a single polite region and focus the new heading programmatically. Errors use an alert and reference the affected field. Do not read private drafts out through live regions.

Target WCAG 2.2 AA interaction and contrast, at least 4.5:1 for normal text and 3:1 for meaningful control outlines. Verify with keyboard, browser zoom, reduced motion, high contrast, narrow view, long unbroken strings and a live Jira host. [WCAG quick reference](https://www.w3.org/WAI/WCAG22/quickref/). Treat these as test targets pending validation.

**Polish gate** — Record at a readable browser zoom with a 16:9 viewport. Pause on the selected carrier scan, the hypothetical placeholder and the two reported deliveries. Check that the footage communicates all three with narration muted. If time is short, cut motion and optional comparison ornamentation before labels, source separation, contrast or focus.
