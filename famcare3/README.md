# FamCare PWA (v21)

Personal offline family care log — daily intake notes, medicine schedules, sickness case notes, and simple activity history.  
Languages: Hong Kong Chinese (zh-HK) and UK English (en-GB).

**Not a medical product.** FamCare is a private record-keeping tool only. It does not diagnose, treat, or provide medical advice.

## Features

- Home overview — alerts, member chips, intake progress, case notes, recent activity
- Care hub — daily logs, medicines, sickness cases
- Timeline — calendar and filterable history
- Recycle bin — 30-day soft delete; permanent delete can require a local PIN
- Optional 6-digit PIN lock (device-local only)
- Onboarding wizard and JSON backup export/import
- Same-device multi-tab sync (BroadcastChannel); optional cross-device P2P via Yjs room codes (online)
- Installable offline PWA when served over HTTPS or localhost

## Important

Do **not** open `index.html` directly from Files / `content://` / `file://` if the page stays blank.  
Android WebViews often block scripts, storage, and network in that mode.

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

- Records stay in the browser (`localStorage`) unless you export them.
- PIN hashes are stored locally only and are not server-side security.
- The developer does not receive or process your data.

## Disclaimer & copyright

© 2026 FamCare Developer.

Provided **AS IS**, without warranty of any kind. No obligation to maintain, support, or update. No liability for loss, data issues, or reliance on this software. Not a medical device or professional service — use at your own risk.

Source is offered under the **MIT Licence** (see `LICENSE`). Third-party notes: `THIRD_PARTY_NOTICES.md`.

## Cache

Service worker cache name: `famcare-pwa-v21`.


## Storage & enhancements (v21+)

- **IndexedDB** primary store with localStorage mirror (larger history)
- **Medicine reminders** via Notification API (enable in Settings; checks every minute)
- **Growth trends** (30-day weight / height / milk) on Home
- **Case photos** (up to 3, compressed, device-local only)
- **Share today summary** (Web Share API or clipboard)
- **Accessibility**: skip link, 44px targets, modal focus trap helpers
- Encrypted backup / restore with passcode (existing)
