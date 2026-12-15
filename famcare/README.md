# FamCare

## v6.8.0 UI/UX redesign (2026-12)

- Navigation IA: **Today · Family · Records · Settings** (bottom bar + drawer).
- Palette shift toward **Honey Oak** primary on **Vanilla Cream** surfaces (Konpeito Sugar Candy roles).
- **OfflineStrip** when `navigator.onLine` is false; local writes remain trusted.
- Status language leans on **icon + label** (not color alone); larger text modes enlarge primary touch targets.
- Install prompt still available after first successful dose log (`fam_first_successful_log`).


Offline-first **personal** family care **record-keeping** PWA
(illness cases, medicines schedule logs, childcare notes, vitals).

**Current version: 6.7.10** (build `bld-20261213-v6710`)

### Recent changes (6.7.5 → 6.7.10)
- Childcare **Insights**: today progress card (optional goals), month **heatmap** calendar, bar chart alternate
- Heatmap merges **fever / abnormal nappy** flags (former Flags calendar removed)
- **Today** summary uses the same progress-card visual language as Insights
- **JSON backup**: restores vaccines, moods, and care goals
- **Local Network Sync**: also merges/overwrites vaccines, moods, and care goals
- Insight progress always uses **calendar today** (not navigated day)
- Dashboard medicine reminders show **member clips**
- Sync Settings join/push uses full snapshot (vaccines, moods, goals)

## Important — please read

FamCare is a **personal utility built for the author’s own workflow**. It is
**not** designed for professional, medical, clinical, or commercial use.

- **Not a medical product or device.** It does not diagnose, treat, or replace
  professional care. For any medical advice or health issues, **consult your
  doctor** or a qualified healthcare professional.
- **Personal use only.** Private logging on the user’s device — not a commercial
  product or service.
- **Provided as-is.** No support or warranty of any kind.
- **No liability.** The author is not liable for any loss, damage, or outcome
  arising from use of this application.
- **Data stays on the user’s device** (IndexedDB) unless they export a backup
  or deliberately use **Local Network Sync** with another device they control.
- **Local Network Sync** uses Trystero peer-to-peer (encrypted). Room codes pair
  devices; there is no FamCare cloud that stores health records.

## Licence

- **FamCare application code** — [MIT License](./LICENSE) (© 2026 Mr H), with the
  important personal-use / non-medical notice in that file.
- **Bundled libraries** in `vendor/` — MIT (Meta React; Tailwind Labs). See
  [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
- **Trystero** (sync) — MIT, Dan Motzenbecker — loaded on demand from CDN when
  sync is used.

## Local Network Sync (user guide)

1. Open **Settings → Local Network Sync** on both devices.
2. Prefer the **same Wi‑Fi**; turn off VPN if pairing is slow.
3. Enter the **same room code** on both devices (use **Random** — at least 12 characters).
4. Tap **Join** on both. Wait until status shows **paired** (can take 10–30s).
5. When data arrives, the in-app dialog asks:
   - **Merge** — keep records from both sides (same ID → newer wins).
   - **Overwrite** — replace this device with the other device’s snapshot.
   - **Cancel** — leave local data unchanged.
6. Tap **Leave** when finished.

JSON **export/import** in Settings remains the recommended long-term backup.

## Run

Keep folder structure (`vendor/` beside `index.html`). Host on any static HTTPS
host (e.g. GitHub Pages). Open once online so the service worker can cache
assets; then the app works offline. First use of sync needs network access to
load the Trystero library from a CDN.

## Development note

Parts of this project were prepared with assistance from AI tools. That does
not change the personal-use, as-is, non-medical nature of the app.
