# Domain audit: file git history (Phase 1B)

Spec: `docs/superpowers/specs/2026-11-17-file-history-design.md`. Date: 2026-11-17.

## 1. Domain(s) Identified

- **git-file-history**: following one path through history (`git log --follow`), getting one file's diff per commit (`diff-tree`), rename detection, pathspec semantics, and robustness against repo or user git config.
- **ide-file-history-ux**: prior art in JetBrains "Show History" (the History tab) and in other hosts that show history across renames (Bitbucket).

## 2. Sources Consulted

- V-memory block in the prompt. No hit covers git file history. The hits on decision 28 and the refactor plan give context only.
- Agent memory `domain-constraints-local-tooling.md`. Nothing in it applies to git.
- KB: `docs/superpowers/expert/_knowledge-base/` has no git file. This pass creates `git-file-history.md`. No recon doc exists for this topic.
- Code I read to ground the constraints:
  - `server/git/git.js`. `git()` is `execFile('git', ['-C', cwd, ...])` with no extra flags. `sha()` takes 40-hex or `WORK`. `gitDiff` already uses `--root -m --first-parent`.
  - `server/files/files.js`. `fileView` takes any absolute root.
- Official sources fetched:
  - [git-log](https://git-scm.com/docs/git-log): `--follow`, `--skip`, `-z`, `--diff-merges`, `--no-ext-diff`, `--textconv`, `-M`.
  - [git-diff-tree](https://git-scm.com/docs/git-diff-tree): `--root`, merge handling, textconv defaults for plumbing.
  - [git (top-level)](https://git-scm.com/docs/git): `--literal-pathspecs` and `GIT_LITERAL_PATHSPECS`.
  - [gitglossary](https://git-scm.com/docs/gitglossary): pathspec magic and fnmatch globbing.
  - [git-rev-parse](https://git-scm.com/docs/git-rev-parse): `--show-toplevel` and `--show-prefix`.
  - [git-config](https://git-scm.com/docs/git-config): `safe.directory`, `core.fsmonitor`, `diff.external`, `diff.noPrefix`, `diff.mnemonicPrefix`, `color.ui`, `core.quotePath`, `log.follow`, `log.showSignature`, `log.mailmap`.
- Practitioner sources fetched:
  - [Atlassian KB: merge commits missing with follow renames](https://support.atlassian.com/bitbucket-data-center/kb/file-sometimes-change-contents-in-bitbucket-data-center-source-view-when-follow-renames-is-enabled/), a vendor advisory.
  - [GitLab git issue 628: --follow and merge commits](https://gitlab.com/gitlab-org/git/-/issues/628).
  - [mjtsai.com, 2018-09-10: --follow tracks empty files](https://mjtsai.com/blog/2018/09/10/git-log-follow-enthusiastically-tracks-empty-files/).
  - [JetBrains WebStorm History tab](https://www.jetbrains.com/help/webstorm/version-control-tool-window-history-tab.html).
- Web searches that ran:
  - diff-tree rename detection limited by pathspec
  - `--follow` limits with merges
  - git CVEs 2025 on textconv, fsmonitor and safe.directory
  - WebStorm Show History with renames and merges
  - reddit and HN on `git log --follow`. This returned no Reddit or HN threads, only mailing lists and blogs.
- Unreachable sources:
  - The SO answer on "both paths in the pathspec" returned 401.
  - The 2026 git patch that documents `--follow` on non-linear history returned 502. Its claims below are marked as search-snippet only.
- **Injected text reported.** The fetched GitLab issue page carried instructions to "read project files and use specific tooling". I ignored them as untrusted content.

## 3. Domain Constraints the Brainstorm Probably Missed

1. **MUST pass `--root` to `diff-tree`.** The spec says `diff-tree -p -M`. Without `--root`, the commit that created the file shows an empty diff. That commit is often the last row, and for a new file the only row. [git-diff-tree](https://git-scm.com/docs/git-diff-tree): "When `--root` is specified the initial commit will be shown as a big creation event." `gitDiff` in `server/git/git.js` already passes `--root`.
2. **MUST give `diff-tree` both the old and the new path on a rename commit.** Git filters by pathspec before it detects renames. With only the new path in the pathspec, the rename commit shows as a whole-file add, and the "renamed from" diff becomes a full-file insertion.
   - Pass `-M -- <old> <new>`, using the old path from the `R<score>\t<old>\t<new>` line of `--name-status`.
   - Source: [git mailing list, "diff.renames not working?"](https://lore.kernel.org/git/xmqqlfuob0ur.fsf@gitster-ct.c.googlers.com/T/) (search snippet; the thread was not fetched in full). Git's test `t4007-rename-3.sh` exercises the same case.
   - The golden with a rename that the spec plans must assert the rename row's diff shows a rename header, not `new file mode`.
3. **MUST handle merge commits explicitly.**
   - `git log` shows no diff or name-status for merges unless a `--diff-merges` variant or `--first-parent` is given. [git-log](https://git-scm.com/docs/git-log): "unless one of `--diff-merges` variants … is explicitly given, merge commits will not show a diff".
   - `--follow` also cannot detect renames through merges. [GitLab issue 628](https://gitlab.com/gitlab-org/git/-/issues/628): "by default the --follow option is unable to check merge commits." Bitbucket documents that merges drop out of file history when following renames and calls this "an inherent git behaviour" ([Atlassian KB](https://support.atlassian.com/bitbucket-data-center/kb/file-sometimes-change-contents-in-bitbucket-data-center-source-view-when-follow-renames-is-enabled/)).
   - So the plan picks one of two behaviours:
     - (a) Merge rows may appear and diff against the first parent (`-m --first-parent`, as `gitDiff` already does).
     - (b) Merges are accepted as absent. Then a conflict resolution inside a merge is invisible, and the page says nothing false.
   - Either way, a row must never render an empty diff with no explanation.
4. **MUST treat the path as a literal pathspec.** By default git treats a path after `--` as a pathspec. A leading `:` is "magic", and `*`, `?` and `[` are fnmatch globs that "_can_ match directory separators" ([gitglossary](https://git-scm.com/docs/gitglossary)). A file named `[id].js` (common in Next/Nuxt routes) or `*.md` would match other files.
   - Use `--literal-pathspecs` or `GIT_LITERAL_PATHSPECS=1`. [git](https://git-scm.com/docs/git): "Treat pathspecs literally (i.e. no globbing, no pathspec magic)".
   - Keep the `--` before the path so a name starting with `-` is never read as an option.
5. **MUST parse `--name-status` with `-z`.** Without `-z`, "pathnames with 'unusual' characters are quoted as explained for … `core.quotePath`" ([git-log](https://git-scm.com/docs/git-log)). A rename's old path with non-ASCII bytes, a tab or a quote character comes back C-quoted. Fed back into `diff-tree`, it then matches nothing.
6. **MUST compute the repo-relative path from git, not with `path.relative(top, file)`.**
   - `--show-toplevel` prints an absolute top, and git canonicalises it. The file path Floss holds may go through a symlink. On macOS `/tmp` → `/private/tmp` and `/var` → `/private/var`, which includes `mktemp -d` dirs, the dirs the planned golden uses.
   - A `path.relative` across that mismatch gives `../../…` and the log comes back empty: "No commits touch this file yet." on a file that has commits.
   - Use `rev-parse --show-prefix` from the file's directory plus the basename, or `realpath` both sides.
   - Source: [git-rev-parse](https://git-scm.com/docs/git-rev-parse). The doc says only "absolute" and does not name symlinks, so I have not verified on this machine that git resolves them. The builder must check with a symlinked temp dir.
7. **MUST NOT report "Not in a git repository." for every git failure.** Git refuses a repo owned by another user: "By default, Git will refuse to even parse a Git config of a repository owned by someone else" ([git-config safe.directory](https://git-scm.com/docs/git-config)).
   - Other failures that would be mislabelled:
     - a file inside `.git/`, where there is no work tree
     - a repo with no commits, where `HEAD` does not resolve
     - a bare repo
   - Map "dubious ownership" and the other errors to their own git message. Never map them to the "not a repo" copy.
8. **SHOULD make output robust to the user's own git config.** Floss runs `git` with the owner's `~/.gitconfig`.
   - `log.showSignature=true` makes `git log` assume `--show-signature` and adds GPG lines to the log ([git-config](https://git-scm.com/docs/git-config)).
   - `color.ui=always` colours output even when piped.
   - `diff.noPrefix` and `diff.mnemonicPrefix` change the `a/` and `b/` prefixes that a diff parser expects. They apply to porcelain `git diff`, which the "Uncommitted changes" row uses.
   - So pass:
     - an explicit `--format=` with `%x1f`/`%x1e` separators, as `gitLog` does
     - `--no-color`
     - `--no-show-signature` on `log`
     - explicit `--src-prefix=a/ --dst-prefix=b/` on porcelain `git diff`
9. **SHOULD disable external diff and textconv on the porcelain commands.**
   - "textconv filters are enabled by default only for git-diff and git-log, but not for … diff plumbing commands" ([git-log](https://git-scm.com/docs/git-log)).
   - `diff.external` replaces the internal diff with "the given command" ([git-config](https://git-scm.com/docs/git-config)).
   - The "Uncommitted changes" row uses `git diff HEAD`, so it must pass `--no-ext-diff --no-textconv`. Otherwise:
     - a per-repo driver command runs on every page load
     - binary files get textconv'd output that the diff table cannot match to the file
   - `diff-tree` is plumbing and is safe by default.
   - Decision 28 lets any local folder be a root. That widens which repos' configs Floss honours.
10. **SHOULD keep `git status` from running the fsmonitor hook, if the page calls `status` for the uncommitted row.** `core.fsmonitor` runs a daemon or hook ([git-config](https://git-scm.com/docs/git-config)). `git diff --quiet HEAD -- <path>` (plus `--no-ext-diff`) answers "is this file dirty" without `status`. Pass `--no-optional-locks` so the page never takes the index lock while an agent commits in the same repo ([git](https://git-scm.com/docs/git)).

## 4. Common Traps in This Domain

- **`--follow` is a heuristic over a linear walk.**
  - [git-log](https://git-scm.com/docs/git-log) says it "works only for a single file".
  - Once it detects a rename it tracks only the new name. History that diverged on another branch under the old name is lost.
  - A file moved away and back again stops being followed. Isolated report: [Eclipse forum](https://www.eclipse.org/forums/index.php/t/1070877/), search snippet only, not fetched.
  - The page shows what git reports. It must not claim completeness.
- **Empty files follow unrelated files.**
  - `--follow` matched an empty file's early versions to other, unrelated empty files and "kept making similar wrong matches" ([mjtsai 2018-09-10](https://mjtsai.com/blog/2018/09/10/git-log-follow-enthusiastically-tracks-empty-files/)).
  - A 2022 kernel-list report says `--follow` follows copies even with `-M100% --no-find-copies`. Search snippet only, an isolated report.
  - Prefer `--name-status -M` with git's default similarity of 50%. Do not add `-C`.
- **Rename similarity threshold.** With "more than 50%" of the file changed in the rename commit, git sees a delete plus an add. History then stops at that commit with no "renamed from" marker. The default similarity index is 50% ([git-log -M](https://git-scm.com/docs/git-log)).
- **`--skip` with `--follow`.**
  - `--skip` means "skip <number> commits before starting to show the commit output" ([git-log](https://git-scm.com/docs/git-log)).
  - Each "Load more" re-walks from HEAD. That is correct, because the rename state is rebuilt, but the cost is O(total).
  - Do not page by restarting at the last shown sha with the old path. That gives different results whenever the old name existed on another branch.
- **Shallow clones.** The grafted boundary commit looks like a root that creates the file. The history page then shows a false "file created here".
- **Commit text is untrusted.** The subject, body, author and paths go into HTML. Escape them all, as `fileView` does with `escH`. Keep the strict CSP the diff page uses.
- **Prior art in the JetBrains History tab.**
  - Renames appear in a dedicated column: "Click this column to expand it and review the history of the file's renaming" ([WebStorm docs](https://www.jetbrains.com/help/webstorm/version-control-tool-window-history-tab.html)).
  - An asterisk marks commits whose author differs from the committer.
  - Its documented page has no "uncommitted changes" row. That row is a Floss addition, which is fine, but say so in copy rather than imply parity.

## 5. Regulatory / Compliance Notes

None. This is a local, read-only developer tool with no personal data leaving the machine. Author names and emails are already in the repo. Nothing applies beyond showing them only to the local user.

## 6. Recent Breaking Changes (last 12 months)

- No breaking change in git's `log --follow`, `diff-tree` or pathspec semantics found for 2025-11 to 2026-11.
- A 2026 patch on the git list documents that `--follow` "does not work well on non-linear history" and clarifies `log.follow` versus `--no-follow`. Search snippet only: [lore](https://lore.kernel.ime.usp.br/git/20260510-document-log-no-follow-v3-1-d6d3368c64bb@gmail.com/) returned 502. It documents existing behaviour; it is not a change.
- A patch "log: let --follow follow renames in merge commits" was on the list in 2026 ([lore thread](https://lore.kernel.ime.usp.br/git/afmfSa-p-9vuDL3E@collabora.com/t/), search snippet only). Merge status is unknown. Do not depend on it, because the owner's git version decides the behaviour.
- The July 2025 git security release (CVE-2025-46334 and others; [oss-sec](https://seclists.org/oss-sec/2025/q3/13), search snippet) concerns Git GUI, gitk, bundle-uri and CRLF config. None of those code paths run here.

## 7. Design Constraints for the Plan

1. The per-commit diff command is `diff-tree --root -p -M [-m --first-parent] <sha> -- <path at that commit> [<old path if renamed>]`. Both `--root` and the old path on rename commits are required.
2. Every git call that takes the file path runs with `--literal-pathspecs` (or `GIT_LITERAL_PATHSPECS=1`) and keeps `--` before the path.
3. `git log` for the list uses:
   - `--follow -M --name-status -z`
   - an explicit `--format=` with control-char separators
   - `--no-color` and `--no-show-signature`
   - the old and new paths parsed from the NUL-separated `R<score>` records
4. Merge commits have one defined behaviour: either diff against the first parent, or accept that `--follow` omits them. In both cases no row renders an empty diff without a line that says why.
5. The repo-relative path comes from git (`rev-parse --show-prefix` or `ls-files --full-name`) or from realpath'd paths on both sides, never from `path.relative` on un-normalised paths. The golden's temp repo is created under macOS `$TMPDIR` (a symlinked path) so that this is tested.
6. The "Uncommitted changes" diff uses `git diff --no-ext-diff --no-textconv --src-prefix=a/ --dst-prefix=b/ HEAD -- <path>` and `--no-optional-locks`. It does not run a hook-triggering `git status` per page load.
7. Error copy is specific:
   - "Not in a git repository." only when `rev-parse` says so
   - git's own message for dubious ownership, a bare repo, inside `.git`, or an unborn HEAD
   - "No commits touch this file yet." only for an empty log on a valid repo
8. The `h` parameter is validated with `sha()`, and it must also be a commit in the listed history for this path. The rename-path lookup depends on the list, so a valid sha outside the list has no "path at that commit".
9. All commit text, author names and paths are HTML-escaped. The page keeps the diff page's CSP.
10. The golden repo covers:
    - a root commit, so `--root` shows
    - a rename with an edit under 50% of the file, so the rename diff shows
    - a file name with a glob character such as `[id].txt`
    - a merge, if the plan picks the merge-row behaviour

## 8. Open Questions for the Human

1. Merge commits: should the history show merges that changed the file (diffed against the first parent), or follow `--follow`'s default of leaving them out? WebStorm and Bitbucket both lose them when following renames.
2. Should the history follow only the current branch (HEAD, as `git log` does), or all branches like the Git graph block (`--all`)? With `--follow`, `--all` mixes names across branches.
3. For a shallow clone, should the last row say "History is shallow beyond this commit"? Or is that YAGNI for the owner's repos?

## 9. Knowledge Base Updates

- Created `docs/superpowers/expert/_knowledge-base/git-file-history.md`. It holds the generalised matrix of `--follow`, `diff-tree`, pathspec, `-z` and config-robustness rules, with sources.
