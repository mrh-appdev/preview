# FamCare IdeaLog

Capture ideas, research notes, and decisions.  
Format: dated entries, newest first. Keep factual; link sources when useful.

---

## 2026-12-13 — Quick Log avatars + member-scoped meds/care (v6.7.11)

### Quick Log (快速紀錄)
- **Always** shows family member chips with **avatars** (all tabs).
- **用藥**: lists only pending doses for the **selected** member; each row shows avatar clip; tab count is member-scoped.
- **照護**: age-based quick actions (infant / toddler / older) — milk, water, meal, nappy/toilet, sleep — via `onQuickSaveCare`; still offers full Care Hub.
- Exposed `window.getMemberAge` for M3 module age detection.

---

## 2026-12-13 — Audit fixes (v6.7.10)

### Fixed
1. **Local Network Sync join/push from Settings** could omit vaccines/moods/careGoals — `famcareBuildSyncSnapshot` lived inside `App` and was invisible to `ConfigView`. Now exposed as `window.famcareBuildSyncSnapshot`.
2. **Today meals/feeds card** counted water logs as meals; now uses non-water feeds only.
3. **History filter** dead-code dependency (`""`) removed.
4. **lastDataModified** now also tracks vaccines & moods changes.

---

## 2026-12-13 — Dashboard medicine reminder member clip (v6.7.9)

### Dashboard
- **Next up** dose card shows a member clip (avatar + name, optional case title).
- **Today’s Schedule** medicine rows include the same member clip so multi-member families can see who each dose is for.
- Member **Dashboard** due-dose list also shows the member clip for consistency when switching people.

---

## 2026-12-13 — Insights flags merge + Today widget align (v6.7.8)

### Insights
- Removed separate **Flags this month** calendar.
- Fever (🌡️) and abnormal nappy (🧷) markers + monthly counts now live on the **Trend** heatmap calendar (month / Cal mode).
- Flag-only days still tint lavender when the active metric has no value.

### Today
- Replaced dense `summary-tile` row with **Insights-style progress cards** (icon circle, bold value, optional amber % + bar from care goals).
- Cards: sleep, milk/water, feeds/meals, nappy, bath (if logged), temp (if present). Tap opens the matching log action.

---

## 2026-12-12 — Local Network Sync scope expanded (v6.7.7)

### Fixed
Sync payload / merge / overwrite now include:
- **vaccines** (ID merge)
- **moods** (ID merge)
- **careGoals** (per-member goal object merge; remote metric keys win on conflict)

Also:
- `famcareBuildSyncSnapshot()` centralizes join/push/re-push payloads from `__famcareSyncLocal`
- Live snapshot tracks vaccines/moods; care goals loaded from IDB into `__famcareCareGoals`
- Incoming sync writes care goals to IDB and emits `famcare-care-goals` so Childcare Insights updates live
- Diff dialog shows vaccine/mood counts

---

## 2026-12-12 — Audit & bugfix (v6.7.6)

### Fixed
1. **JSON import dropped vaccines & moods** — export already included them; `applyImportedBackup` did not restore to state/IDB. Now restores both.
2. **Care goals not in backup** — export includes `careGoals` from IDB; import restores `fam_health_care_goals`.
3. **Insight progress used navigated day, not calendar today** — widget implied “today” but used `dayEvents` bound to `dayStr`. Now aggregates from real `getLocalDateString()`.
4. Cleaned no-op branch on age-based metric preference effect.

### Noted
- Auto-download backup remains a soft nudge only (no automatic file write).
- Local Network Sync scope gap addressed in v6.7.7.

---

## 2026-12-12 — Implemented: Childcare insight progress + heatmap (v6.7.5)

### Decision
Adopt reference-style **progress card + calendar heatmap** inside **Childcare → Insights** (not OS widgets).

### Shipped
- **Today progress card** for the active insight metric (sleep / milk / water / feeds / nappy):
  - Current value, optional daily goal, % when goal set, amber progress bar, last log time.
  - `+` quick-add (water → 250 ml template; others open create form).
  - 🎯 optional goal editor (ml / minutes / counts). Goals stored in IndexedDB `fam_health_care_goals` per member. Explicitly non-medical.
- **Month heatmap calendar** (default trend view): cell fill intensity by that day’s metric; tap day → Today view.
- **Bars** retained as alternate month mode and for year scope.
- Metric chips unchanged; older members default insight metric toward water.
- Version bump **6.7.5** (app, SW cache, manifest, asset query strings).

### Out of scope (still)
- Home-screen / OS widgets
- Fixed clinical targets (e.g. mandatory 8 cups)
- Dashboard dual light/dark marketing cards

---

## 2026-12-12 — Cloud backup / auto-import feasibility (Google Drive, OneDrive, iCloud, etc.)

### Context
FamCare is an offline-first personal PWA. Primary store is IndexedDB. Existing paths:
- Manual JSON export/import (recommended long-term backup)
- Local Network Sync via Trystero (P2P, encrypted, no FamCare server)
- Optional PIN + at-rest AES-GCM for sensitive keys

Question: can we sync the database and **auto-import** via consumer cloud drives (Google Drive, OneDrive, iCloud, …) without a FamCare backend?

### Feasibility summary

| Approach | Feasible? | Auto? | Cross-platform | Fit for FamCare |
|----------|-----------|-------|----------------|-----------------|
| **A. Manual / semi-auto file to cloud folder** (File System Access API + user picks a Drive/OneDrive-synced folder) | Yes (Chromium) | Semi (user gesture + periodic write) | Weak on Safari/iOS | Good first step |
| **B. Official Drive/OneDrive OAuth + REST API** (client-side only) | Yes | Yes (after one OAuth) | Google best; OneDrive OK; iCloud poor | Strong for Google users |
| **C. iCloud Drive API from browser** | No practical path | — | — | Skip |
| **D. WebDAV** (Nextcloud, some OneDrive/third-party) | Yes | Yes | Medium | Nice optional backend |
| **E. True background auto-sync with no user action** | Limited | Partial | — | Browsers restrict background; need visibility/online events |

**Verdict:** Feasible for **backup + restore / merge**, especially Google Drive `appDataFolder` or a user-chosen synced folder. Full “set and forget multi-device live sync” is harder and conflicts with the no-server, personal-use design unless scoped carefully (LWW merge, optional encryption, explicit user consent).

### Option detail

#### 1) File System Access API → folder that is already cloud-synced
- User picks a directory once (`showDirectoryPicker`). Handle can be stored in IndexedDB and re-requested on later visits (permission may need a click).
- App writes `famcare-backup.json` (or encrypted envelope) on a schedule or after changes.
- Cloud client (Drive for Desktop, OneDrive, iCloud Drive) syncs that file.
- **Import:** on open, if file is newer than local `last_modified`, offer merge/overwrite (reuse existing merge UX from Trystero).
- **Browser support (2026):** Chrome/Edge/Samsung yes; Firefox and Safari **no**. Global ~75% but weak on iOS/macOS Safari.
- Pros: No OAuth client ID, no Google Cloud project, data stays “user’s file”.
- Cons: Not automatic on Safari; permission re-prompts; race if two devices write same file without merge rules.

#### 2) Google Drive API (recommended cloud target if implementing OAuth)
- Scope: prefer `drive.file` or `appDataFolder` (hidden app data, no quota cost to user-visible storage in many setups).
- Client-side OAuth (GIS / token client); no FamCare server required if using public SPA client ID with restricted origins.
- Pattern already used by libraries such as **drivestash** (IndexedDB + Drive appDataFolder, LWW) and similar “user owns the data” packages.
- Flow:
  1. Export snapshot (same JSON shape as current export; optionally passphrase-encrypt with existing `encryptJsonForExport`).
  2. Upload/update single file or per-collection files.
  3. On other device: download → decrypt if needed → Merge / Overwrite (existing dialogs).
- Auto: after connect, sync on `online`, visibility change, interval, and after local writes (debounced).
- Pros: Real cross-device; works in mobile Chrome; appDataFolder is low-friction.
- Cons: Requires Google Cloud OAuth setup, consent screen, token refresh handling; only Google account users.

#### 3) OneDrive / Microsoft Graph
- Similar to Drive: OAuth + Graph file upload to app folder or user folder.
- Feasible; more boilerplate than Drive; less “one npm package does it all” for pure SPA.

#### 4) iCloud
- No usable public browser API for reading/writing the user’s iCloud Drive from a random HTTPS origin the way Drive/Graph work.
- Users can still **manually** save export into Files → iCloud Drive, or use Option 1 on platforms that support FSA (not Safari).
- **Do not plan product-level iCloud auto-sync** without a native shell (Capacitor/WKWebView) or Apple CloudKit (out of scope for static PWA).

#### 5) WebDAV
- Generic backend: Nextcloud, some NAS, etc.
- Good optional “power user” path; same export file model.

### Auto-import design notes (if built)
- Never silently overwrite local data. Reuse Merge / Overwrite / Cancel.
- Compare `exportDate` / `fam_health_last_modified` / content hash.
- If PIN/IDB encryption is on: cloud blob should be the **export envelope** (passphrase) or decrypted-after-session-unlock before merge—do not put raw DEK in the cloud.
- Debounce uploads; avoid thrashing on every keystroke in logs.
- Surface last successful cloud sync time in Settings.
- Failure modes: token expired, quota, conflict, offline—queue and retry; never clear local IDB on cloud failure.

### Risks vs FamCare principles
- README: personal utility, data on device, no FamCare cloud. Cloud sync must remain **user’s own account**, optional, documented as “you grant Drive/OneDrive access; FamCare does not host health records.”
- Health-adjacent data: minimize scopes; prefer encrypted export at rest in the cloud; clear consent copy.
- Data-loss history: cloud import must go through the same guarded hydrate/persist paths as local restore (respect `canPersistSensitive`, unlock state).

### Suggested phased approach
1. **Phase 0 (now):** Keep JSON export/import + Trystero; encourage regular export to any cloud folder manually.
2. **Phase 1:** “Save backup to folder…” / “Open backup from folder…” via File System Access API (Chromium). Optional auto-write to last-chosen folder when permission still granted.
3. **Phase 2 (optional):** Google Drive connect (appDataFolder or single backup file) with explicit Merge on pull.
4. **Phase 3 (optional):** OneDrive / WebDAV adapters sharing the same snapshot + merge pipeline.
5. Skip native iCloud API unless the app later ships as a wrapped native client.

### Related prior idea
- Encrypted IDB at-rest caused occasional perceived data loss; v6.7.4 hardens persist-while-locked. Cloud sync should not reintroduce silent empty writes.

### Decision (open)
- Research only at this entry. No implementation committed.
- Prefer Phase 1 if effort is limited; Phase 2 if Google-centric users need true multi-device without manual file moves.

### Sources (web, Dec 2026)
- File System Access API support and handle persistence patterns (OpenPWA / MDN / WICG).
- drivestash and similar client-side Drive + IndexedDB sync packages.
- Local-first PWA patterns (IndexedDB primary, sync engine secondary).
- FamCare README / existing export and Trystero merge UX.

---

## 2026-12-12 — IdeaLog created

Purpose: single place for product/engineering ideas and research (encryption tradeoffs, sync, UX, etc.).  
Seeded from discussion on encrypted IndexedDB data-loss risk and cloud backup feasibility.
