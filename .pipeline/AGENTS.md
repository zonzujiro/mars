# Maintaining this project's Pipeline integration

Keep this directory limited to connecting Pipeline to the project. Before adding anything here, ask whether a developer or CI would still need it if Pipeline were removed. If so, put it in the project's normal tooling and have Pipeline reuse it.

- Use the project’s existing setup and verification commands. The project owns test selection, runners, services, fixtures, isolation, caching, reports and pass/fail rules. Fix a missing or unreliable check there and test it independently of Pipeline. Ordinary project commands and CI must work without this directory.
- Keep the profile, launcher, CLI pin and integration-specific tests here. Add a wrapper only when the project command needs Pipeline-specific inputs such as a worktree location, lane or results path. Preserve the command’s exit status and diagnostics. Do not duplicate checks, parse console output to override a result, or silently retry failures here.
- Preserve the trusted revision of verification scripts. When moving checks, verify which scripts and helpers Pipeline pins and which files come from the candidate. Check that a task cannot replace its own gate.
- If Pipeline itself needs a change, report it upstream with a reproduction. Do not patch installed files, shadow engine commands or maintain a local engine fork here. Upgrade through the project’s documented package pin and lockfile process.
- Keep credentials, installed dependencies and generated task data out of Git. Leave active worktrees, worker processes and run state alone.

After a change, run the affected project command directly and check the integration in a disposable worktree. Confirm that failures still reach Pipeline. For launcher-only changes, exercise the launcher independently.
