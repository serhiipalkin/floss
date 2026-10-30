# Cutover: Lookout to Floss

Once, after the rename lands on `main`. Everything is backed up first (`~/.floss-migration-backup-<time>/`).

1. Close every Claude Code session whose folder is the repo (including agents started from Lookout), and stop the Lookout server on 3100.
2. Remove the refactor's worktrees: `git worktree remove ../lookout-refactor` and `git worktree remove ../lookout-rename`.
3. Preview, then run, from a plain terminal:
   ```sh
   node ~/projects/lookout/tools/migrate-to-floss.mjs --dry-run
   node ~/projects/lookout/tools/migrate-to-floss.mjs
   ```
4. `cd ~/projects/floss && gh repo rename floss` (GitHub redirects the old URL; `gh` updates `origin`).
5. `npm run restart`, open http://localhost:3100 (same address, so the page's saved layout moves over), and reload any open tab once.

What it moves: `~/.lookout/` to `~/.floss/` (this repo's folder renamed to the new path's slug), Claude Code's transcripts and memory for the repo (`~/.claude/projects/-Users-serhiip-projects-lookout*` that belong to it), and the repo folder. It rewrites the old path and `mcp__lookout__` in the store's files and logs, those transcripts and `~/.claude/history.jsonl`, and copies the repo's `~/.claude.json` entry. Settings files that still mention the old tool names are reported, not edited.
