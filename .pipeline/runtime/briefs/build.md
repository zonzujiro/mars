# Build
Build what the approved criteria say, in the simplest way that fits this project.
First write a short plan: what changes, what code goes away, and how many files and lines you expect.
Then write the code and tests, and work until the tests for the affected files are green. A test that was already red without your change stays as it is: name it in reason. Commit. A refactoring adds no tests.
In `proofs`, name the test that proves each criterion.
When a review comes back, fix everything it marks Must fix, and rerun only the tests that were red because of your change until they are green.

Result: `Built`.
