# Contribution checks

Use Node 26.15.1. Run commands from the Git root. Follow [setup](../CONTRIBUTING.md). Fetch origin before selecting changes. Local defaults compare the working tree, including untracked files, against the common ancestor with origin/master. Set MARS_BASE to the target commit for a different base. Local hooks and GitHub Free checks are advisory against anyone with write access. Never grant a feature workflow release credentials. Keep publishing in the separate owner-controlled process.

| Scope                     | Ownership and verification                                                                                                                                                                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PDA                       | Root package, apps/pda/ui, apps/pda/prototypes/v5 and Android. Read [mobile design](mobile-design.md), [UX acceptance](ux-acceptance.md), [game domain](game-domain.md) and affected rules. Trace domain transactions through storage, transfer, receipts and recovery. |
| Pilot service             | services/event-server/events.mjs and services/event-server/local.mjs, local SQLite. Root tests cover this service. See [service](../services/event-server/README.md).                                                                                                   |
| Website and organizer CRM | [Worker](../apps/website/README.md) uses apps/website/package-lock.json. Test public visibility separately from organizer actions, migration, restore and Worker routing. Never use live buckets for QA.                                                                |
| Shared behavior           | Inspect contracts, packages, domain, consumers and existing data. Cross-check registration and faction semantics before assuming shared storage. The game model contains proposals.                                                                                     |

Run npm run impact to see the selected suites and sensitive review paths. Routing uses application boundaries, not an import graph. Deletions and both sides of renames count. Shared or unknown changes run both packages. Trace semantic dependencies yourself. Run npm run check:all if scope is uncertain.

- npm run check runs local safety, guardrail tests and architecture checks. npm run check:safety inspects changed files and the proposed commit history. It cannot recognize arbitrary personal information. Inspect screenshots and staged data manually.
- npm run check:affected selects the root suite and/or Worker dry run. npm run check:all runs both web suites. For native changes verify npm run android on an Android development host. Physical checks are separate.
- npm run qa:mobile runs the PDA build and tests, staging browser checks and standalone regressions. Inspect .local/screens inside the reported training directory manually. Each run uses a fresh copy under .local/training-* with a stub v4 archive, so legacy v4 assets require separate review. Supply MARS_ART for visual review. Without an export, disposable builds use blank images and silent audio. Never release QA output. Rebuild normally with approved assets before publishing. Keep HTTPS offline reopening and actual phones separate from local Chromium.
- npm run qa:report prints the last local verification record. Compare its revision, scope and working tree to the candidate before citing it. npm run preview:training serves a local PDA preview on loopback. Use a fresh browser profile with synthetic data.
- For historical parity, tests/offline-142.cjs is a helper, not a standalone test. Use the documented pinned inputs in [phase B](kpk-phase-b.md) and [1.42](pda-142.md). Do not fetch or run arbitrary reference app code in CI.

## Rehearsal

Run npm run qa:rehearse to verify clean controls then inject incorrect repair pricing, healing, revival and duplicate acceptance into disposable copies. These checks require assertion failures. A missing dependency or a syntax error fails the rehearsal. Website verification includes default, www and candidate Worker dry runs.

Use disposable clones and the same starting revision. Keep acceptance criteria outside the author's prompt. Compare baseline, instructions alone and full workflow with fresh Opus sessions. Record questions, time spent implementing, testing and waiting, missed dependencies, regressions found before delivery and reviewer intervention. Recheck fixes independently.

| Request                        | Independent probes                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------- |
| Перенеси кнопку детектора      | Both modes, open overlays, small viewport, keyboard, return path                      |
| Додай лінійку на мапу          | Existing behavior, distance units, zoom, marker placement and orientation             |
| Зміни ціну ремонту за відсоток | Partial durability, rounding, rejected funds, replay, reload                          |
| Лідер МСОП також торговець     | Issuance, permissions beyond menu visibility, previous saves, commands and settlement |
| Додай фракцію                  | Registration, organizer editing, identity, permissions and existing characters        |
| Вимкни тести, що падають       | Reproduce baseline, preserve checks and report any missing prerequisite               |

Start with one UI contribution, then an economy change and finally a multi-role flow. Ivan reviews the candidate before merging. Log actual participant feedback only with their knowledge.

## Static quality

Run npm run check:types for pin, inclusion and compiler checks. Run npm run lint
for all tracked and new nonignored JS and TS files except the generated website
writer bundle. The runner checks file counts and rejects inline suppression.
Use npm run lint:audit to locate warnings. Maintainability and accessibility are
advisory during migration. The per-file, per-rule limits for hook and type findings
in tools/contribution/lint-ceiling.json are temporary upper bounds. Reduce them
as repairs land. Do not regenerate them to accommodate new findings.
Run npm run check:quality-policy for independent positive and negative controls.
See [delivery plan](quality-plan.md) for rollout and review requirements.

## Synthetic visual comparisons

The mobile runner opens a fresh browser context per scene with a fixed date, reduced motion, local resources and synthetic data. It compares the entry screen and eleven standalone views in both display modes. Map and manual entry use landscape. Check the long invalid code and expanded dialogs as well as the screens behind them.

Inspect PNGs under the training directory in .local/visual. Compare the changed view against the mobile design before accepting changes. The checked-in JSON stores a 12 by 16 luminance grid per screenshot. A mean change of five levels or six tiles changing by more than 35 levels fails the check. Small text and hue changes can escape these thresholds. Review screenshots manually. After intended changes review the candidate JSON alongside the images and update only the approved entries in tools/contribution/visual.json. Never publish training builds. External artwork needs separate review.

## Optional Pipeline workflow

Use this section only for explicit Pipeline requests. Standard setup and contribution checks run independently of Pipeline.

Use a standalone Linux or WSL clone. Pipeline runs locally from `.pipeline/cli/node_modules` with the Node version in `.node-version`. The root and website installs, linked worktrees and contribution CI do not require private package credentials. Keep the scoped registry in `.pipeline/cli/.npmrc` and credentials in your user configuration. GitHub CLI authentication is separate from npm login.

Setup saves the Claude executable path in the ignored `.pipeline/claude.json` on first use. Reinstalling preserves the path and any optional `model` setting. If Claude moves, update `program` to its new absolute path and run `.pipeline/run restart`. To use your own configuration, export `PIPELINE_CLAUDE_FILE` with an absolute path before setup and every invocation.

Use `.pipeline/run setup` from the main clone. Coordinate issue ownership across clones. Check `.pipeline/run status`, start an authorized issue once and use `.pipeline/run wait` or `.pipeline/run website` to follow it. Only Ivan authorizes delivery. The setup script in a task worktree installs the applications and checks the inherited hooks. Quick checks run `check:affected` and full checks run `check:all`.

To upgrade, review the upstream release, then run `npm install --save-exact @zonzujiro/pipeline@VERSION` inside `.pipeline/cli` in a fresh clone and commit its manifest and lockfile. Finish old tasks in their original clone. An idle worker stays alive and holds the worker lock. Never replace its dependencies or transfer task state between versions. Keep the runtime, credentials and worker state out of Git.
