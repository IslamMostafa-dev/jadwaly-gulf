# UX Contract — جدولي Plus دول الخليج

## Product context
- Audience: Students using a study planner and exam-practice workspace.
- Primary jobs: Organize lessons and tasks, plan revision, focus, review exams and grades, manage study cards, and optionally sync an account.
- Target markets: Saudi Arabia, UAE, Kuwait, Qatar, Oman, and Bahrain.
- Active locale: Arabic-first, RTL.
- Timezone/calendar policy: Use the selected country's city/timezone for prayer and local date behavior; use local date keys for study planning.
- Accessibility target: WCAG 2.2 AA baseline for semantics, keyboard access, focus, contrast, and status feedback.

## Business-context sources
| Domain / scope | Authoritative source | Source type | Reviewed date |
|---|---|---|---|
| Product capabilities and limits | `README.md` | Product documentation | 2027-01-01 |
| Launch, hosting, payment, and email gates | `LAUNCH.md` | Operational/security policy | 2027-01-01 |
| Account, sync, billing event, and deletion behavior | `server/server.js` and `tests/server.test.js` | API implementation and tests | 2027-01-01 |
| Local data model and migration | `js/app.js` and `js/core.js` | Runtime implementation | 2027-01-01 |

## Visual contract
- Project `DESIGN.md`.
- Token ownership: Existing runtime CSS is canonical; DESIGN.md mirrors accepted values.
- Runtime token source: `css/styles.css` and `css/premium.css`.
- Mapping: semantic CSS custom properties to public UI components.
- Themes: light, night, sand, and country-aware accents where available.

## Canonical UI Map
| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Navigation | `js/app.js` route/hash state and shared nav markup | This contract | mobile bottom nav / desktop side nav | browser route matrix |
| Forms | Native labeled controls plus shared app handlers | This contract and server validation | create / edit / destructive | form and server tests |
| Confirmation dialog | `confirmAction()` in `js/app.js` | This contract | routine / destructive | keyboard and browser test |
| Toast | `#toast` status region | Runtime implementation | success / warning / error | browser/status test |
| Data tables | Semantic table in bounded `.table-wrap` | This contract | read-only / paginated owner tables | responsive browser test |
| Local persistence | `localStorage` state migration in `js/app.js` | `js/core.js` and tests | local-first | core regression tests |
| Cloud sync | `/api/sync` in `server/server.js` | API behavior | push / pull / conflict | server integration tests |

## Dataset navigation
- Student lists use local filters/search and bounded card/table regions.
- Owner tables use server pagination with explicit limit and offset.
- Search/filter state may remain local when it is transient and device-specific.
- Loading, empty, and error states must preserve page geometry and show a clear recovery action.

## Flow ledger
| Operation | Trigger | Pending | Success destination | Success feedback | Failure recovery | Focus outcome | Source ref |
|---|---|---|---|---|---|---|---|
| Create/edit study item | Form submit | Keep entered values | Same section | Inline/toast acknowledgement | Show specific error and preserve values | Return to saved item/form | `js/app.js` |
| Delete local item | Explicit delete action | Confirm only when destructive | Current section | Toast | Keep item unchanged | Restore focus to trigger | `js/app.js` |
| Start simulation | Start button | Confirm scope and cost of using free attempt | Simulation | Section timer and progress | Do not consume attempt if canceled | Return focus to simulation heading |
| Finish simulation section | Finish section button | Confirm irreversible section transition | Next section/result | Progress state | Stay in current section | Focus next section heading |
| Delete account | Account deletion form | Re-authenticate and confirm | Signed-out settings | Toast | Keep account state if server rejects | Focus account area |
| Reset local data | Reset button | Confirm permanent local reset | Home/onboarding | Fresh state | Keep data if canceled | Focus country gate or home |

## Navigation and responsive behavior
- Routes are hash-based and should support browser back/forward.
- Mobile uses the bottom navigation; desktop uses the wider side navigation.
- Sticky navigation must not obscure the focused heading or active form control.
- Keep long tables within their own scroll container; never create page-wide horizontal overflow.

## Overlays and feedback
- Dialog primitive: app-owned native `<dialog>` created by `confirmAction()`; it must have accessible title/description, focus the cancel action first, close on Escape, and return focus to its trigger.
- Destructive confirmation: show the consequence and explicit action verb; use danger styling only for the final destructive action.
- Toast: shared `#toast` live region; critical errors also remain inline.
- Overlay actions must not change document layout and must fit the visual viewport.

## Async and resilience
- Mutations default to pessimistic when a server is involved.
- Prevent duplicate submits while pending.
- Local study data remains usable offline.
- Cloud sync requires an authenticated, verified account and must surface version conflicts rather than overwrite silently.
- Session expiry returns the user to a clear sign-in path.
- Payment activation is server-authoritative and depends on a verified provider webhook; a browser success page must never grant premium by itself.
- The public Pages build is static and must exclude `server/`, `admin/`, test data, and secrets.

## Validation
- Native labels and input semantics are retained; app-owned validation must preserve values and identify the field to correct.
- Passwords and API secrets remain masked and must not appear in logs, URLs, sync payloads, or toast messages.
- Account deletion requires server password verification and explicit confirmation.

## Permission and clipboard
- Owner actions require server-side authorization and TOTP where configured.
- Secret values are shown once only when the owning workflow requires it; never persist them in browser storage.
- Disabled actions must explain why they are unavailable.

## Verification
- Static: `npm run check`.
- Unit/integration: `npm test`.
- Browser: `node tests/browser.test.js` when Playwright is installed.
- Responsive matrix: 320, 360, 390, 768, and 1280px.
- Manual device matrix: Samsung Galaxy A05s remains a release gate; automated browser coverage does not replace device testing.
- Business release gates: `LAUNCH.md`.
