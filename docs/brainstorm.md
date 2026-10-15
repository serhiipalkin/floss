# Brainstorm model

> **Current state:** the board is cleared (see decision 14 in `decisions.md`). Nothing below is rendered right now; questions are answered in "Needs you". The renderers remain in `index.html`, and this document describes them for the rebuild.

The Brainstorm phase is a fixed board, not a widget layout. It shows no widgets: the palette, canvas and layout controls are hidden in this phase. It has three panels: **Discussion**, **Decisions** and **Outcomes**. Its job is to make it obvious, later, what was discussed, what was decided, why, and what that turned into.

## Entities and IDs

| ID | Entity | Created when |
| --- | --- | --- |
| `Q1`… | Question (with an optional sub-question `Q2.1`) | The agent asks |
| `E1`… | Evidence: research result, diagram, doc, your note | Attached to a question while it's discussed |
| `D1`… | Decision | You answer a question (or the agent records a decision from research or review) |
| `O1`… | Outcome | A decision produces something to carry forward |

Traceability chain: **evidence → question → decision → outcome → plan step**.

- A decision links to its question and to the evidence you **pinned** as its basis.
- An outcome links to the decisions it came from, and later to where it landed.
- A plan step links to the outcomes it implements.
- Clicking any Q, D, O or E tag highlights the whole chain wherever it's visible and scrolls to it.

## Outcomes

Each outcome has a destination:

- **PRD**: a product requirement change ("Login methods: Google and GitHub")
- **Spec**: a spec section ("Account linking: confirm with password")
- **Plan task**: becomes a plan step ("Migration for the login_attempts table")
- **Backlog**: kept for later ("Revisit Redis with TTL when Redis is available in production")

Lifecycle: proposed → (you can drop it) → accepted at the end of the brainstorm → applied in Plan, with a location such as `PRD.md › Login`, `spec.md › Account linking`, `Plan step 4`, `Backlog`.

The brainstorm ends with a **summary card** (question, decision and outcome counts) and a gate: "Accept outcomes and start planning". The summary waits until every question is decided.

## Two views of the same discussion

Switch with **Thread / Tree** in the Discussion panel header. Both read the same data, and you can answer from either.

### Thread

An agenda of chips at the top (numbered, checked when answered, purple spinner when parked). Then one card per question: why the agent asks, evidence from sub-agents, the question, option cards or quick replies, your answer, the agent's follow-up, and a "Led to" line with the decision and outcome tags. Unasked agenda items show as dashed "Up next" placeholders.

### Tree

Feature at the root, questions next, options as branches, each with a short reason. Branch states:

| State | Meaning | Look |
| --- | --- | --- |
| Chosen | The path taken | green, thick edge |
| Ruled out | Considered and rejected, with the reason | faded, dashed |
| Blocked | Good idea that can't happen now, with the blocker, its evidence and a "revisit when" condition | red |
| Parked | Sent to the backlog | amber, dashed |
| Reopened | A blocker was resolved; the agent should bring it back up | blue |
| Sub-question / research | Parts of a long discussion | amber / purple |

Blocked branches automatically create a backlog outcome ("Revisit X when Y"). "Show ruled-out branches" hides faded ones. Clicking a question node shows its card; clicking a branch explains its state. Why a tree: it keeps rejected and blocked legs visible so nobody re-litigates them without new information, and blocked legs can come back when circumstances change.

## Funnel

Two views, switched with **Flow / Funnel** in the panel header. **Funnel** (the default) is a narrow vertical panel on the left, like an analytics goal funnel: Considered, Viable, Chosen and Outcomes top to bottom, each with a bar of what went on and what dropped out. Clicking a stage opens its own panel to the right of the funnel (options per question, ruled-out, blocked and open options, decisions, outcomes by destination). Several can be open; × closes one, Clear closes all. Click a row in a panel to highlight its chain on the board. **Flow** is the horizontal view described below; there, stage and destination panels open under the graph.

A panel across the top of the board, styled like an analytics behavior flow. Questions feed in on the left; options narrow through Considered, Viable and Chosen into Outcomes, then split into PRD, Spec, Plan task and Backlog. Band width is the number of options or outcomes. Ruled-out options drop into a grey "Ruled out" node, open ones into "Still open", and blocked ones loop in red to the Backlog.

Click a question or a stage to highlight the bands that run through it, list its options or outcomes under the funnel, and highlight the linked questions, decisions and outcomes in the panels below. Clicking a Q, D or O tag elsewhere highlights that question's bands. Clicking PRD, Spec, Plan task or Backlog also opens a details card under the funnel: each item, where it landed, its status and the decision and question it came from. Several cards can be open side by side; × closes one, "Clear selection" closes all. The funnel is hidden while a workspace is open.

## Long questions: the workspace

Some questions need several rounds, research, diagrams or docs. These are "heavy" questions and open into a **workspace** (the Discussion panel goes full width; Decisions and Outcomes move below).

- **Header:** status (in discussion, parked: waiting on research, waiting for you, answered), round count, time spent.
- **Where we are:** a summary the agent rewrites after every round.
- **Rounds:** short entries labeled by source (agent, you, research). Sub-questions nest where they came up.
- **Evidence board:** research with live progress (it's a sub-agent), diagrams, comparison docs, your notes. Each has a Pin button.
- **Decide area:** pick at any time, even while research runs. Pinned evidence becomes the decision's basis; after deciding, evidence shows "Basis of D2" or "Not used".
- **Parking:** while research runs, the question is parked and the brainstorm moves on. When research returns, the question comes back with new evidence and the agent waits for your pick.

In the overview, heavy questions show their weight ("7 rounds, 1 research, 2 docs, 1 sub-question"). In the tree, the node carries the same label plus "parked, waiting on research", and the sub-question and research appear as branches.

## The scripted brainstorm in the prototype

1. **Q1 Providers for v1:** Google and GitHub / Google only / plus Microsoft (blocked: needs tenant admin consent).
2. **Q2 Where login state lives** (heavy): server-side store / encrypted cookie (low potential) / Redis (blocked: no Redis in production). Sub-question Q2.1 on peak login rate, research sub-agent on load, diagram of the write path, comparison table, parked during Q3 and Q4.
3. **Q3 Linking to existing accounts:** auto-link / confirm with password / keep separate.
4. **Q4 Password login:** free text with quick replies.

Different answers produce different decisions, outcomes, plan steps and later implementation work.
