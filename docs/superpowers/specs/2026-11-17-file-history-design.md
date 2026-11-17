# File git history (short design)

## Intent

Serhii wants to see a selected file's git history the way WebStorm's "Show History" shows it: the commits that touched the file, and that file's diff in each one. It opens in the floating panel and can be moved to a block of its own.

## Goals / non-goals

- Goal: the commits that touched one file, following renames, each with its diff of that file.
- Goal: opens in the floating panel; the panel's existing "Add as block" button moves it into the layout.
- Non-goals: folder history, blame/annotate, compare with the current version, revert or cherry-pick.

## Approaches

- **Server-rendered page in an iframe (picked).** `/files/history` returns a full HTML page, like `/files/diff`. The panel and file blocks only host iframes (`fileOf` → `url`), so tabs, "Open in its own window" and "Add as block" work with no new code.
- Client-rendered DOM inside the panel: rejected, because the panel and file blocks are iframe hosts, so moving it to a block would need a second rendering path.
- Reusing the Git graph block filtered to one file: rejected, because Serhii wants it in the panel, and the graph block knows repos by Repos-row id, not by file path.

## Design

- **Entry points**
  - A History button (clock icon) on Files rows, shown on hover next to the copy button.
  - A History button in the floating panel's header whenever it shows a file (`fx:` preview or `df:` diff).
  - Both open the panel tab `fh:<root>\n<path>`, titled `<name> · history`.
- **Page layout, WebStorm-style**
  - Left pane: the commit list, newest first, with the short hash, subject, author and date. When the file has uncommitted changes, an "Uncommitted changes" row sits on top. A commit where the file was renamed is marked "renamed from <old path>".
  - Right pane: the selected commit's full message, hash, author and date, then the file's diff in that commit. The diff uses `diffTables`, with the same split/unified toggle as `/files/diff`.
  - The newest row is selected on load. Picking a row is a link (`?…&h=<sha>`), so the page needs no script beyond what `/files/diff` already has.
  - Below about 600px the panes stack.
  - Colors come from the theme tokens the diff page already uses.
- **Server**
  - The repo top is found with `git -C <dir of file> rev-parse --show-toplevel`, so it works for any local file, as the preview does (decision 28).
  - The list comes from `git log --follow --name-status -n500 -- <path>`, with "Load more" adding 500.
  - Each diff is `diff-tree -p -M` of that commit, limited to the file's path at that commit.
  - Only read-only git commands run; the `h` parameter is validated with `sha()`.
  - A file outside any repo shows "Not in a git repository."; a file with no commits shows "No commits touch this file yet."

## Left to the builder

- The icon, exact copy and pane widths, matching the existing diff page.
- Where the route and renderer live (`server/files/routes.js`, `server/render/pages.js` or a new `server/render/history.js`).
- Tests: a golden for the history page against a temp repo with a rename.
