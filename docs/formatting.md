# Formatting contributions

Run `npm run format:check` to compare changed JS, TS, CSS, JSON and Markdown files
with the shared Prettier configuration. The default base is the merge base with
origin/master. Set MARS_BASE for a stacked PR. Run `npm run format` to rewrite
the entire changed files, including unstaged edits. Review the diff before staging.

The commit hook reads the index, including the staged Prettier configuration.
Lockfiles, bundled editor output, generated field assets, bundled Pipeline sources
and generated Android public files remain under their respective generators.
Keep mechanical cleanup separate from behavior changes.
