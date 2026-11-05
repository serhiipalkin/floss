# Product decisions so far

In the order they were made. The owner's own words are paraphrased in quotes where they set a direction.

1. **Extension or local app, not a VS Code fork.** The VS Code extension API covers webviews, tree views and custom editors; workbench-level changes would need a fork and constant rebasing. Lookout starts as a local server plus web UI, with an optional VS Code webview later.
2. **Goal: interact with the agent and learn the project's architecture.** Monitoring the whole process matters, as Superpowers' Visual Companion does for brainstorming, "but with more features".
3. **Widgets are composable.** A palette of widgets you drag onto a canvas; each gets an instruction for the agent ("use <diagram type> to show the auth flow"), an update mode and a size.
4. **Diagram type is a dropdown** on the diagram widget: architecture map, sequence, data flow, dependency/impact, data model, state machine.
5. **Phases are visible:** Brainstorm, Plan, Implement, Test, Review, Ship, with per-phase layouts and "follow agent".
6. **Context inspector** modeled on the Claude Code context-window page: only a bar by default, details on click.
7. **Sub-agent monitor** informed by VS Code + Copilot, Antigravity and Cursor (see `prior-art.md`).
8. **Prototype before spec.** "We're far from starting working on spec. I need some prototype first." A clickable UI with a simulated session was chosen over wiring real sessions first.
9. **Questions and options are not drag-and-drop widgets.** "If an agent has questions you'll see it along with option cards." In Brainstorm they form a fixed discussion board; elsewhere they appear in "Needs you".
10. **The questioning session must be visible afterwards**, with all questions, the decisions made along the way, which discussion led to which decision, and an **outcomes block** (for example, update the PRD) whose items later become spec and plan tasks.
11. **Thread and tree modes.** A mind-map idea was refined into a decision tree, to track legs with less potential and legs abandoned because of a blocker. Both modes stay available with a switch.
12. **Long questions get a workspace:** rounds, a running summary, sub-questions, research, diagrams and docs as pinnable evidence, and parking while research runs.
13. **Docs work like macOS Stage Manager.** A strip of tilted doc stacks on the right of the Brainstorm view; a click puts the doc on the main stage. Replaced by the sidebar (17).
14. **Flow mode shows each agent as a box.** The Brainstorm discussion has a third mode next to Thread and Tree: the main agent and each sub-agent as boxes, taken from the "Connected boxes canvas" Figma frame. You can message an agent and connect another agent. Boxes are laid out like the board's other panels, not on a canvas: "show discussion block as all other block, without the canvas and need to pan, zoom in/out". Clicking an agent ID opens its details (name, ref, status, parent, context). Open questions still show above the boxes, so they keep their fixed place.
15. **No widgets in Brainstorm.** The palette, widget canvas and layout controls are hidden in this phase; the board is the whole view.
16. **Chat at the top of Brainstorm; discussion = threads.** A chat block above the board shows full conversations. Each agent (main and sub-agents) is a thread, shown as a compact box in Discussion's Flow mode; clicking a box opens its conversation in the chat. "+" opens a second column for a new agent: pick the model and effort, write the task, and it starts as a sub-agent of the main agent in that column. The chats sit in one "Chats" block with a column layout switch (1 to 4 columns per row).
17. **One sidebar on every phase: stacked sections with a rail.** Docs, Visual, Decisions and Outcomes moved out of the Brainstorm board into a right sidebar ("a mix of B and C"). Rail toggles open sections, several can be open, close them all and only the rail stays. Discussion now takes the board's full width.
18. **Visuals open in their own window.** The agent can explain things with long write-ups, animations and interactive elements, so a visual is listed in the Visual section and pops out into its own window ("pop-out works better at the moment"). Split view and focus mode were shown and set aside for now.
19. **Git context per agent.** Each chat column ends with the agent's branch, commit, worktree and uncommitted count. In Discussion, the icon at the top left of an agent's box opens the same details.
20. **Agent families in Discussion (option A3).** The main agent is a card that holds its sub-agents as mini cards; agents connected to a sub-agent show as chips inside it. Agents that messaged each other by name get ↔ link chips that jump to the other agent. A "Per row" switch sets how many sub-agent cards fit in a row.
21. **Docs, visuals, decisions and outcomes are a page column, not a sidebar.** "I don't like how it looks like as a sidebar." They sit as ordinary panels in a right column of the main content, with toggles on top and a draggable divider to change the column's width.
22. **Two-column Brainstorm layout from the owner's sketch.** Left: the main chat on top with sub-chats below it, then Discussion (each family's parent with its sub-agents stacked under it). Right: one tall panel with Docs, Visual, Decisions and Outcomes as tabs. Clicking an agent in Discussion opens it as a sub-chat.
23. **New agent and new sub-agent are different.** "New agent" starts a separate top-level agent (its own session in the repo, its own family in Discussion, not anyone's sub-agent). "New sub-agent of this agent" sits at the bottom of each chat, so it's always clear which agent starts it (a single button at the top went to the wrong chat); its result goes back to that agent. "Connect agent" / "+" on a box also starts a sub-agent of that box.
24. **No hover highlighting in Discussion.** Removed: the arrangement already shows parent and child.
25. **Nesting shows parentage in Flow.** A sub-agent's own sub-agents hang off it in a nested rail, at any depth; no highlighting needed.
26. **Visuals open in a floating panel (POC).** A visual opens in a panel floating over the layout in the same tab; it can be dragged and resized and keeps its place. Its own window is still one click away. Picked from a mockup over a separate pop-up window; replaces the default in 18.
27. **Visual templates (POC).** A visual the owner likes can be saved as a template, named and kept either for one workflow or for all of them, and managed (renamed, moved, deleted, previewed) in a Templates dialog. To use one, "Use template" in a chat's composer attaches it to the message; Lookout sends the template's HTML ahead of the text, so any agent harness can follow it with no skill, tool or file access. Implemented on the owner's "just implement it"; whether a template fixes only the look or the structure too was not settled (the instruction says keep look, layout and components, replace the content).
28. **Links to files open in Floss, wherever the file is.** A visual's links to files open in the floating panel's preview, including ones outside the project (the companion links to skills and plugins under `~/.claude`); Edit there opens them in the editor. "acceptable if we just open any external links in floss floating view and in neovide if we want to edit it." So the preview and Edit take any local file.
29. **A chat can leave Chats for a block of its own.** "Move particular chat from the chats to a block, so I can arrange it on the layout separately." The block is placed, folded and resized like any other; "Back to Chats" returns it.

## Rejected or deferred

- Free-form mind map: too noisy for a mostly Q&A discussion; the tree keeps the useful part.
- Widget-only questions and options (see 9).
- Writing a spec now (see 8).
- Move left/right arrows on each chat in the POC: never asked for; chats are reordered by dragging.
- Move left/right arrows on layout blocks in the POC: removed; blocks are moved by dragging their grip.
