---
name: mars-feature
description: Implement MARS features, fixes and gameplay changes from plain language, including додай, зміни and виправ requests.
---

Start from the user’s scenario. Check docs/contributor-checks.md and the actual consumers. Demonstrate existing behavior first if it may already satisfy the request. KPK is comparative evidence. Confirm which behavior the user wants when MARS differs.

For new features follow the Pipeline instructions in AGENTS.md and CONTRIBUTING.md. Pipeline manages its own feature branches. For independent maintenance outside Pipeline fetch origin, fast-forward master and branch from it. Preserve dirty work and use a separate worktree if needed. For follow-ups continue the feature branch. Ask only about material choices, with an example in the user's language. For a merchant discount, check who qualifies, repair eligibility and invoice rounding. Trace seller, buyer, receipt, replay and saved state. For a faction trace enrollment, identity, permissions and existing characters.

Change the owning implementation, update its documentation and add regression tests against agreed behavior. Use mars-qa then independent mars-review. In Pipeline honor stage boundaries, leave independent review to Check and PR delivery to Pipeline. Fix confirmed findings and repeat affected verification. Prepare the PR using the repository template. Push or open it only when authorized. Stop before merge and deployment.
