# Recon — Brainstorm board visualization (2026-10-13)
*This recon is evidence to widen the brainstorm's questions, not a conclusion to converge on. VERIFIED FACTS / CONSTRAINTS are provisionally binding (1B/1C revalidate); UNVERIFIED LEADS are questions until validated; SUGGESTED DIRECTIONS are read last (directions-late) and are some of several possibilities — generate alternatives that ignore them.*

## QUESTIONS TO ASK

- Don't redesign before naming the reader's task: "what did we decide and why" (overview) and "where did this plan step come from" (navigation) favor different views [F3].
- Don't assume one view must serve everything; offering more than one view and letting the user choose was found beneficial [F3]. Ask which job the default view does.
- Don't drop the existing traceability chain (evidence, question, decision, outcome, plan step) to simplify the picture; the owner made it a ground rule [F5].
- Don't re-propose a free-form mind map; the owner rejected it [F6].
- Don't push questions or options into draggable widgets [F6].
- Ask what "too hard to grasp" means: too many panels, cryptic IDs, the tree's shape, or the volume of text.

## VERIFIED FACTS / CONSTRAINTS

- IBIS models a discussion as issues (questions), positions (options) and arguments that support or object to positions; its diagrams are called issue mapping, with gIBIS and Compendium as tools [F1].
- QOC (questions, options, criteria) is a sibling notation; favorable options use solid lines and negative ones dashed lines [F1].
- In a 24-person study, graphs were preferred for navigating linked artifacts and matrices for overview [F3].
- Traceability matrices scale poorly for large artifact sets and make inter-relationships hard to explore [F3].
- Simon Brown notes teams rarely read ADR folders, and finding a chain of related decisions is hard [F2].
- The current board splits the chain across three panels linked only by ID tags; the IDs diverge across entities (Q3 produced D2, which produced O3 and O4) [F4].
- The current tree truncates labels ("Where login stat…", "Google, GitHub, Mi…") and shows no decisions or outcomes [F4].
- The Decisions list runs newest-first while the discussion runs oldest-first [F4].

## UNVERIFIED LEADS

- Sankey diagrams beat node-link diagrams on big-picture flow questions in one off-domain experiment [F3]; fit for question-to-outcome flow is unverified.
- The visual metaphor itself shapes what users take from a diagram [F7]; whether the tree metaphor misleads here is a question, not a finding.

## SUGGESTED DIRECTIONS

*Non-exhaustive — these are 3 of many possible framings; the brainstorm generates alternatives that ignore them.*

- **Row per question:** lay each question's chain out left to right in one row, so the trace is spatial instead of ID-based.
- **Flow diagram:** extend the tree rightward into decisions and outcomes grouped by destination.
- **Document first:** show the result as a readable brief, with the discussion behind a disclosure.

## SOURCES

- [F1] https://en.wikipedia.org/wiki/Issue-based_information_system and https://en.wikipedia.org/wiki/Design_rationale — accessed 2026-10-13 — IBIS node types, issue mapping, QOC line convention
- [F2] https://dev.to/simonbrown/visualising-adrs-3klm — accessed 2026-10-13 — ADR folders rarely read; decision chains hard to find
- [F3] https://www.springerprofessional.de/which-traceability-visualization-is-suitable-in-this-context-a-c/3844480 and https://opus.cloud1.lib.uts.edu.au/bitstream/10453/137280/4/Interactive_Traceability_Links_Visualization__using_Hierarchical_Trace_Map%2bAuthor%2bInfo%20%281%29.pdf — accessed 2026-10-13 — graphs for navigation, matrices for overview, matrices scale poorly, offer several views
- [F4] verified manually on 2026-10-13 against prototype/index.html served locally (Brainstorm board, thread, tree and Q2 workspace screenshots)
- [F5] verified manually on 2026-10-13 against CLAUDE.md "Traceability" rule
- [F6] verified manually on 2026-10-13 against docs/decisions.md items 9 and "Rejected or deferred"
- [F7] https://www.tableau.com/fr-ca/research/publications/shaping-information-visual-metaphors — accessed 2026-10-13 — visual metaphor affects how users derive information
