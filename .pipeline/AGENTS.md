# Maintaining this project's Pipeline integration

`.pipeline/` is reserved exclusively for Pipeline. Project code, scripts, tests and tooling always live outside this directory, even when Pipeline is their only caller.

- Use the project’s existing setup and verification commands. The project owns test selection, runners, services, fixtures, isolation, caching, reports and pass/fail rules. Fix a missing or unreliable check there and test it independently of Pipeline. Project commands and CI must work without this directory. Never import helpers from it or read its files to determine project behavior.
- Use the Pipeline profile to point to tracked project commands outside this directory. Keep only Pipeline configuration, its launcher and CLI installation, maintainer guidance and Pipeline-managed runtime data here. Do not add custom wrappers, workarounds or overrides.
- Preserve the trusted revision of verification scripts. When moving checks, verify which scripts and helpers Pipeline pins and which files come from the candidate. Check that a task cannot replace its own gate.
- If Pipeline itself needs a change, report it upstream with a reproduction. Do not patch installed files, shadow engine commands or maintain a local engine fork here. Upgrade through the project’s documented package pin and lockfile process.
- Keep credentials, installed dependencies and generated task data out of Git. Leave active worktrees, worker processes and run state alone.

After a change, run the affected project command directly and check the integration in a disposable worktree. Confirm that failures still reach Pipeline. For launcher-only changes, exercise the launcher independently.
