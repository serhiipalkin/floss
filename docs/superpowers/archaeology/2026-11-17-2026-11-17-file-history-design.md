# File history Code Archaeology

Spec: `docs/superpowers/specs/2026-11-17-file-history-design.md`. Method: read the code with Read/Grep. Bash is clamped (no `git init`, no experiments), so git-behaviour claims below are documented behaviour, marked "not run" where they are.

V-memory: the recall block held no prior audit of this feature. Hits used: the 2026-10-30 refactor audit (sibling code, still accurate for `server/files`, `server/render`). Memory leads re-verified: `fileWf` has no branch for a new prefix (leak lead holds), `setS`/`layOld` lead holds. Phase 1C's `_knowledge-base/git-cli.md` already records `--root`, `-m`, single-file `--follow`; not repeated beyond what the code forces.

## 1. Matrix

Dimensions the new page and its entry points branch by.

| Dimension | Values | Existing code that branches on it | Spec handles? |
|---|---|---|---|
| Id kind that shows a file | `fx:<root>\n<path>`, `df:<repoId>\n<path>`, `f:<id>` block, `img:`/visual/doc/note/template/`task:` | `fileOf` (`web/js/blocks/floating.js:19`), `fileWf` (`fileblock.js:40`), `show()` (`floating.js:60`) | Only `fx:`/`df:` as sources; no word on `fileWf`, block restore, or ed.title |
| File vs folder row | `fxRow(..., dir)` | `fxStar` returns '' only for a root row (`k.endsWith('\n')`); copy button shows on files, folders and roots (`files.js:64`) | Spec says "Files rows"; a History button on a folder/root row is a non-goal (folder history) and must be gated on `!dir` |
| Root is a git repo top | root = top, root inside a repo, root outside any repo, root under a symlink | `fileView` accepts any absolute root (`files.js:72`, decision 28); `fileDiff` takes a Repos-row id and `chgTop` | Handled by `rev-parse --show-toplevel`; symlink case not handled (see 2) |
| File state in git | committed+clean, committed+modified, staged rename, untracked, tracked then deleted, never committed | `fileDiff` (`pages.js:15-26`) covers tracked / untracked / gone | Spec: "Uncommitted changes" row and "No commits touch this file yet." Combination untracked file (Uncommitted row, zero commits) is unspecified |
| Commit kind | normal, root commit, merge, rename commit, file deleted in the commit | `gitDiff` uses `--root -m --first-parent` (`git.js:27`) | Spec's `diff-tree -p -M` has none of `--root`, `-m`, `--first-parent` |
| Diff view | split, unified, (ctx all / changes only) | `fileDiff` params `view`, `ctx` (`pages.js:28`); CSS flips split to unified at viewport 700px (`styles.js:75`) | Spec: split/unified only; no ctx toggle (fine) |
| Viewer surface | floating panel iframe, block iframe, own window, copy link | `openVisual`, `fileSection`, `popVisual`, `linkcopy` | All iframe hosts: OK. Narrow width: panel is 760px default |
| Theme | light, dark | `DOC_VARS` + `DIFF_CSS` define both | Spec reuses tokens: OK |
| Commit count | below / at / above 500 | none (`gitLog` returns `more: n === commits.length`, `git.js:16`) | "Load more" adds 500 but the page is link-only (see 3) |

Tested cell for existing diff page: the `/files/diff?repo={repo}&path=notes.md` golden covers one cell (tracked, modified). The new page must not claim the other cells work by analogy.

## 2. Shared State

**`root` + `path` (query of the new route).** Set by the client in `fh:` id -> `URLSearchParams`. NOT validated by anything yet. `fileView` is the only sibling that takes a bare root: checks `path.isAbsolute(root)` and `f.startsWith(root + path.sep)` (`files.js:73-75`). `fileDiff` instead goes through `chgTop(id)` so it never sees a client path as a root. The new route reads an absolute root straight from the client and passes the file's directory to `git -C`: it must repeat the isAbsolute and containment checks, or `?root=/&path=etc/passwd` runs git against arbitrary directories. Not an exploit (read-only git, output is a diff of tracked content), but a path-confinement regression against `fileView`'s contract.

**Repo-relative path given to git.** Gap: spec computes the toplevel from `git -C <dir of file> rev-parse --show-toplevel` and then needs `path` relative to that top. `--show-toplevel` returns a resolved (real) path; `root` from the client is not resolved. If `root` or any ancestor is a symlink (macOS `/tmp`, `/var`, `~` symlinked checkouts; the test helper itself does `fs.realpathSync(os.tmpdir())` at `test/helpers/server.mjs:39` to avoid exactly this), `path.relative(top, file)` yields `../..` segments. Constraint: `realpathSync` the file before relating it to the top. Gap case: file deleted from disk (a history of a deleted file is the interesting one) means `git -C <dir of file>` fails if the directory is gone, and the spec maps a git failure to "Not in a git repository." -> wrong message. The `git()` helper rejects on any nonzero exit with the stderr text (`git.js:6`); the spec gives no way to tell "not a repo" from "bad cwd" or "unknown revision".

**`h` (selected commit).** `sha()` (`git.js:28`) returns `WORK` or a 40-hex; it does not check membership in the file's list. `h` not in the loaded 500 (deep link, "Load more" not applied, or a sha from another file) leaves the diff pane without a path-at-that-commit (spec: "limited to the file's path at that commit" - this value comes only from the `--name-status` line of the list). Unset `h` -> newest row; unset `h` with an Uncommitted row on top: spec says "the newest row is selected" - ambiguous whether that is the Uncommitted row or the first commit. `sha()` throws a plain `Error` -> router answers JSON `{error}` with 400 (`router.js:16`); inside the iframe that renders as raw JSON, same as `fileDiff`'s "Outside the repository". Page route should render errors as HTML for the in-page cases.

**`view`.** `fileDiff` sets default `split` and only checks `=== 'unified'`. Same for the new page; carry it through every row link (the `q()` helper in `fileDiff` is local to that function, `pages.js:28`).

**Commit list `n`.** Does not exist as state today. "Load more adds 500" with a script-free page means an `n` query param on every link (view, h, n), and the server re-runs the whole `git log --follow` for the larger n (no cursor in `--follow`; log has no stable offset except `--skip`, which works with `--follow` but is not stated).

**`S.repos` / `r.top` on the client for the `df:` entry point.** `fileOf('df:')` looks in `S.repos` only, while the server's `chgTop` also reads `scan.changes` repos (`changes.js:55`). A diff opened from a Changed-files row whose repo is not in `S.repos` already has `file: undefined` (`floating.js:21`): the History button derived from `df:` (needs `r.top`) is then unbuildable. Latent today (Edit button hides), becomes a missing History button.

## 3. Sibling Code

**`fileDiff` (`server/render/pages.js:10-38`).** Read in full.
- Gate: Repos-row id via `chgTop`; `rel` confined to `top`. Tracked check `ls-files --error-unmatch -- rel`; untracked handled by synthesising an all-add hunk (`pages.js:22-25`, 8000-byte NUL sniff, 2 MiB cap).
- Inputs: `repo`, `path`, `view`, `ctx`. CSP `default-src 'none'; style-src 'unsafe-inline'` - no script. The spec's "needs no script beyond what `/files/diff` already has" is right in effect (it has none) but worded as if it has some. A link-only page is feasible; there is nothing to reuse.
- Edge handled: binary (`/^Binary files /m`), gone file, no hunks.
- Latent bugs a copy inherits:
  - Argument/pathspec injection by name: `rel` is passed after `--` (good) but as a pathspec, not literal. Git treats `*`, `?`, `[` in a pathspec as globs unless `--literal-pathspecs`. Next.js-style `[id].js`, `*.test`-named files match siblings (documented git behaviour, not run). `--follow` requires exactly one path, and a glob pathspec can break that. Same flaw in `gitDiff` (`git.js:27`). The new route should run with `--literal-pathspecs` (a global option; `git()` prepends only `-C cwd`, so it goes first in the args array).
  - `diff-tree ... --first-parent -m` is used for the "last commit" fallback (`pages.js:20`), single path only: a file whose last commit was a rename shows as a full add. The new page, being rename-aware, hits this directly.
  - `git diff HEAD -- rel` in a repo with no commits fails (`HEAD` unknown) -> the `git()` rejection becomes JSON 400. History of a file in an empty repo hits the same path.
- Header/CSS: `DIFF_CSS` (`styles.js:61-75`) has global single-letter selectors: `.a`, `.d`, `.e`, `.h`, `.n`, `.c`, `.s`, `.w`, `.m`, `.sp`, `.pa`, `.pd`, `p{margin:24px}`, `header{position:sticky}`, `.uni{display:none}` + `@media (max-width:700px)`. New list markup reusing the same stylesheet must avoid those class names (an `<a class="a">` row turns green). The 700px media query is viewport-based, but the diff will sit in a half-width right pane: at the panel's default 760px the split table renders in about 380px (cramped), while below 700px the existing rule forces unified. The spec's own breakpoint (about 600px, panes stack) disagrees with the 700px diff flip: between 600 and 700px the panes sit side by side with a unified diff, above 700px side by side with a split one.

**Rename-pair path (git.log vs diff-tree).** Spec: list from `git log --follow --name-status`, diff from `diff-tree -p -M` "limited to the file's path at that commit". Limiting `diff-tree -M` to only the new name hides the old side, so rename detection cannot pair and the commit shows as add of the whole file (not run; Phase 1C KB flags the same as unverified). Needs both the old and new path in the pathspec for rename commits. The `--name-status` row is the only source of the old path: `R<score>\told\tnew`, and ONLY when the follow reached it; `git log` with a custom `--format` plus `--name-status` interleaves record text and a blank line, and a merge commit has no status line at all (log shows no diff for merges by default) - the parser must tolerate a record with no status line. Existing record separators in the repo: `%x1f` / `%x1e` (`git.js:10`).

**`gitLog` / `gitCommit` / `gitDiff` (`server/git/git.js`).** The Git graph block's data. `gitDiff` is the only sibling that uses `--root -m --first-parent`; it has no rename handling, no `--literal-pathspecs`. `gitTop(id)` resolves Repos-row id only, no filesystem root. `sha()` is the right validator; reuse it. Header comment says "Read-only git commands only" - the new commands (`rev-parse`, `log --follow`, `diff-tree`, `status`/`diff`) all are.

**Entry point 1: Files row (`web/js/blocks/files.js:62-65`, `files.css:22-25`).** `fxRow` markup: `<button class="fxr" data-act="fx">` containing `.fxcp` (copy, `margin-left:auto`) then `.fxfav` (star). Nested `data-act` is safe: `onClick` uses `closest('[data-act]')` so the inner span wins (`router.js:5-9`), as `fxcopy` already proves. CSS couples the two: `.fxcp{margin-left:auto}` and `.fxcp+.fxfav{margin-left:0}`; a third element between or beside them needs both margin rules and a `.fxr:hover`/`.fxr.on` display rule (`files.css:25`) rewritten. Copy button is on folders and roots as well; a History button must be written only for files (`!dir`). Keyboard: the buttons are `<span>`s, not focusable; the copy button's precedent (same flaw) means History would also be mouse-only.

**Entry point 2: floating panel header (`web/js/main.js:57` markup, `floating.js:60-75` `show()`).** The header is one template-string in `main.js`; `show()` re-points `vwin`/`vblock` `data-id` and toggles `vedit` per tab. A History button must be added to that template and handled in `show()` for every tab kind (hidden unless `id` starts with `fx:`/`df:`, `data-id` rewritten to the `fh:` id). It must be hidden for an `fh:` tab itself (spec silent: "whenever it shows a file (`fx:` preview or `df:` diff)" - an `fh:` tab is not either, fine). Existing mismatch: `ed.title` strips `/ · diff$/` only (`floating.js:71`); an `fh:` tab with `file` set would read "Open foo · history in <editor> to edit it". Spec also names the panel's button "Add as block"; the real label is "Move to a block" (`main.js:57`, `data-move="1"`, closes the tab first, `floating.js:167`).

**Tab/block machinery that `fh:` rides on.** `openVisual` -> `fileOf(id)` is the only id resolver; returns `{title, url, ic, file?}`. `fileOf` for `fh:` must be added before the final `S.notes`/`S.visuals` fallthrough or it returns null and the tab silently shows "No longer there". `fileBlock` stores `f:fh:<root>\n<path>` in layout (`fileblock.js:48`); on reload `fileSections` calls `fileOf(b.id.slice(2))` (`:34`, `:36`) - requires `fh:` support in `fileOf` or the saved block is dropped. `fileWf` (`:40-46`) has no `fh:` branch (falls to visuals/docs, returns null): with `layOld` set (first-time copy of the legacy shared layout) an `fh:` block of another workflow is not filtered and leaks into this one (memory lead re-verified; same defect class fixed for `fx:`/`df:`). Needs an `fh:` branch resolving like `fx:` (by root against `foldersOf`).

**Live refresh.** `floating.js:117-127` polls `/api/fs/stat` every 2s, but only for iframes whose pathname matches `/^\/files\/(view|diff)$/`. A history page is not in that set: after a commit on the file it goes stale until the tab is reloaded. Extending the regex is not enough: `fileStat` for `root`+`path` returns only file mtime/size (no HEAD sha; the `@sha` suffix exists only on the `repo` branch, `files.js:67-69`), so a commit that does not change the working file (amend of message, a commit on another branch's checkout) would not change `v`. Unknown: whether the owner wants live refresh at all (the spec is silent). That is a finding, not an assumption.

**Icon.** `ICON` in `web/js/util.js` (`:19`...) has no clock/history glyph (grep for `clock|history` finds nothing), so "a History button (clock icon)" means a new entry in that shared map.

## 4. External APIs (via context7)

Context7 tools are not in this session's tool list; the only external API is the git CLI, which Phase 1C owns (`docs/superpowers/library-audit/_knowledge-base/git-cli.md`). From the repo's own use: git is called through `execFile('git', ['-C', cwd, ...args], { maxBuffer: 64 << 20 })` (`git.js:6`); tests run the server with `PATH=/usr/bin:/bin` and `HOME=<tmp>`, so no global git config exists in tests (no `core.quotepath` override: non-ASCII file names in `--name-status` arrive octal-quoted unless `-z` or `-c core.quotepath=false`; documented git behaviour, not run).

## 5. Regression Surface

| Path that works today | If the new code breaks it |
|---|---|
| `fileOf` (`floating.js:19`) - resolves every tab, block, link copy, own-window | A wrong prefix check or a reordered branch makes every `fx:`/`df:`/visual tab resolve wrong or null |
| `show()` (`floating.js:60`) - every panel tab | An exception from the History button logic (e.g. `S.repos.find` returns undefined for `df:`) stops the tab painting, the panel never opens |
| Panel header template (`main.js:57`) | Extra button changes header wrap: the header already carries select, Edit, `…`, Move to a block, link, Open in window, close; narrow panel (about 400px) is the CLAUDE.md check |
| `fxRow` markup/CSS (`files.js:64`, `files.css:22-25`) | Row hover layout for every file and folder; `fxcp`/`fxfav` margin coupling; row height fixed at 26px |
| `fileSections` / `fileWf` (`fileblock.js`) | A layout restore that cannot resolve `f:fh:...` drops the block; an exception here runs at snapshot time and breaks layout restore for the workflow |
| `DIFF_CSS` shared by `/files/diff` | Editing it for the history pane (e.g. the 700px query, `p`, `header`) changes the existing diff page; the `/files/diff` golden hashes (>300 chars -> sha256, `routes.test.mjs:78`) change |
| `diffTables` / `parseDiff` (`render/diff.js`) | Shared with `/files/diff` and `test/unit/diff.test.mjs`; the history page must not change them |
| `server/files/routes.js` route table | Same table serves `/files/view`; route order matters (first match, `NEXT`); a history route must not shadow or be shadowed |
| Poll at `floating.js:117` | A new URL shape in an iframe `src` must not throw in `new URL(...)`/`fetch`, and must not hit `/api/fs/stat` with a query it rejects (`fileStat` throws 404 `Not a folder` if `root` missing) |
| Golden `test/golden/routes.json` | New routes added to `routes.test.mjs` need `UPDATE_GOLDEN=1`; existing entries must stay byte-identical |

## 6. DRY Findings

1. **Diff body assembly.** `fileDiff` builds header + split/unified toggle + `diffTables` output + binary and empty messages (`pages.js:27-37`). The history page needs the same body for the selected commit. A second copy of the binary/empty/`diffTables` tail would be the third place that knows the table markup. Decision for the plan: extract the body/segment-toggle part of `fileDiff` and share it, or state why not.
2. **Page shell.** `fileDiff` hand-writes the `<!doctype>` + CSP + headers (`pages.js:36-37`); `fileView`'s `page()` does the same with a different CSP (`files.js:77-79`). History is a third; at least reuse the CSP string/headers.
3. **Path confinement.** `path.resolve` + `startsWith(root + path.sep)` is repeated in `fileDiff`, `fileStat`, `fileView`, `listDir`. The history route is a fifth copy unless it calls one.
4. **Relative-time / date formatting.** Client has `ago` (`docs.js`); the server has no date formatter (the graph block formats on the client from epoch ms: `at * 1000`, `git.js:15`). The history page is server-rendered, so a date format is new code with the timezone trap in section 7.
5. **Log parsing.** `gitLog` parses `%H%x1f...%x1e` records (`git.js:10-16`); the history list needs the same record format plus status lines. Extend `gitLog` or add a sibling in `git.js` next to it, not in `pages.js`.
6. **Go to / open file helpers.** `openVisual`/`fileBlock` already do panel and block; nothing to add for "Move to a block" (spec is right to reuse).

## 7. Design constraints for the spec

1. The route confines `path` to `root` exactly as `fileView` does (absolute root, `startsWith(root + sep)`), and resolves symlinks on the file (`realpathSync`) before relating it to the repo top.
2. A git failure is classified: no repo, missing directory, empty repo (no HEAD), unknown commit each get their own message; "Not in a git repository." only when `rev-parse --show-toplevel` itself says so. A deleted file (directory may exist) is a supported input.
3. Every git call uses `--literal-pathspecs` (names with `[`, `*`, `?`, leading `:`), and passes the path after `--`.
4. Per-commit diff uses `--root`, `-m`, `--first-parent` (as `gitDiff`) and passes BOTH old and new path for a rename commit; the parser handles records with no status line (merges) and `R<score>` lines. Non-ASCII names are decoded (`-z` or `core.quotepath=false`). A test must pin this with a rename that also edits the file, a root commit, and a merge.
5. `h` must be in the loaded list (or the page says so): decide and state which row is selected when `h` is absent, absent-but-valid, or beyond `n`; and whether the Uncommitted row or the newest commit is "the newest row". Carry `view`, `h`, `n` on every link. Untracked file with no commits: Uncommitted row, no commits message.
6. The history stylesheet adds its own namespaced classes; it must not reuse `.a .d .e .h .n .c .s .w .m .sp .pa .pd` for list markup, must not change `DIFF_CSS` rules the existing page depends on, and must decide split vs unified in the right pane (the 700px viewport query does not describe a half-width pane). The "about 600px" stacking breakpoint must be reconciled with it.
7. Dates are rendered in a fixed zone and format (or as ISO) on the server; local-time formatting makes the `/files/history` golden differ across machines and DST. Test commits use fixed `GIT_*_DATE` as `gitFixture` does.
8. Client: `fileOf` gets an `fh:` branch placed before the visuals/docs fallthrough; `fileWf` gets an `fh:` branch resolved like `fx:`; `show()` hides the History button for non-file tabs and for `df:` ids whose repo is not in `S.repos`; `ed.title` stripping covers ` · history`.
9. Files row: History button only when `!dir`; update both `.fxcp` margin rules and the `.fxr:hover` / `.fxr.on` display rule in `files.css:22-25`; both themes via existing tokens (no new colors).
10. A clock/history icon is added to `ICON` in `web/js/util.js` (shared file) - no existing glyph.
11. Live refresh is an explicit decision: either the history tab goes stale after a commit (document it) or the poll regex and `fileStat` learn HEAD for root-based paths.
12. The route returns HTML errors for in-page conditions (bad `h`, outside repo); a thrown `Error` yields JSON 400 inside the iframe (`router.js:16`).
13. Nothing imports `server/http/router.js` (`architecture.test.mjs:19`); the renderer must not import `server/files/files.js` from `server/render/pages.js` (`files.js` already imports `pages.js`: a cycle). No assignment to `scan`/`flags`/`seqs`/`prefs` outside `server/store/`.
14. Test plan constraint (stated as constraint, not design): the fixture repo has one commit (`test/helpers/server.mjs:25-34`); the rename case needs a repo the test builds itself, with `realpath`ed temp dir and fixed dates; `PATH` in the server child is `/usr/bin:/bin`.
15. Spec text fixes: the panel button is "Move to a block", not "Add as block"; `/files/diff` has no script, so "no script beyond what /files/diff has" means none.

## 8. File Touch Map (for Phase 2 partitioning)

| File | Change | Flag |
|---|---|---|
| `server/files/routes.js` | add `GET /files/history` route | SHARED RESOURCE (route registry, order matters, first match wins) |
| `server/render/history.js` (new) or `server/render/pages.js` | history page renderer | `pages.js` is shared with `fileDiff` and imported by `files.js`; prefer the new file |
| `server/render/styles.js` | add history CSS constant (do not edit `DIFF_CSS`) | SHARED RESOURCE (all server pages' CSS) |
| `server/git/git.js` | file-log parser / `--literal-pathspecs` helper if placed here | shared with graph block routes |
| `server/render/diff.js` | read-only (reuse `diffTables`, `parseDiff`); extracting the diff body is a touch to `pages.js` instead | do not edit |
| `server/files/files.js` | maybe `fileStat` (live refresh only if decided) | shared with `/api/fs/stat` |
| `web/js/blocks/floating.js` | `fileOf` `fh:` branch, `show()` button handling, poll regex (if decided), `on('fhist')` action | SHARED RESOURCE (every tab and block resolver) |
| `web/js/main.js` | panel header template (History button) | SHARED RESOURCE (index of the panel markup; one long line) |
| `web/js/blocks/files.js` | History button in `fxRow` (files only) | |
| `web/css/files.css` | `.fxcp`/History margin and hover rules | |
| `web/js/blocks/fileblock.js` | `fileWf` `fh:` branch | |
| `web/js/util.js` | new icon in `ICON` | SHARED RESOURCE (shared icon map every block reads) |
| `test/routes.test.mjs` + `test/golden/routes.json` | new calls | SHARED RESOURCE (golden regenerated with `UPDATE_GOLDEN=1`; diff read) |
| `test/` new test file (history unit/route test with a temp rename repo) | new | |
| `docs/app.md`, `docs/decisions.md` | document the feature, if the owner's request counts as a decision | docs |
