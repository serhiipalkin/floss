# Workspace Layout Templates Knowledge Base

Maintained by Compound V Phase 1B advisor. Append at the bottom on each pass.

---

## Updated 2026-11-10 — projects (shared folders and layout template)

- **Prior art (JetBrains):** a layout records tool-window arrangement: "move tool windows, change their view modes, resize them, and save these settings as layouts". Changes are saved only by an explicit action, either into the current layout or as a new one. The Default layout cannot be edited or deleted. Source: [IntelliJ IDEA tool window layouts](https://www.jetbrains.com/help/idea/tool-window-layouts.html), fetched 2026-11-10.
- A layout template is an **arrangement, not content**. Any saved element that names one workspace's entity (an open file, a chat, an agent) must be stripped or remapped before the template is applied to another workspace.
- **Unverified lead:** JetBrains reportedly does not auto-apply a saved layout to new projects, and does not re-add missing tool windows. Source: [support thread](https://intellij-support.jetbrains.com/hc/en-us/community/posts/34180650369298/comments/34186034302738); the fetch returned 403 on 2026-11-10, so only the search snippet was read.
- Copy semantics: copy at creation, and a reset replaces the layout exactly rather than merging. Track "template applied" with an explicit marker; never infer it from missing keys.
- VS Code: profiles are remembered per workspace, and "Use for New Windows" exists ([VS Code profiles](https://code.visualstudio.com/docs/editor/profiles), search snippet 2026-11-10).
