# MARS mobile

Use the [M.A.R.S. LARP Space](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915) for game context (Space ID `page_space_14dc7308f11081919ad970e0d6ffeed9`). Check [Енциклопедія і розкриття лору](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) before changing what players can discover. Distinguish proposed mechanics and test data from established lore.

Keep unreleased event packs, organizer materials, private player data and unlock keys out of Git. Use synthetic fixtures for development and tests.

## PDA design and review

Before changing or reviewing player-facing UI, read [mobile design](docs/mobile-design.md), [UX acceptance](docs/ux-acceptance.md), the affected gameplay rules and the current implementation. These requirements apply to the pilot, prototypes and future versions. Carry forward accepted interactions and faction identities unless a user decision changes them. Record changes in the relevant design document and regression tests. A new feature or version does not reset prior decisions.

Review each changed flow in context, including transient and failure states. For v5, run the mobile regression checks and affected gameplay tests described in the acceptance document. Inspect actual screenshots with overlays open. Report observed failures and distinguish emulator checks, simulations and physical-device evidence. Do not claim UX acceptance from viewport size or successful clicks alone.

## Feature delivery

Use the shared repository workflow below by default. Start Pipeline only when the user explicitly asks to run it for this task. A feature request, issue number or permission to publish an issue alone does not authorize a Pipeline run.

When explicitly requested, run Pipeline from the main MARS checkout. Follow CONTRIBUTING.md. Use the authorized GitHub issue, or draft it and obtain permission before posting. Use the project-local .pipeline/run launcher. Check status, start the issue once and monitor with wait. If blocked, report the blocker and preserve the task. Never approve on the owner's behalf.

Inside a Pipeline assignment follow only the assigned stage in the supplied worktree. Do not start a nested task, switch branches, or deliver manually. Build implements, Check independently reviews, and Pipeline handles delivery only after explicit owner approval. Use the supplied check commands so Pipeline records evidence. Keep deployment separate.

## Shared repository workflow

For setup use CONTRIBUTING.md. For implementation, QA and independent review follow the matching shared skill under .agents/skills/mars-feature, mars-qa or mars-review (SKILL.md), even when the contributor only describes the outcome. See docs/contributor-checks.md for application boundaries. Use a fresh branch from fast-forwarded origin/master for independent changes. Keep corrections on the existing branch. Preserve unrelated work.

Use an independent read-only reviewer for material changes. Give them the original request, sources and exact candidate. Correct findings and recheck affected behavior. Disclose unavailable checks. Do not weaken tests, bypass hooks, publish data, merge or deploy to complete a feature request.
