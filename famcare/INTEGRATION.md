# FamCare 4.13.1 – Sleep Clock & Editorial Timeline

This package builds on FamCare 4.13.0 and adds two visual features implemented with **HTML5, CSS and vanilla / React-compatible JavaScript** (no commercial libraries).

## What was integrated

### 1. Sleep Clock
- New React component: `SleepClock({ sessions, lang })`
- Renders a 24-hour circular clock using SVG arcs.
- Colours:
  - Night sleep → deep indigo
  - Nap → lighter indigo
  - Interrupted → amber
- Automatically appears on the **Childcare Day View** whenever the selected day has one or more sleep logs (`totalSleepMinutes > 0`).
- Centre shows total sleep duration.
- Legend appears under the clock.

### 2. Editorial Timeline style
- `TimelineList` now accepts an optional prop: `variant="editorial"`.
- When used, it renders the date-left / soft-pastel-card layout that matches the reference image you provided (dotted vertical line, dates on the left, alternating cream/mint cards).
- Existing calls continue to use the original style (`variant` defaults to `"default"`).

**Example usage of the new variant:**

```js
React.createElement(TimelineList, {
  items: myItems,
  theme: "matcha",
  variant: "editorial",   // ← new
  order: "asc"
})
```

### 3. Pure-standard demos (standalone)
The `demos/` folder contains fully self-contained HTML files that use only HTML5 + CSS + vanilla JS (no React, no Tailwind). Useful for reference or progressive enhancement:

- `demos/index.html` – links
- `demos/sleep-clock.html` – interactive Sleep Clock
- `demos/timeline-editorial.html` – Editorial Timeline matching the attached image

## Files changed

| File | Change |
|------|--------|
| `index.html` | Added CSS for `.tl-editorial*` and `.sleep-clock-*`. Bumped script version to 4.13.1. |
| `app.js` | Added `SleepClock` component; extended `TimelineList` with `variant` support; wired Sleep Clock into childcare Day View. |
| `demos/` | New pure-standard demos. |
| `INTEGRATION.md` | This file. |

## How to use the editorial timeline in other places

Any existing call:

```js
React.createElement(TimelineList, { items: ..., theme: "sakura" })
```

can be switched to the new look simply by adding:

```js
variant: "editorial"
```

The component still accepts the same `items` shape (`title`, `subtitle`, `detail`, `at`, `emoji`, `tags`, `onClick`, `price`, …).

## Browser support

- Modern evergreen browsers (Chrome, Firefox, Safari, Edge).
- SVG + CSS custom properties + flexbox.
- Offline-first behaviour of FamCare is unchanged.

## Licence

FamCare application code is under the MIT License (see LICENSE), with a notice that it is a personal utility — not for professional, medical, or commercial use; provided as-is; no liability. Consult a doctor for medical advice.

## Quick Import (JSON) – Childcare

### How to use
1. Open a member’s **Childcare** page.
2. Tap **Quick Import (JSON)**.
3. Choose a `.json` file (see format below).
4. Review the preview → **Confirm import**.
5. Events appear on Day View, History, summary strip and Sleep Clock.

### JSON format
A JSON **array** of event objects (or an object with a `babyEvents` / `events` array).

```json
[
  {
    "type": "feed",
    "at": "2025-12-05T08:15:00",
    "feedKind": "formula",
    "amountMl": 120,
    "notes": "morning bottle"
  },
  {
    "type": "nappy",
    "at": "2025-12-05T09:40:00",
    "wet": true,
    "dirty": false
  },
  {
    "type": "sleep",
    "sleepStart": "2025-12-05T20:30:00",
    "sleepEnd": "2025-12-06T06:15:00"
  }
]
```

Supported `type` values: `feed`, `nappy`, `sleep`, `growth`.

- **feed**: `feedKind`, `amountMl`, `durationMin`, `side`, `calories`, `foodNote`
- **nappy**: `wet`, `dirty` (boolean)
- **sleep**: `sleepStart`, `sleepEnd` (required)
- **growth**: `weightKg`, `heightCm`, `headCm`

`memberId` is optional — defaults to the currently open childcare member.  
A sample file is included: `demos/sample-childcare-import.json`.

### Direct entry from member card
On the home dashboard, each member card that is eligible for childcare shows a **Childcare** strip.  
Tapping that strip (not the rest of the card) opens the Childcare page directly for that member.
