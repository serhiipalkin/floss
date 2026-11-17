# File Git History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a WebStorm-style "Show History" for one file: a server-rendered page listing the commits that touched the file, with the selected commit's diff of it. It opens as a floating-panel tab, and the panel's existing "Move to a block" button moves it into the layout.

**Architecture:** A new read-only git module (`server/git/history.js`) lists the file's commits and diffs one of them. A renderer (`server/render/history.js`) writes a no-script HTML page at `/files/history?root=&path=[&h=&n=&view=]`. The page uses the existing `diffTables` and `DIFF_CSS`, plus its own `HIST_CSS`. The client adds the panel id `fh:<root>\n<path>` to `fileOf`, a History button on Files rows and in the panel header, and a clock icon.

**Tech Stack:** Node built-ins, the git CLI, vanilla JS/CSS. No dependencies.

**Spec:** [2026-11-17-file-history-design.md](../specs/2026-11-17-file-history-design.md). Pre-flight audits: [archaeology](../archaeology/2026-11-17-2026-11-17-file-history-design.md), [domain](../expert/2026-11-17-2026-11-17-file-history-design.md), [library](../library-audit/2026-11-17-2026-11-17-file-history-design.md).

## Global Constraints

- Vanilla HTML, CSS, JS and Node built-ins only. No dependency, no build step. Every git command is read-only.
- Every git call that takes a path runs as `git -C <top> --literal-pathspecs …` with `--` before the paths. This was checked on this machine: `--literal-pathspecs` is a *global* option and fails after the subcommand.
- The page's CSP is the same as `/files/diff`: `default-src 'none'; style-src 'unsafe-inline'`. It has no script, and all git text is escaped with `escH`.
- Colors only from theme tokens. `DIFF_CSS` already carries light and dark; `HIST_CSS` uses the same variables.
- Copy is sentence case. These strings are exact:
  - `Not in a git repository.`
  - `No commits touch this file yet.`
  - `Uncommitted changes`
  - `renamed from <old path>`
  - `Load 500 more`
  - the button title `Show this file's git history`
- `npm test`, `npm run check:ui` and `npm run check` must pass with clean output. Goldens change only on purpose.

## Decisions taken from the audits (builder calls, flagged to Serhii)

1. **The list** comes from `git log --follow -z --format=%x1e%H%x1f%an%x1f%ae%x1f%at%x1f%s --name-status -n<n> HEAD -- <rel>`.
   - It covers HEAD only, which is WebStorm's default view.
   - Each record's name-status gives that commit's path, plus the old path on an `R…` record.
2. **A commit's diff** is `diff-tree --root -p -M -m --first-parent --no-commit-id <h> -- <path> [<old path>]`, the same flags as `gitDiff`.
   - The old path is required on a rename. With only the new path, a rename shows as a whole-file add (verified).
   - `--root` makes the first commit diff against empty (verified).
3. **Uncommitted changes:** `git --no-optional-locks diff --no-ext-diff --no-textconv HEAD -- <rel>`. The "Uncommitted changes" row shows only when that diff is non-empty.
4. **The repo** comes from `git -C <realpath of the file's dir> rev-parse --show-toplevel --show-prefix`.
   - The repo-relative path is the prefix plus the file's base name. It is never built with `path.relative`; /var is a symlink on macOS (verified).
   - "Not in a git repository." shows only when the error text contains `not a git repository`. Any other git error shows git's own message.
5. **Picking a commit:**
   - The `h` parameter must pass `sha()` and be one of the listed rows; otherwise the newest row is selected.
   - Every link carries `root`, `path`, `n`, `view` and `h`.
   - The short hash is for display only.
6. **Diff layout:** the right pane defaults to `view=unified`, because `DIFF_CSS`'s split layout assumes the whole viewport. A Split/Unified toggle is kept, as on `/files/diff`.
7. **Live refresh:** the 2 s stat poll in `floating.js` also matches `/files/history`, so editing the file refreshes the Uncommitted row. A new commit with no file change doesn't refresh it; reopening the tab does.
8. **Class names:** `HIST_CSS` classes are prefixed `hs-` to avoid `DIFF_CSS`'s one-letter classes.
9. **Time zone:** dates render on the server as `YYYY-MM-DD HH:MM` in local time. The tests set `TZ=UTC`.

## Review Focus

- **A file name with glob characters** (`n[1].txt`) lists and diffs its own history, not a pattern match. This is pinned in Task 1.
- **A rename with an edit** shows the real edit and "renamed from old.txt", not a whole-file add. Pinned in Task 1.
- **The first commit of a file** shows its full content as additions, not an empty diff. Pinned in Task 1.
- **A file outside any repo, or a root that is relative or escapes**, gives the not-a-repo message or the folder errors that `fileView` gives. It never 500s with a stack. Pinned in Task 2.
- **A tab or block that is reopened** after a reload still knows its title: `fileOf` and `fileWf` handle `fh:`. Pinned in Task 3's click-through.

---

### Task 1: Git history module

**Files:**
- Create: `server/git/history.js`
- Test: `test/unit/history.test.mjs`

**Interfaces:**
- Consumes: `git(cwd, args)` and `sha(h)` from `server/git/git.js`.
- Produces:
  - `fileRepo(file: string) -> Promise<{ top: string, rel: string }>`. `file` is absolute; `rel` is repo-relative with `/` separators. It throws `Error('Not in a git repository.')` with `code: 404` when git says so.
  - `fileHistory(top, rel, n) -> Promise<{ rows: Row[], more: boolean }>`, newest first.
    - `Row = { h, an, ae, at /* ms */, s, path, from /* old path on a rename, else '' */ }`.
    - The list has an Uncommitted changes row on top (`{ h: 'WORK', s: 'Uncommitted changes', path: rel, from: '' }`) when the working diff is non-empty.
    - `more` is true when exactly `n` commits came back.
  - `historyDiff(top, row: Row) -> Promise<string>`, the unified diff text.

- [ ] **Step 1: Write the failing tests.** The test builds a temp repo (realpath'd `os.tmpdir()`, with fixed `GIT_AUTHOR_DATE`/`GIT_COMMITTER_DATE`, name and email env) by doing:
  1. commit `old.txt` with 8 lines, plus `n1.txt`;
  2. `git rm n1.txt`, `git mv old.txt 'n[1].txt'`, append a line, commit;
  3. append another line without committing.

  Tests:
  - `fileHistory lists WORK, the rename and the root commit`: three rows, `h` values `['WORK', <sha2>, <sha1>]`; `rows[1].from === 'old.txt'`, `rows[1].path === 'n[1].txt'`, `rows[2].path === 'old.txt'`.
  - `glob characters are literal`: `fileHistory(top, 'n1.txt', 10)` (the deleted file) gives exactly one row, and never the `n[1].txt` rows.
  - `historyDiff on a rename shows the edit, not a whole-file add`: the text includes `rename from old.txt` and has exactly one `+` content line.
  - `historyDiff on the root commit adds every line`: 8 `+` content lines.
  - `fileRepo gives top and rel through a symlinked tmp dir`: `rel === 'n[1].txt'`, and `top` is the realpath.
  - `fileRepo outside a repo throws the not-a-repo message`: a fresh `mkdtemp` folder rejects with the message `Not in a git repository.`
  - `n limits and sets more`: `fileHistory(top, 'n[1].txt', 1)` gives `more === true` and one commit row.
- [ ] **Step 2: Run** `node --test test/unit/history.test.mjs`. Expected: FAIL, because the module is not found.
- [ ] **Step 3: Implement** the three functions in `server/git/history.js`, as in decisions 1–5.
  - Parse the `-z` output by splitting on `\x1e`. Each record is the header fields (split on `\x1f`), then NUL-separated name-status triples or pairs.
  - The header comment says these are read-only git commands only, matching `git.js`.
- [ ] **Step 4: Run** the same command. Expected: all pass, with clean output.
- [ ] **Step 5: Commit**: `git add server/git/history.js test/unit/history.test.mjs && git commit -m "File history: list a file's commits across renames and diff one"`

### Task 2: History page and route

**Files:**
- Create: `server/render/history.js`
- Modify: `server/render/styles.js` (add `export const HIST_CSS`)
- Modify: `server/files/routes.js` (add the route)
- Modify: `test/routes.test.mjs` (add calls); `test/golden/routes.json` (regenerated)

**Interfaces:**
- Consumes: Task 1's functions; `diffTables` and `parseDiff` from `server/render/diff.js`; `escH`; `DIFF_CSS`.
- Produces: `historyPage(res, { root, rel, h, n, view }) -> Promise<void>` and the route `GET /files/history?root=&path=&h=&n=&view=`, which returns `text/html`. Task 3 links to this URL.

- [ ] **Step 1: Add golden calls** to `test/routes.test.mjs`:
  - `/files/history?root={w}&path=notes.md` (the fixture's one commit plus the uncommitted edit)
  - `/files/history?root={w}&path=../../etc/passwd`
  - `/files/history?root=relative&path=x`
  - `/files/history?root={tmpnorepo}&path=x.txt`, where `tmpnorepo` is a `mkdtemp` folder holding `x.txt`; add the var to `vars`
  - `/files/history?root={w}&path=notes.md&h=0000000000000000000000000000000000000000` (unknown sha, so the newest row is selected)

  In `test/helpers/server.mjs`, add `TZ: 'UTC'` to the child env.
- [ ] **Step 2: Run** `npm test`. Expected: the routes golden fails on the new calls only. If any *existing* golden entry changes because of `TZ`, stop and take it to Serhii.
- [ ] **Step 3: Implement `historyPage`.**
  - **Path checks** are the same as `fileView`: the root is absolute, and `path.resolve(root, rel)` starts with `root + sep`. They give the same errors, which the router turns into the same statuses as `/files/view`.
  - **Header:** the repo-relative path, the commit count, and the Split/Unified segment (`view` defaults to `unified`).
  - **Body:** `<div class="hs">` holds a `<nav class="hs-list">` of `<a class="hs-row" aria-current>` rows and a `<section class="hs-det">`.
    - Each row shows the short hash (none for WORK), the subject, the author and the date, plus `renamed from <from>` when set.
    - The detail section shows the full hash, author `<email>`, date, the full message (`git show -s --format=%B`), the path at that commit, and then the diff.
  - **Binary and empty diffs** use the same messages as `fileDiff`.
  - **Load more:** when `more` is true, a `Load 500 more` link with `n+500`.
  - **Errors:** a not-a-repo error renders a 200 page with `<p>Not in a git repository.</p>`. An empty list renders `<p>No commits touch this file yet.</p>`.
  - **Styling:** `HIST_CSS` lays out the two panes, the list at about 34% wide and scrolling on its own. Below `600px` the panes stack. It uses only the variables `DIFF_CSS` uses.
- [ ] **Step 4: Run** `UPDATE_GOLDEN=1 npm test`, then `git diff test/golden`. Read the diff: only the new history entries are added, and the fixture's notes.md page shows WORK selected and the `Fixture commit` row. Then run `npm test` again. Expected: pass, with clean output.
- [ ] **Step 5: Commit**: `git add server/render/history.js server/render/styles.js server/files/routes.js test/routes.test.mjs test/golden/routes.json test/helpers/server.mjs && git commit -m "File history page at /files/history: commits on the left, the picked one's diff on the right"`

### Task 3: Open it from Files rows and the panel

**Files:**
- Modify: `web/js/util.js` (add `ICON.clock`, Lucide's `history` glyph: `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>`)
- Modify: `web/js/blocks/floating.js`:
  - add an `fh:` branch to `fileOf`: `{ title: base(path) + ' · history', url: '/files/history?' + params, ic: 'clock', file: root + '/' + path }`
  - add `history` to the poll regex
  - in `show()`, set the History button's `data-id` and its hidden state
  - add `on('vhist')`
- Modify: `web/js/main.js:57` (a History button in the panel header, before Edit)
- Modify: `web/js/blocks/files.js` (`fxRow`: a `fxhist` button before the copy button, on files only)
- Modify: `web/js/blocks/fileblock.js` (`fileWf`: treat `fh:` like `fx:`)
- Modify: `web/css/files.css:24-25` (the hover and selected rules cover `.fxhs` as they cover `.fxcp`; `margin-left:auto` moves to the first of the two)

**Interfaces:**
- Consumes: the `/files/history` URL from Task 2; `openVisual(id)`.
- Produces: the panel id `fh:<absolute root>\n<path relative to root>`.

- [ ] **Step 1: Implement.**
  - The row button is `<span class="fxcp fxhs" data-act="fxhist" data-id="fh:<root>\n<path>" title="Show this file's git history">${I('clock')}</span>`, and its handler calls `openVisual(id)`.
  - The panel header button (`data-act="vhist"`) shows for `fx:` and `df:` ids. For `df:` it opens `fh:<repo top>\n<path>`. For `fx:` it opens `fh:` plus the same key.
- [ ] **Step 2: Run** `npm test && npm run check:ui && npm run check`. Expected: all pass, with clean output.
- [ ] **Step 3: Click through on a second instance.** Start it with `FLOSS_PORT=<free random port> FLOSS_HOME=$(mktemp -d) npm start`, never on 3100. Using headless playwright, open this repo's Files block and do the following:
  1. Hover a file and click History. The tab is titled `<name> · history`, and the list and diff show.
  2. Click an older commit; the diff changes.
  3. Click "Move to a block". The block shows the same page, and it is still there after a page reload.
  4. Open a Changed-files diff, then History from the header.
  5. Check light and dark mode, and a width of about 400px (the panes stack).
  6. Check that the console has no `pageerror`.
- [ ] **Step 4: Commit**: `git add web/js/util.js web/js/blocks/floating.js web/js/main.js web/js/blocks/files.js web/js/blocks/fileblock.js web/css/files.css && git commit -m "Files rows and the floating panel have a History button: the file's git history opens as a panel tab"`
