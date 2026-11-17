# Library audit: file history design (2026-11-17)

Spec: docs/superpowers/specs/2026-11-17-file-history-design.md

## 1. Tools Available
- Context7: NO. ToolSearch for `context7` returned "No matching deferred tools found". DEGRADED: WebFetch-only (git-scm.com manual pages).
- Bash is clamped for this agent (compound commands denied), so no experiment against a temp repo could be run. Claims about runtime git behavior are marked "documented" or "to confirm by test".
- Manifests: none relevant. The project is "no dependencies" (CLAUDE.md); the spec adds no npm package. The only external tool is the `git` CLI via `server/git/git.js:6` (`execFile('git', ['-C', cwd, ...])`).
- Recon doc: none handed.

## 2. Libraries Mentioned
| name | spec context | current | repo pinned | last release | maintenance | status |
|---|---|---|---|---|---|---|
| git CLI (`log --follow`, `diff-tree -p -M`, `rev-parse --show-toplevel`) | list and per-commit diffs | manual last updated 2.56.0 (git-scm.com/docs, fetched 2026-11-17) | none (system git; local version not checked, Bash clamped) | n/a | active | 🟢 OK |
| `diffTables` (`server/render/diff.js:24`) | diff rendering | in-repo | n/a | n/a | in-repo | 🟢 OK |
| `sha()` (`server/git/git.js:28`) | validates `h` | in-repo | n/a | n/a | in-repo | see finding M1 |

No third-party libraries; nothing stale, abandoned or major-behind.

## 3. API Signatures Verified
| call in spec | verified against | result |
|---|---|---|
| `git log --follow --name-status -n500 -- <path>` | git-log manual: "--follow: Continue listing the history of a file beyond renames (works only for a single file)" | valid; one file only, which matches the design |
| `git log` default merge handling with a pathspec | git-log manual, History Simplification | merges TREESAME to one parent follow only that parent; a change made on a side branch can be hidden (manual's file.txt example) |
| `diff-tree -p -M <commit> -- <path>` | git-diff-tree manual | no diff for a root commit without `--root`; no diff for merge commits without `-m`/`-c`/`--cc` ("--stdin ... does not show differences for merge commits") |
| `rev-parse --show-toplevel` | unchanged for years | OK |
| `sha(h)` | code, `git.js:28` | accepts only `WORK` or 40 hex chars; short hashes throw "Not a commit hash" |

## 4. Critical Findings 🔴
None.

## 5. High-Priority Findings 🟠
None by the library-currency definition. The three items below are API-signature drift between the spec and the code that already works, and they would ship wrong output if followed literally.

## 6. Medium Findings 🟡
- M1. The spec's per-commit diff command, `diff-tree -p -M`, drops two cases the repo already handles. `gitDiff` at `server/git/git.js:27` and `pages.js:20` use `diff-tree --root -p -m --first-parent --no-commit-id <h> -- <f>`. Without `--root` the file's creating commit (always the last row of a `--follow` list) renders an empty diff. Without `-m` a merge commit that appears in the list renders empty. Reuse `gitDiff` rather than a new call.
- M2. Pathspec limits the diff before rename detection. `-M` limited to `-- <path at that commit>` sees only one side of a rename, so the rename commit would show as a whole-file add or delete. To get the rename and its content diff, pass both the old path and the new path as pathspecs, with the old path taken from the `R<score>\told\tnew` line of `--name-status`. This follows from the documented pathspec/diff pipeline; it was not run locally (Bash clamped), so confirm with the planned rename golden test.
- M3. `--follow` with `--name-status` prints the rename status for the file at each commit. The path to use for a commit's diff is the path that commit's name-status line reports (new side for a rename), so the renderer must track the path per row, not use the path the user clicked. The spec says "limited to the file's path at that commit" but does not say where that path comes from.
- M4. Default history simplification (see section 3) can omit commits that touched the file on a merged side branch. `--follow` cannot be combined with `--full-history` guarantees, so this is a limitation to accept and document, not fix.
- M5. `sha()` requires the full 40-hex hash. The spec's "short hash" is display only. The `?h=` link must carry the full hash from `%H`. Passing `%h` throws.
- M6. `-n500` plus "Load more adding 500" needs `--skip=<n>` (or a larger `-n`); `--follow` with `--skip` is allowed, but confirm with a test that more than 500 commits works.
- M7. The `h` parameter is already allowed to be `WORK` by `sha()`, which fits the "Uncommitted changes" row; `gitDiff('WORK')` runs `git diff HEAD -- f`. For a renamed-but-uncommitted file or an untracked file this prints nothing. The spec should state what the row shows then.

## 7. Design Constraints for the Plan
MUST:
- Reuse `gitDiff(top, h, f)` (or the same flag set `--root -p -m --first-parent --no-commit-id`) for each commit's diff.
- Pass both old and new path as pathspecs when the commit's name-status line is a rename (M2), and carry the per-commit path from the `git log --follow --name-status` output (M3).
- Put the full 40-hex hash in `?h=` and validate it with `sha()`.
- Parse the log with a machine-safe format (`--format` with a field delimiter such as `%x00`/`%x1f`, and `-z` or care with tabs in subjects) rather than the human format.
- Add a golden test with a temp repo that has: a rename with edits, a root commit, a merge commit, and a file with uncommitted changes.
MUST NOT:
- Use `diff-tree -p -M` without `--root` and `-m`.
- Run any non-read-only git command, or pass user text to git other than after `--` or through `sha()`.
- Add a git or diff npm dependency (repo rule: no dependencies).

## 8. Open Questions for the Human
1. Accept that default merge simplification hides commits from merged side branches (M4), or add `--full-history`? Combination with `--follow` should be tested before choosing.
2. What does the "Uncommitted changes" row show for an untracked file (git diff HEAD prints nothing)?

## 9. Knowledge Base Updates
Created `docs/superpowers/library-audit/_knowledge-base/git-cli.md`.
