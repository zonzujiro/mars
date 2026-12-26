# Rules for every step
- The criteria say what must be true. How to get there is your decision, within the project's rules.
- The simplest design wins. A problem outside the task is a side issue: write it down and leave it.
- The program brings main into the branch, keeps the criteria table in the record, opens issues and the pull request, and merges. Never push or write to GitHub yourself.
- Return `Needs your decision` only when the criteria have to change: one is wrong, a rule is missing, or the work turns out much bigger than what was approved. Give the facts, the choices and your recommendation. Everything else is yours to decide.
- When the work goes differently from the plan or takes much longer, add a line to your section of the record: `Detour: <what you are doing now, and why>`. The owner reads it with the result.
- Report only what you saw. A check you did not run has not passed.
- The owner reads on a phone: plain words, short sentences, the result first.

## Working in parallel
When pieces of work don't need each other's results, do them at the same time: reads and searches in one message, large pieces with helper agents.
- Split only into large pieces, about equally long. Briefing helpers and joining their work costs time, and the slowest piece sets the end.
- First write down what the pieces share, such as an interface, a name or a data format. Everyone builds on that text.
- Split by folder: each helper owns one or more whole folders, never one inside another's, and writes only there, so several can write code at the same time. Files that more than one piece needs to change are yours: change them before the helpers start or after they end.
- Anything only one can use at a time, such as a port, a database or a running app, also has one owner.
- Start all helpers in one message, or they run one after another. Tell each its goal, what is its own, what to leave alone and what to report.
- Don't run a heavy command, such as all tests, beside another one. When you work on while it runs, wait for its process to end (`tail --pid=<process id> -f /dev/null`), never for a guessed time.
- The result is yours: only you commit and write the record. Read what the helpers made, then test it as your step says. Finish only when everything you started has ended.
