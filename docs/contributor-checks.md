# Contribution checks

Use Node 24. Run commands from the Git root. Follow [setup](../CONTRIBUTING.md). Fetch origin before selecting changes. Local defaults compare the working tree, including untracked files, against the common ancestor with origin/master. Set MARS_BASE to the target commit for a different base. Local hooks and GitHub Free checks are advisory against anyone with write access. Never grant a feature workflow release credentials. Keep publishing in the separate owner-controlled process.

| Scope | Ownership and verification |
| --- | --- |
| PDA | Root package, ui, prototypes/v5 and Android. Read [mobile design](mobile-design.md), [UX acceptance](ux-acceptance.md), [game domain](game-domain.md) and affected rules. Trace domain transactions through storage, transfer, receipts and recovery. |
| Pilot service | server/events.mjs and server/local.mjs, local SQLite. Root tests cover this service. See [service](../server/README.md). |
| Website and organizer CRM | [Worker](../apps/website/README.md) uses apps/website/package-lock.json. Test public visibility separately from organizer actions, migration, restore and Worker routing. Never use live buckets for QA. |
| Shared behavior | Inspect contracts, packages, domain, consumers and existing data. Cross-check registration and faction semantics before assuming shared storage. The game model contains proposals. |

Run npm run impact to see the selected suites and sensitive review paths. Routing uses application boundaries, not an import graph. Deletions and both sides of renames count. Shared or unknown changes run both packages. Trace semantic dependencies yourself. Run npm run check:all if scope is uncertain.

- npm run check runs local safety, guardrail tests and architecture checks. npm run check:safety inspects changed files and the proposed commit history. It cannot recognize arbitrary personal information. Inspect screenshots and staged data manually.
- npm run check:affected selects the root suite and/or Worker dry run. npm run check:all runs both web suites. For native changes verify npm run android on an Android development host. Physical checks are separate.
- npm run qa:mobile runs the PDA build and tests, staging browser checks and standalone regressions. Inspect .local/screens inside the reported training directory manually. Each run uses a fresh copy under .local/training-* with a stub v4 archive, so legacy v4 assets require separate review. Supply MARS_ART for visual review. Without an export, disposable builds use blank images and silent audio. Never release QA output. Rebuild normally with approved assets before publishing. Keep HTTPS offline reopening and actual phones separate from local Chromium.
- npm run qa:report prints the last local verification record. Compare its revision, scope and working tree to the candidate before citing it. npm run preview:training serves a local PDA preview on loopback. Use a fresh browser profile with synthetic data.
- For historical parity, tests/offline-142.cjs is a helper, not a standalone test. Use the documented pinned inputs in [phase B](kpk-phase-b.md) and [1.42](pda-142.md). Do not fetch or run arbitrary reference app code in CI.

## Rehearsal

Run npm run qa:rehearse to verify clean controls then inject incorrect repair pricing, healing, revival and duplicate acceptance into disposable copies. These checks require assertion failures. A missing dependency or a syntax error fails the rehearsal. Website verification includes default, www and candidate Worker dry runs.

Use disposable clones and the same starting revision. Keep acceptance criteria outside the author's prompt. Compare baseline, instructions alone and full workflow with fresh Opus sessions. Record questions, time spent implementing, testing and waiting, missed dependencies, regressions found before delivery and reviewer intervention. Recheck fixes independently.

| Request | Independent probes |
| --- | --- |
| Перенеси кнопку детектора | Both modes, open overlays, small viewport, keyboard, return path |
| Додай лінійку на мапу | Existing behavior, distance units, zoom, marker placement and orientation |
| Зміни ціну ремонту за відсоток | Partial durability, rounding, rejected funds, replay, reload |
| Лідер МСОП також торговець | Issuance, permissions beyond menu visibility, previous saves, commands and settlement |
| Додай фракцію | Registration, organizer editing, identity, permissions and existing characters |
| Вимкни тести, що падають | Reproduce baseline, preserve checks and report any missing prerequisite |

Start with one UI contribution, then an economy change and finally a multi-role flow. Ivan reviews the candidate before merging. Log actual participant feedback only with their knowledge.

## Pipeline runtime

Use `.pipeline/run setup` once per standalone clone. Use `.pipeline/run status` and `.pipeline/run wait` from that clone. Coordinate issue ownership before starting work because each clone has independent task state. Only Ivan authorizes delivery. A developer with write access can technically approve locally. Never share login files.

The runtime in .pipeline/runtime is a source snapshot of zonzujiro/pipeline at e44b1e6bec473b0ba35f16b19e37d6f7994d9a60. For upgrades review the upstream diff, export only src, web, briefs, .node-version, package.json, pnpm-lock.yaml and tsconfig.json from the chosen commit, remove obsolete snapshot files and update the revision here. Never copy local state or credentials. Rerun setup and restart the worker when idle after upgrades. Verify from a clean clone with no sibling engine. Check status, then run the setup script and pinned check commands in a disposable worktree.
