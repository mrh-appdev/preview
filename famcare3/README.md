# FamCare PWA (v41)

Personal offline family care log — family profile, daily intake, sleep & mood notes, batch medicine schedules & historical consumption logs, sickness cases with separated titles & symptoms, doctor consultations, trend insights, activity history, one-hand mobile UX (Bottom Sheet, Swipe-to-Edit/Clone, Undo Toast, Steppers & Quick Time), and eye-friendly Night Dark Mode.  
Languages: Hong Kong Chinese (zh-HK) and UK English (en-GB).

**Not a medical product.** FamCare is a private record-keeping tool only. It does not diagnose, treat, or provide medical advice.

## Features

- **Mobile-first One-Hand UX & Eye-Friendly Dark Mode (v41)** — redesigned structured Sickness Case cards (fixing `.log-left` icon flex stretching, with member avatars, fever highlights, follow-up/med counts & clear footer actions), extra mobile bottom clearance above FAB & nav bar, instant top scroll on tab switch, compact `<= 480px` Header with `⋯` More menu, responsive `auto-fit` summary grids, mobile Bottom Sheet drawers (`88dvh`, iOS safe-area, background scroll lock), one-tap Sun/Moon Dark Mode (`#121418` / `#1C1F26` / `#E2E8F0`, zero `#000000`, `localStorage` persisted + `theme-color` synced), `100dvh` viewport & 250ms keyboard focus auto-scroll, native Touch Swipe-Left on Timeline cards for Edit & 1-tap Clone, safe Delete inside Edit Drawers with bottom **Undo Toast**, `-10 / +10` liquid steppers with `120 / 150 / 180 ml` & `現在 / -15m / -30m` quick pills, and dismissible mobile A2HS install banner
- Family profile — set your family name, icon, and household/clinic notes in both the **Onboarding Setup Wizard** and **Settings** (persisted in IndexedDB, synced, and included in encrypted backups)
- Home overview — alerts (**expired/overdue medicines first**, then **upcoming medicines coming soon first** with Edit/Skip/Taken; baby care check showing last nappy, milk/meal, recent awake time & recent sleep duration), member overview cards (including latest temperature), member-dependent **Daily Summary** (featuring the visualised Milk & Water bottle consumption meter, Sleep Today with time range, Mood Today, Meds Today, Nappies/Meals, and **Insight Summary** entry button), member-bound active sickness cases roadmap, **Recent Activity showing only incurred or completed items** with inline Edit
- Insight Summary — dedicated member-dependent trends page with key averages strip, **7D Intake Pattern & Health Records**, **14D Sleep Trends**, **14D Mood Trends** (mood frequency breakdown & 14-day emoji calendar strip with 1-tap mood logging), and **30D Growth & Intake Trends**
- Care hub & Quick Add — 12 expressive bilingual moods picker, active-only member-filtered sickness case dropdowns (displaying case title only), separated **Case Title** and **Symptoms** fields for sickness cases, sleep start/end times with live duration calculation, batch multi-medicine scheduler (with start/end dates & multiple times), **chronological oldest-first medicine timeline with daily frequency badges**, date switcher & per-medicine 14-day consumption history modal to view and update historical medicine records, sickness cases with doctor consultation details & follow-ups
- Full post-editing & deletion — edit or delete any daily log, medicine, historical medicine consumption entry, sickness case, case photo, follow-up, or family member directly from Dashboard, Care, Case Detail, or Timeline, with 30-day Recycle Bin recovery
- Timeline — calendar and filterable history with native Swipe-Left (Edit / Clone) for all record types (daily logs, current & historical medicines, sickness cases, and follow-ups)
- Recycle bin — 30-day soft delete (including sickness follow-ups) with instant Undo Toast; permanent removal strictly requires a 6-digit PIN
- Optional 6-digit PIN lock (device-local only)
- Onboarding wizard and encrypted JSON backup export/import
- Same-device multi-tab sync (BroadcastChannel); optional cross-device P2P via Yjs room codes (online)
- Installable offline PWA when served over HTTPS or localhost

## Important

Do **not** open `index.html` directly from Files / `content://` / `file://` if you want full PWA installation and persistent IndexedDB storage.  
Android WebViews often block external scripts, storage, and network in that mode (v41 includes built-in fallbacks so the UI still renders instead of staying blank).

**Recommended:** serve the folder over HTTP:

```bash
npx serve famcare-pwa
# then open the printed http://localhost:xxxx URL in Chrome
```

## Run / Install

1. Serve the `famcare-pwa` folder over **HTTPS** or `localhost`.
2. Open in a modern browser.
3. Use “Add to Home Screen” / the install prompt when offered.

```bash
npx serve famcare-pwa
```

## Data & privacy

- Records and settings are stored locally in your browser's **IndexedDB** database (`famcare_idb_v1`, structured object stores for members, daily logs, medicines, sickness cases, recycle bin, and settings), with automatic migration from earlier `localStorage` versions.
- PIN hashes are stored locally only and are not server-side security.
- The developer does not receive or process your data.

## Disclaimer & copyright

© 2026 FamCare Developer.

Provided **AS IS**, without warranty of any kind. No obligation to maintain, support, or update. No liability for loss, data issues, or reliance on this software. Not a medical device or professional service — use at your own risk.

Source is offered under the **MIT Licence** (see `LICENSE`). Third-party notes: `THIRD_PARTY_NOTICES.md`.

## Cache

Service worker cache name: `famcare-v41`.


## Storage & enhancements (v35)

- **Quick Add Form Clean-up** — hid the duplicated bottom `日期及時間` picker when logging Sleep (since Sleep already has dedicated Start Time & End Time pickers), and spanned Quick Add date/time pickers full-width on mobile so values never truncate
- **Strict PIN Protection for Recycle Bin Removal** — permanently deleting items from the Recycle Bin (`永久刪除`) now strictly requires a 6-digit PIN: if no PIN is configured yet, deletion is blocked and the user is guided to set a 6-digit PIN first; once configured, the 6-digit PIN modal is always required to verify before permanent deletion

- **Unified Daily Summary with Visualised Bottle Consumption** — removed the duplicated standalone `奶量及飲水量消耗` panel on the Dashboard and integrated the age-adaptive visualised Milk & Water bottle consumption cards (animated fill, target %, quick `+180ml`/`+250ml` & custom buttons, 5-segment mini-bottles) directly inside `今日摘要 / Daily Summary` alongside Today's Sleep, Meds, Nappies/Meals, and the `趨勢洞察 / Insight Summary` button
- **Sleep Start & End Time Logging** — added Start Time and End Time (`datetime-local`) fields to both the Quick Log Sleep form and Edit Daily modal with two-way live auto-calculation against duration & quick presets (`1.5h`/`2.5h`/`8h`/`10h`), range validation, and `HH:mm → HH:mm` range display in Daily Summary, Care Daily list, and Main Timeline

- **Member-Bound Sickness Case Roadmap** — `病況跟進進度` on the Dashboard now follows the member selected in `家庭成員總覽` directly without a separate filter toggle
- **Universal Post-Editing & Deletion** — edit or delete any daily record (including member, type, nappy/excretion, mood, sleep, vitals, date/time), medicine (including member, status, dates, linked case), sickness case (including member, start date/time, photos, doctor consultation), or follow-up (including date/time & consultation) directly from Dashboard, Care, Case Detail, Main Timeline, or inside Edit modals, with 30-day Recycle Bin restore (including follow-ups)
- **Full Audit & Bug Fixes** — fixed local Yjs observe echo loop in `sync-adapter.js`, prevented UTC timezone day-shift bugs via normalized `toDateKey()` matching across all charts and summaries, scoped `Reset Today's Meds` to active-today (and filtered-member) doses only, localized Quick Log activity pills (`zh-HK`/`en-GB`), guaranteed stable follow-up IDs in `storage-idb.js` and `sanitizeState()`, sorted Care Sickness Cases active-first & newest-first, and ensured clean Quick Log default activity per member age
- **Dashboard Daily Summary & Insight Summary View** — added a clean member-dependent **Daily Summary (`今日摘要`)** card on the Dashboard (today's age-adaptive intake, sleep duration, medicines taken/remaining/skipped, and nappies/meals/vitals) with a prominent **Insight Summary (`趨勢洞察`)** button; moved **7D Intake Pattern (`攝取趨勢及健康記錄`)**, **14D Sleep Trends (`睡眠趨勢`)**, and **30D Growth & Intake Trends (`成長與攝取趨勢`)** into the dedicated Insight Summary page with member chips, key 7D averages, and Back navigation
- **Sleep Logging & 14D Sleep Trends** — added `😴 Sleep` activity logging (hours + optional sleep quality + `1.5h`/`2.5h`/`8h`/`10h` presets) to Quick Log, Edit Daily modal, timelines, shared daily summary, and 14D Sleep Trends chart
- **Settings PIN & Sync Overflow Fix** — stacked PIN and Sync inputs full-width with wrapped action buttons so Remove PIN / Leave Sync buttons never overflow off-screen on mobile
- **Dashboard Sickness Cases Roadmap** — lists all active sickness cases (fever cases highlighted first, with doctor consultation chips, progress bars, and All / Selected Member filter) inside `病況跟進進度` while keeping `待食藥物及提醒` focused exclusively on medicines and baby care checks
- **Mobile Zoom & iOS Safe-Area Fix** — locked viewport scale (`maximum-scale=1.0, user-scalable=no`), enforced `16px` mobile form input font-size to prevent iOS Safari/standalone PWA focus auto-zoom, added `overflow-x: hidden` + `touch-action: manipulation`, and added `env(safe-area-inset-top)` padding so the iOS status bar never overlaps the top header
- **Skip Medicine Tracking** — skip any scheduled dose from Dashboard alerts, Care → Today's Medicines, or Case Detail; skipped doses remain recorded with timestamp in timelines and a dedicated Skipped filter chip, with 1-tap Undo Skip
- **Medicine Start & End Dates** — every medicine defaults to Start Date = today and End Date = empty (ongoing); supports course date editing, range validation, course date badges, active-today filtering, and an “Outside Today's Dates” section for future/completed courses
- **Batch Multi-Medicine & Multi-Time Scheduling** — add multiple medicines at once in a single form, each with multiple scheduled times, 1-tap daily frequency presets (`1×/day`, `2×/day`, `3×/day`, `4×/day`), and optional shared Sickness Case linking
- **Today's Medicine Timelines (Newest First)** — displays all today's medicines (Missed/Delayed, Outstanding/Upcoming, and Taken) as color-coded newest-first timelines in Care → Medicines (with status filter chips), Main Timeline, Case Detail, and Dashboard alerts
- **Dashboard Polish** — Back button hidden on the Dashboard (shown on sub-pages only), age-adaptive milk/water icons in Family Members Overview (`🍼` for ≤ 1 yr, `🍼 · 💧` for 1–3 yrs, `💧` for > 3 yrs), and automatic **Baby Care Check** (last nappy + last milk/meal timestamps with elapsed duration and 1-tap quick log buttons) inside Upcoming Medications & Alerts whenever the family has a baby under 3 years old
- **Doctor Consultation Records** — record doctor/clinic/hospital, consultation date & time, diagnosis/assessment, doctor's advice/care plan, and next follow-up visit date directly on both **Sickness Cases** and **Follow-ups** (Quick Log, Case Detail, Edit Case, Add/Edit Follow-up, Cases badge, and Timeline)
- **Empty-Page & Boot Hardening** — synchronous instant first paint before async IndexedDB hydration, 1.5s/2s timeout guards against stalled/blocked `indexedDB.open()`, automatic `localStorage` and in-memory fallbacks for restricted WebViews (`content://` / `file://`), stale `case-detail` Back-navigation guard, null-safe sync handlers, and fault-tolerant Service Worker precaching
- **Custom App Icon & Add to Home Screen (PWA)** — multi-size PNG (`192×192`, `512×512`, `maskable`, `180×180` Apple Touch Icon, `32×32` favicon) and SVG icons, native install prompt (`beforeinstallprompt`), iOS Safari / Android guided install modal, and Settings install card
- **IndexedDB** primary database with structured object stores (`members`, `daily`, `meds`, `sickness`, `recycleBin`, `kv`) and automatic migration from legacy `localStorage`
- **Onboarding wizard** with Back navigation on every step, 3-step progress indicator, non-destructive draft state, and welcome language toggle
- **Unified inline SVG button icons** across navigation, modals, steppers, Care/Timeline/Settings actions, and onboarding
- **Local medicine reminders** with persistent On/Off toggle and clear local-only reminder notice
- **Member-bound Dashboard & Insights** and 2-column square member overview cards on mobile
- **Case photos** (up to 3, compressed, device-local only) and follow-up temperature logging
- **Share today summary** (Web Share API or clipboard, including milk/water/sleep/meds)
- Encrypted backup / restore with passcode
