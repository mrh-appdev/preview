# PocketCards — Workspace & Flows (v7.0.0)

**PocketCards** (formerly PocketScope) is a local-first, offline-ready **Progressive Web App (PWA)** local-first, with an MIT-licensed Tiptap notes editor (no commercial libraries or SaaS required). It unifies **Actions & Notes (Workspace)**, **Process Walkthrough Diagrams (Flows)**, **IndexedDB storage**, and **AES-256-GCM encrypted backups** into a single Paper / Ink / Brand workspace (AA-first design system).

---

## Key Features

### Home Dashboard
- **Project Health** row shows started projects first, then most recently modified. Tap a card to open the project, or use **Manage** to open Project Manager.
- Calendar and status chips for quick filtering of due items and recent activity.

### 1. Workspace (Unified Actions, Notes & Projects)
- **3-Pane Workspace**: Collapsible left navigation sidebar (Views, **My Projects** split button + recent projects, collapsible Shortcuts, Tag Cloud), middle Action/Note card list (grouping by Due Date, Status, Project, or None), and resizable detail/note editor pane.
- **Unassigned Notes**: Notes default to no project unless created under a selected project. **All Actions** includes them; **My Projects** shows only project-assigned items. Unassigned notes show **N/A** in the project dropdown.
- **Parent Note Links**: Sub-tasks and linked notes show a **Parent Note ↗** link (in the list and detail header) that jumps to the parent note, similar to linked Flow Steps.
- **Project Management**: Manage projects from the **Manage** button on the Home dashboard or the **All Actions | +** menu. Status filters (`All`, `Active`, `Not Started`, `Completed`), milestone timeline, and cascade delete to Recycle Bin.
- **Unified `/` Slash Commands**: Type `/` in any note to open the inline command menu:
  - `/task <title>` — Creates a real sub-task under the current item and inserts an inline checkbox.
  - `/tag <name>` — Attaches or creates a shared `#tag`.
  - `/step <name>` — Links a Flows process step (`◈`) with one-click jump.
  - `/note <title>` — Links any note/action across all projects (`📝`) with one-click navigation.
  - `/table` — Inserts a rich interactive table.
  - `/callout` — Inserts a highlighted callout block.
- **Rich Note Editor & Tables**:
  - Standard DOM formatting toolbar (no `document.execCommand`), **Undo / Redo** (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y` / `Ctrl/Cmd+Shift+Z`, up to 50 snapshots), headings (`T`, `H1`–`H3`), font colors & highlights with in-app color picker, cover images, file attachments, and **Version History** (named snapshots with restore/delete).
  - **Rich Tables**: Column & text row filtering, **Sticky Header**, **Sticky First Column**, `+ Row` / `- Row`, `+ Col` / `- Col`, **Row Color** / **Col Color**, and **CSV export**.
- **Reading Comments**: Select text in a note to attach anchored reading comments and threaded replies in the collapsible right comments column.
- **Recurring Tasks & Reminders**: Daily, Weekly, and Monthly recurrence automatically schedules the next occurrence upon completion; Reminders panel supports in-app due/overdue tracking and optional browser notifications.
- **Global Full-Text Search (`⌘K` / `Ctrl+K`)**: Searches across titles, note bodies (`fields.notes` & `richHtml`), owners, tags, project codes, and flow steps with contextual body snippets.

### 2. Flows (Whiteboard Process Designer)
- Interactive SVG canvas with pan/zoom, minimap, layers dock, named snapshots, undo/redo, multi-select, and swimlanes/nodes/connectors.
- Bidirectional linking between Flow steps, follow-up actions, and walkthrough notes.
- Export diagrams to **SVG**, **PNG**, or **Print / PDF**.

### 3. Security, Backups & Settings
- **Apple-Style Settings Map**: Grouped navigation for Profile (emoji avatar + background color), Default Milestone Stages, Shared Tags, Security & PIN, Backup & Restore, and Recycle Bin & Reset.
- **6-Digit PIN Lock**: Derived via `PBKDF2` (`SHA-256`, 100,000 iterations). Changing or removing a PIN requires verifying the existing PIN.
- **Encrypted Backups**: Full workspace or single-project JSON backups with optional **AES-256-GCM** encryption (`PBKDF2-SHA256`, 150,000 iterations).
- **Material 3 Day & Night Mode**: Toggleable from the topbar (`#btn-theme`) and user profile menu.
- **Onboarding & Demo Mode**: Guided first-run setup or instant Demo Mode with sample projects, flows, notes, and tables.

---

## Project Structure

```text
pocketcards-pwa/
├── index.html              # Complete HTML5 / CSS3 / ES2022+ PWA application
├── manifest.webmanifest    # PWA Web App Manifest
├── sw.js                   # Service Worker (offline-first app shell cache)
├── README.md               # Project documentation
├── CHANGELOG.md            # Full version history
├── FEATURE_IDEAS_LOG.md    # Ideas & feature discussion log
├── flow-example.md         # Sample Markdown flow for import
├── tests/                  # Playwright regression suites (dev only)
├── scripts/preflight.sh    # Release/pattern checks
├── docs/                   # Review standards, process, defect report
└── icons/
    ├── icon.svg            # App icon (SVG source) — soft pocket with cards & process-flow motif
    ├── icon-192.png        # 192×192 PWA icon
    ├── icon-512.png        # 512×512 PWA icon
    └── …                   # Additional platform sizes
```

---

## Running Locally

Because Service Workers and Web Crypto APIs require a secure context (`localhost` or `https://`), serve the folder over HTTP on `localhost`:

```bash
cd pocketcards-pwa
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open `http://127.0.0.1:4173` in a modern browser. To install as a desktop/mobile PWA, use your browser's **Install App** prompt or menu.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + K` | Open Global Quick Jump (Full-Text Search) |
| `/` (in Note Editor) | Open Unified Slash Command Menu (`/task`, `/tag`, `/step`, `/note`, `/table`, `/callout`) |
| `Ctrl/Cmd + Z` | Undo in Note Editor / Flows |
| `Ctrl/Cmd + Y` or `Ctrl/Cmd + Shift + Z` | Redo in Note Editor / Flows |
| `?` | Show Keyboard Shortcuts modal |

---

## Testing

The app has **no build step**, but it does have regression tests. They run against a real Chromium with real IndexedDB, because the defects this project has actually shipped were event-wiring bugs — invisible to mocked or function-level tests.

```bash
npm install          # devDependency: @playwright/test (never bundled)
npx playwright install chromium
npm test             # 22 tests: database block, restore atomicity, encrypted backup round-trip
npm run test:db      # database block only
npm run preflight    # version lock-step, banned patterns, CDN/debug checks
```

| Suite | Guards |
|---|---|
| `tests/db-block.spec.js` | The `/database` block: cell editing, rows, columns, views, sort, filter, export, reload persistence, undo |
| `tests/restore.spec.js` | Restore fails closed — malformed, truncated, empty and mid-write-failing backups never destroy the workspace |
| `tests/backup-roundtrip.spec.js` | Encrypted export → wipe → import returns the workspace intact |

## Code Review & Engineering Process

- **[Code Review Standards](docs/CODE_REVIEW_STANDARDS.md)** — severity taxonomy (🔴/🟡/💭), the seven-pass checklist, and twelve project-specific rules (event isolation in rich-text regions, escaping, single write path, release lock-step, crypto threat models).
- **[Code Review Process](docs/CODE_REVIEW_PROCESS.md)** — roles, PR sizing caps, lifecycle, reviewer SLAs, severity→merge policy, hotfix path, metrics, and the 22-row regression smoke matrix.
- **[Defect Report — Notes Database](docs/DEFECT_REPORT_NOTES_DATABASE.md)** — root-cause analysis of the v6.1.34 fix, with the verification matrix.
- **[PR Template](.github/pull_request_template.md)** — enforces the data-impact statement and self-review gate.

## Standards & Compliance
- **100% Standard Web Platform**: Valid HTML5, CSS3, and ES2022+ JavaScript.
- **Zero Commercial Libraries / MIT-Only Open-Source Dependencies**: Only MIT-licensed open-source dependencies are used (such as **Tiptap** and **ProseMirror** in `vendor/tiptap-note-editor.js`); no external CDNs, commercial libraries, or `document.execCommand`.
- **Offline-First**: All data persists locally in IndexedDB (`audithub_v3`) and assets are cached via `sw.js`.

---

## License

Licensed under the **MIT License** — Copyright © 2026 **Mr H**.  
> This is a personal utility built for my own workflow. It is provided as-is with no support or warranty. See [LICENSE](./LICENSE) for full terms.

