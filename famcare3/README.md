# FamCare PWA (v29)

Personal offline family care log — daily intake notes, batch medicine schedules & timelines, sickness case notes, doctor consultations, and simple activity history.  
Languages: Hong Kong Chinese (zh-HK) and UK English (en-GB).

**Not a medical product.** FamCare is a private record-keeping tool only. It does not diagnose, treat, or provide medical advice.

## Features

- Home overview — alerts (missed & upcoming medicines, fever/cases, baby last nappy & milk/meal check), member chips, age-adaptive intake progress, case notes, recent activity
- Care hub — daily logs, batch multi-medicine scheduler & newest-first medicine timeline, sickness cases with doctor consultation details & follow-ups
- Timeline — calendar and filterable history (including taken, missed, and outstanding medicines & doctor visits)
- Recycle bin — 30-day soft delete; permanent delete can require a local PIN
- Optional 6-digit PIN lock (device-local only)
- Onboarding wizard and JSON backup export/import
- Same-device multi-tab sync (BroadcastChannel); optional cross-device P2P via Yjs room codes (online)
- Installable offline PWA when served over HTTPS or localhost

## Important

Do **not** open `index.html` directly from Files / `content://` / `file://` if you want full PWA installation and persistent IndexedDB storage.  
Android WebViews often block external scripts, storage, and network in that mode (v29 includes built-in fallbacks so the UI still renders instead of staying blank).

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

Service worker cache name: `famcare-v29`.


## Storage & enhancements (v29)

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
- **Member-bound Dashboard** (consumption, sickness roadmap, 7D intake chart, 30D growth trends) and 2-column square member overview cards on mobile
- **Case photos** (up to 3, compressed, device-local only) and follow-up temperature logging
- **Share today summary** (Web Share API or clipboard)
- Encrypted backup / restore with passcode
