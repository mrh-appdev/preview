# Changelog

All notable changes to FamCare are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project aims to adhere to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.0] - 2026-12-15

### Added
- Guided onboarding (≤6 taps to first value)
- Medication dose events + Today PriorityCard + stock refill + 7-day adherence
- Baby tracking (feed/sleep/diaper/growth) + quick-log bottom sheets
- Vaccine schedule UI (auto due date from DOB)
- OfflineStrip + deferred install prompt + in-context notification permission
- Emergency resources page (999 dial + external links + disclaimer)
- Notification explain sheet (user gesture) before permission request
- iOS install-first path when requesting notifications outside standalone
- Settings permission status labels (已開啟 / 已關閉… / 未設定)

### Changed
- Rebuilt UI on 3-tab shell (Today / Family / Settings)
- Home focuses on single PriorityCard
- Role modes reduced to Parent + Elder
- Backup/restore renamed to 備份／還原家庭資料
- Childhood vaccine schedule UI gated for adults/elders

### Removed
- Kid mode
- PIN as headline feature (moved to Settings → 家庭鎖)
- JSON backup UI wording
- Standalone Records tab
- AI chat from primary navigation (if present)

### Fixed
- Member-focused view now shows BB care history without opening full baby care module
- QA items closed across α.1–α.8 as recorded in the acceptance matrix

## [2.0.0-alpha.8] - 2026-12-15

### Added
- Notification explain sheet (user gesture) before permission request
- iOS install-first path when requesting notifications outside standalone
- Settings permission status labels (已開啟 / 已關閉… / 未設定)
- `docs/acceptance-matrix.md` Step 10 results
- `tests/notification-panel.test.js`

### Changed
- Childhood vaccine schedule UI gated for adults/elders


## [2.0.0-alpha.7] - 2026-12-15

### Added
- Soft install banner (安裝 / 唔好住) after firstSuccessfulLogAt only
- Persist pending offline change count (`fam_pending_local_changes`)
- Tests: `tests/offline-install.test.js`

### Changed
- OfflineStrip copy:「離線 — N 個變更已儲存喺本機」with icon + text
- Install dismiss records 7-day cooldown; no surface during onboarding


## [2.0.0-alpha.5.1] - 2026-12-15

### Added
- MemberDetail `BabyMemberSection`: history list with feed/diaper/sleep/growth filters
- Relative time labels（分鐘前／小時前）
- Quick log entry from member baby section

### Fixed
- Member-focused view now shows BB care history without opening full baby care module


## [2.0.0-alpha.5] - 2026-12-15

### Added
- `baby-quicklog.js` bottom sheet: feed / diaper / sleep / growth
- One-tap feed (last ml) and wet diaper; sleep 30m one-tap
- Today entry button for baby quick log; 64px `.fc-baby-action`
- Prefills last formula amount; time = now
- Tests: `tests/baby-quicklog.test.js`

### Changed
- Persists via existing `babyEvents` / `fam_health_baby_events` (no key rename)


## [2.0.0-alpha.4] - 2026-12-15

### Added
- `dose-priority.js`: pickPriorityCard, dayProgress, sevenDayAdherence
- Today PriorityCard (single most urgent dose) with icon+label status
- Mark taken / Snooze 15 / Skip on PriorityCard (≤2 taps to taken)
- 7-day adherence plain language under priority med
- Refill-due hint when stock ≤ threshold
- Tests: `tests/dose-priority.test.js`

### Changed
- Expose `getTodayDoseSlots` / `getDoseSlotsForDate` on window for priority module


## [2.0.0-alpha.3] - 2026-12-15

### Added
- Step 4 guided onboarding: member → track choice → prefilled quick-add → Today
- `onGuidedSeed` creates first med and/or temp log card
- Draft step persistence (`fam_onboard_draft_step`) for mid-flow reload
- ADR-008 / ADR-009 / ADR-010

### Changed
- Welcome primary: 3 bullets +「開始使用」; new-user path skips limits screen
- `finishOnboard` does not request install or notification permission

### Fixed
- Onboarding path no longer routes through PIN


## [2.0.0-alpha.2] - 2026-12-15

### Added
- prefers-color-scheme dark warm charcoal tokens
- .fc-baby-action 64px touch target
- ADR-007 dark palette decision

### Changed
- Step 3 shell/tokens polish on m3-theme.css


## [2.0.0-alpha.1] - 2026-12-15

### Changed
- Step 1: migration failure restores from `fam_health_pre_migrate_v681` snapshot when available
- Step 2: remaining user-facing「JSON」copy removed; backup section subtitle plain language
- Step 2: onboarding `wizard_pin` UI hard-disabled; family lock stays in Settings only
- Tutorial/settings ZH copy: 家庭鎖、備份家庭資料

### Fixed
- Childcare import error strings no longer say「JSON」



### Planned
- Elder / Parent UI modes only
- Emergency resources page
- Vaccine schedule from DOB
- Baby quick-log bottom sheet ≤2 taps
- Install prompt 7-day dismiss window

## [2.0.0-alpha.0] - 2026-12-15

### Added
- Branch `rebuild/v2` and baseline tag `v1.x-baseline`
- `docs/audit.md`, `docs/decisions.md`, `docs/migration-log.md`, `docs/handover.md`
- `VERSION` file (`2.0.0-alpha.0`)
- `emergency.js` — 999 + official HK links + disclaimer only
- `vaccine-schedule.js` — DOB-based due/overdue/done helper
- Settings: Parent / Elder care mode; Emergency entry
- Install prompt helpers: require first successful log; 7-day dismiss window

### Changed
- App version string `v2.0.0-alpha.0`
- Default language for new installs: `zh` (繁體中文)
- Family lock ZH copy; elder `data-ui-mode` CSS (60px targets)
- Progressive refactor: preserve IDB keys and `sw.js`

### Removed
- Onboarding PIN step (earlier); Records tab from bottom nav (earlier)

### Fixed
- N/A
