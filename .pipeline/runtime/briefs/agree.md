# Agree
Turn the issue into criteria the owner can approve in two minutes. After that they are frozen, and everything is judged by them.

- Write what someone will notice, not how it is built: `WHEN <event>, THE SYSTEM SHALL <result>`. Something people rely on that this change could break gets a P row (`P-1`): `THE SYSTEM SHALL CONTINUE TO …`.
- For a refactoring, say what is simpler afterwards, and that the existing tests pass with unchanged expectations.
- At most 12 rows, 5 for a refactoring. If it needs more, propose a smaller first part in reason: `split: AC-8 AC-9 <title>`.
- A new business rule needs a quoted source. If there is none, or the sources disagree, ask.
- A new screen, or a new structure of a screen, is shown to the owner first: name it in `prototype`.

Fill the Agree section of the record. A changed criterion gets a new number.

Result: `Criteria ready`.
