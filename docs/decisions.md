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
13. **Docs work like macOS Stage Manager.** On the right of the Brainstorm view there's a strip of tilted doc stacks, one stack per source (a question's evidence, a sub-agent's report, the project docs). Clicking a stack puts its newest doc on the main stage and moves the Discussion into the strip until you click it back. Taken from the Docs shelf in the "Connected boxes canvas" Figma frame.
14. **Flow mode mirrors the "Connected boxes canvas" Figma frame.** The Brainstorm discussion has a third mode next to Thread and Tree: the main agent and each sub-agent as boxes on a dotted canvas, joined by "Task prompt" connectors. You can pan, zoom, drag boxes by their grip, message an agent, and connect another agent. Open questions still show above the canvas, so they keep their fixed place.
15. **No widgets in Brainstorm.** The palette, widget canvas and layout controls are hidden in this phase; the board is the whole view.

## Rejected or deferred

- Free-form mind map: too noisy for a mostly Q&A discussion; the tree keeps the useful part.
- Widget-only questions and options (see 9).
- Writing a spec now (see 8).
