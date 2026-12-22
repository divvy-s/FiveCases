# Five Cases

Five Cases is a Jira Cloud app for practicing customer operations decisions in under five minutes. You see the opening of a past discussion, make a call, and test how much it depends on one clue. Only then do you see what the team recorded later.

**Matching the original team earns no points.** They may have been wrong, and the record may be incomplete.

## Try one case

In Jira, open **Apps → Five Cases → Try five examples**. The fictional cases work without an eligible Jira discussion. You can finish after one.

1. Read the opening and choose **Act**, **Verify**, **Hold**, or **Escalate**.
2. Pin the clue that mattered most and explain your choice.
3. Reconsider with that clue removed. If there is only one entry, imagine it is less reliable. Choose **Keep**, **Change**, or **Unsure**.
4. Review the restored evidence and later entries. Write down one thing you would check next.

For example, suppose a customer reports a duplicate charge and mentions two bank alerts. Would you issue a refund or verify the transactions first? If the alerts might describe the same transaction, what would you check before acting?

## Practice with Jira discussions

- **Find a case** checks up to eight recently updated Done items per search in business and software projects. A session contains up to five eligible cases. If none qualify, try an older window or choose the fictional examples separately.
- **Practice this decision** opens from a Jira issue’s actions menu. It looks for one related Done discussion in the same project. The comparison uses the opening evidence and keeps the later outcome hidden.

The optional **Five Cases Coach** in Rovo offers fictional practice. The main exercise works without Rovo.

## Privacy and access

The Forge backend reads Jira as the signed-in user and makes no Jira changes. It skips restricted or incomplete evidence and rechecks access and source changes before revealing the later record. Redaction is partial. Treat displayed excerpts as workplace information.

The app keeps your written reason and next check in browser memory. Forge storage holds short-lived references, source digests, and structured submission receipts. Sessions expire after 30 minutes.

## Build locally

Use Node.js 24.24.0 and npm 11.21.3. From the repository root, install dependencies and build the React interface.

~~~sh
npm ci
npm run build
~~~

The interface runs inside Jira through Forge Bridge. A local UI build alone cannot exercise Jira permissions or resolver calls.

### Full backend checks

The issue action and inference tests require a separately supplied offline MiniLM runtime. **A fresh clone does not include these assets.** See the [runtime inventory and preparation guide](dev/ordinary/README.md) for the required files and hashes. Replace the example path with the directory containing runtime.json.

~~~sh
npm run prepare:encoder -- "/path/to/offline-runtime"
npm run typecheck
npm test
~~~

Preparation verifies the inputs and generates the backend assets under `build/encoder/`. Keep that directory out of Git. The [Forge manifest](manifest.yml) references those assets and an existing app registration.

## Explore the code

| Path | What to look for |
| --- | --- |
| [src/domain](src/domain/) | How a discussion becomes a case and where the early evidence ends |
| [src/adapters](src/adapters/) | Jira reads, storage, and related-case matching |
| [shared](shared/) | Client-safe contracts and coaching rules |
| [static/app/src](static/app/src/) | React screens and session state |
| [tests](tests/) | Evidence, access, and interaction checks |

See the [architecture](ARCHITECTURE.md) for trust boundaries and the [testing guide](TESTING.md) for verification scenarios.
