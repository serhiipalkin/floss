# Roadmap and open questions

## Likely next prototype steps

- **Review the brainstorm board with the owner** and iterate: it changed most recently (thread/tree, workspaces, evidence).
- **Bring the same depth to later phases.** Plan approval as a reviewable diff of the plan; Review grouping diffs by outcome and decision instead of by file.
- **Approval gates in the phase stepper:** show where the agent waited for you and for how long.
- **Persist layouts** per project (for example `.lookout/layouts.json` in the repo), so a team shares them.
- **`@` references in widget instructions** (`@auth/session.ts`, `@plan step 3`) to anchor widgets to code.
- **Agent-drawn diagrams:** render Mermaid from the agent instead of the hand-drawn SVGs, and mark which diagrams come from code analysis and which are the agent's interpretation.
- **Learning features:** guided tours across the architecture map, "explain this module" pinned to nodes.

## Path to real sessions

1. Local server (Node) that receives Claude Code HTTP hooks and streams them to the page over SSE or WebSocket.
2. Replace the replay engine with that stream. Keep the replay as a demo mode and as test fixtures; recording real sessions into the replay format would make both easy.
3. MCP server with the tools listed in `data-sources.md`, starting with `ask_user`, `set_agenda`, `record_decision` and `record_outcome`.
4. A Superpowers-compatible flow: brainstorming skill → Lookout discussion board.
5. Optional VS Code extension: the page in a webview, jump-to-file, editor decorations for files the agent touched.

## Open questions

- How does the agent decide a question is "heavy" and needs a workspace? Agent judgment, or triggered by research, sub-questions or round count?
- Who can resolve a blocker: only the user, or can the agent detect it (for example, Redis appears in the repo)?
- Should ruled-out branches carry a confidence score ("low potential") or only a reason?
- Multi-feature view: several features or sessions at once, each with its own phases.
- Team use: shared decisions and outcomes across people, comments on evidence.
