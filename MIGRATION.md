# MV2 → MV3 Migration Log

This document tracks the migration of the Chrome build (`fullSource/BibItNowChrome/`)
from Manifest V2 to Manifest V3. Its purpose is to let a reviewer verify, without
re-deriving it from the diff alone, *why* each change was necessary and *why* it is
believed to preserve existing behavior.

The pre-migration MV2 baseline is preserved at `origin/working-version-chrome` and at
commit `fb872f9` (the merge point this branch and `mv3-migration` both descend from).
Any commit here can be diffed against that point.

## How to read this doc

- **Chronological log** below — one entry per migration commit (or small group of
  commits), backfilled from history and extended going forward.
- **Breaking-changes checklist** — the known set of MV2 patterns that MV3 disallows or
  changes, tracked per-file so nothing gets migrated silently or missed.
- **Per-site test matrix** — deliberately not set up yet. The priority right now is
  getting core functionality working end-to-end; a manual test matrix against the ~64
  site-specific adjusters (see `nameResources/urlSpecificAdjusterList.json`) is deferred
  until that's in place, tracked as outstanding work below.

## Commit message convention

Going forward, migration commits should be tagged in the subject line so a reviewer can
tell at a glance whether a commit is expected to be behavior-preserving or not:

- `[SPLIT]` — purely mechanical reorganization (e.g. splitting a file in two, moving
  code between files verbatim). No behavior change intended; should be near-trivial to
  review by diffing the union of before/after against the original.
- `[MV3]` — a change driven by the MV3 platform migration itself (manifest keys, service
  worker semantics, permission model, API replacements). May change runtime behavior or
  introduce new failure modes (e.g. service worker suspension) and deserves closer
  review.
- `[TEST]` — records manual verification results (updates to the test matrix), no source
  change.

Historical commits below predate this convention; each is annotated with the tag it
would carry under this scheme.

---

## Breaking-changes checklist

Status as audited on 2026-08-04.

| # | MV2 pattern MV3 disallows/changes | Status | Notes |
|---|---|---|---|
| 1 | `manifest_version: 2` | ✅ Done (`dc4acf0`) | Bumped to 3. |
| 2 | `background.scripts` (persistent background page) | 🟡 In progress | Replaced with `background.service_worker` (`30bbd0b`, `ce0d2f0`). See item 8 below — not all original scripts are wired in yet. |
| 3 | `browser_action` key | ✅ Done (`30bbd0b`) | Renamed to `action`. |
| 4 | `options_page` key | ✅ Done (`30bbd0b`) | Renamed to `options_ui: { page, open_in_tab }`. |
| 5 | `_execute_browser_action` command | ✅ Done (`30bbd0b`) | Renamed to `_execute_action`. |
| 6 | Host patterns inside `optional_permissions` | ✅ Done (`30bbd0b`) | Moved to new `optional_host_permissions` key. |
| 7 | Programmatic script injection needs `scripting` permission | ✅ Done (`30bbd0b`) | Added to `permissions`. |
| 8 | Service worker can only load scripts via `importScripts` (classic worker) or `service_worker` entry point — MV2's flat `background.scripts` array has no direct MV3 equivalent | 🟡 In progress | `service-worker.js` now imports `background_url.js`, `background_load_core.js`, `background_load_resources.js`, `background_resources.js`, `background/parser/background_schema.js`, `background/parser/background_parse_bib.js` (`6b2a9f4`). **Not yet imported**, but present in the original MV2 `background.scripts` list: `background/background_interaction.js`. |
| 9 | Code inside background scripts that is not yet known to be MV3-safe | 🟡 In progress | `background_load.js` was split into `background_load_core.js` (believed MV3-safe) and `background_load_resources.js` (flagged in `758a34c`/`c36f89c` as needing MV3 edits; edits not yet made — content is currently identical to the pre-split original). |
| 10 | Module-level mutable state — a non-persistent (event-driven, suspendable) service worker can be torn down and restarted at any time, silently resetting top-level `var`/`let` state that MV2's persistent background page never lost | 🔴 Not started | Confirmed present in `background_interaction.js`: `optionPageId`, `lastWorkingTabId`, `allowAutoCopy`, `allowAutoDownload`. This file is not yet imported into the service worker (see item 8) — a persistence strategy (`chrome.storage.session`, or re-deriving state on demand) needs to be decided before it is. |
| 11 | DOM APIs (`document`, `DOMParser`, `window`) — unavailable in a service worker | ✅ Audited, none found | Checked and clean: `background_url.js`, `background_load_core.js`, `background_load_resources.js`, `background_resources.js`, `background/parser/background_schema.js`, `background/parser/background_parse_bib.js`, `background_interaction.js` (fixed in `c3a55c7`, see item 15). |
| 12 | Blocking `webRequest`, synchronous XHR, `eval`/`new Function` — disallowed or restricted under MV3 | ✅ Audited, none found | Checked repo-wide. |
| 13 | Remote-hosted or inline `<script>` — disallowed under MV3's stricter CSP | ✅ Audited, none found | `popup/popup.html` and `description.html` only load local script files. |
| 14 | `chrome.extension.getBackgroundPage()` — no persistent background page exists to fetch under MV3 | ✅ Audited, none found | `background_interaction.js:772` uses `chrome.extension.getURL(...)`, not `getBackgroundPage`. Not an MV3 blocker, but `chrome.extension.getURL` is a deprecated alias for `chrome.runtime.getURL` — worth a cleanup pass when that file is migrated. |
| 15 | `background_interaction.js` dynamically loads one of the 76 `extractors/prefselectors/*.js` (+ optional `background/preformatters/*.js`) files by injecting a `<script>` tag into the background page's own `document`, then waits on that element's `.onload` — no `document` in a service worker | ✅ Done (`c3a55c7`) | Replaced with `importScripts(chrome.runtime.getURL(...))` inside `loadAdjusterScripts()`. Since `importScripts` is synchronous, the `.onload`-wait in `loadSiteAdjusters()` collapsed into an immediately-invoked function; none of the 76 site files needed to change. Rejected alternatives: ES-module `import()` (would require rewriting all 76 files), tab-side content-script execution (changes where/when the code runs relative to the page, harder to verify as behavior-preserving). **Not yet verified end-to-end** — see log entry for how to test in its current, not-wired-in state. |
| 16 | `chrome.browserAction.openPopup()` → renamed `chrome.action.openPopup()` under MV3 | 🔴 Not started | Two call sites in `background_interaction.js` (lines 604, 616). |
| 17 | `chrome.tabs.executeScript()` → replaced by `chrome.scripting.executeScript()` under MV3 (different signature: `{target: {tabId}, files: [...]}`, callback receives an array of `InjectionResult`) | 🔴 Not started | One call site, in `injectScript()` (`background_interaction.js:680`), used once (line 893) to inject `/extractors/bib_meta.js` into the target tab. The `scripting` permission needed for this was already added to the manifest in `30bbd0b`. |

When a new item is discovered, add a row rather than folding it into an existing one, so
the table stays an accurate audit trail.

---

## Chronological log

### `dc4acf0` — Kick-off: initial changes to manifest.json — *(would be `[MV3]`)*
Bumped `manifest_version` from 2 to 3 and version string to 0.907. First commit on the
branch; manifest is not yet internally consistent with MV3 (still has MV2-only keys at
this point).

### `30bbd0b` — Initial slew of substantial changes to manifest.json — *(`[MV3]`)*
Brought the manifest's remaining keys in line with MV3: `browser_action` → `action`,
`options_page` → `options_ui`, `_execute_browser_action` → `_execute_action`,
`background.scripts` array → `background.service_worker` (pointing at a not-yet-created
`service-worker.js`), split host pattern out of `optional_permissions` into
`optional_host_permissions`, added the `scripting` permission. Addresses checklist items
1, 3, 4, 5, 6, 7.

### `ce0d2f0` — First attempt at a service worker — *(`[MV3]`)*
Created `service-worker.js`. Confirmed it successfully `importScripts`'s
`background_url.js` as a classic (non-module) worker, which is required to keep using
`importScripts` rather than ES module imports.

### `758a34c` — Expanded service worker to add background_load.js and background_resources.js — *(`[MV3]`)*
Added `background_load.js` and `background_resources.js` to the service worker's
`importScripts` list. Commit message notes it "works, but background_load.js is not mv3
safe" — flagged for the split carried out in the next two commits.

### `c36f89c` — Split background_load.js into core / resources — *(`[SPLIT]`)*
Created `background_load_resources.js` as a copy of `background_load.js`, alongside the
renamed `background_load_core.js`. Both files hold identical code at this point — a
staging step before the MV3-unsafe parts are edited out of the "resources" file. No
behavior change.

### `e0b7aaa` — Split background_load.js file into an mv3-safe section and background_load_resources.js — *(`[SPLIT]`)*
Removed the duplicated content from `background_load.js` proper, leaving
`background_load_core.js` (believed MV3-safe) and `background_load_resources.js`
(pending MV3 edits) as the two live files. No behavior change intended.

### `6b2a9f4` — Wire background_schema.js and background_parse_bib.js into the service worker — *(`[MV3]`)*
Added the two remaining audited-clean files from the original MV2 `background.scripts`
list to `service-worker.js`'s `importScripts`. No source edits to either file — both
were checked for DOM APIs, blocking APIs, and other MV3-incompatible patterns beforehand
(checklist items 8, 11) and came back clean. Needed for `background_interaction.js`'s
`BINParser`/`BINSchema` calls to resolve once that file is migrated in next.

### `c3a55c7` — Replace DOM `<script>`-injection with `importScripts()` in background_interaction.js — *(`[MV3]`)*
Addresses checklist item 15. `flushAllGlobals()` and `loadAdjusterScripts()` no longer
touch `document`; site-adjuster scripts load via `importScripts(chrome.runtime.getURL(...))`
instead. Kept deliberately close to original behavior — see the full rationale in the
commit message, in particular: loading stays best-effort per source (a failed
`importScripts` is caught/logged rather than interrupting the flow, matching what a
failed/never-fired `.onload` did before), the returned "attempted" flags mirror the old
"was a `<script>` tag created" semantics rather than "did it load successfully" (since
that's what the downstream branching was actually keyed on), and `flushAllGlobals()`
still only resets `BINPrefselector` — not `BINPreformatter` — matching a quirk of the
original where the DOM cleanup never actually unset that global either.

**Not yet wired into `service-worker.js`** and not yet verifiable through the real popup
flow: `injectScript()` (used to inject the meta-extractor content script into the tab,
upstream of `loadSiteAdjusters()` in the call chain) still uses the MV2-only
`chrome.tabs.executeScript` and would fail before ever reaching this code. Until that's
fixed (checklist item 17), verify this change in isolation via the service worker's own
devtools console (`chrome://extensions` → Developer mode → Load unpacked → "service
worker" inspect link):

```js
importScripts(chrome.runtime.getURL('/extractors/prefselectors/wiki.js'));
typeof BINPrefselector  // expect 'object'
```

Diagnostic `console.log`/`console.error` calls were added around each `importScripts`
call in `loadAdjusterScripts()` for this purpose — intended to stay for now as ongoing
visibility, revisit whether to remove once the file is fully wired in and tested
end-to-end.

<!-- Add new entries above this line, most recent last. -->

---

## Outstanding work / open design decisions

- **Finish migrating `background_interaction.js`**: DOM script-injection rework done
  (item 15, `c3a55c7`), but still not in `service-worker.js`'s `importScripts` list
  (checklist item 8) — needs the two remaining API fixes first (items 16, 17;
  `chrome.tabs.executeScript` in particular blocks reaching item 15's code through the
  real popup flow, so full end-to-end testing waits on that).
- **Decide a state-persistence strategy** for `background_interaction.js`'s module-level
  variables before importing it (checklist item 10) — this is a real design decision
  (not just a mechanical port) and should get its own log entry explaining the choice.
  Current lean: leave `parsedData`/`allowAutoCopy`/`allowAutoDownload`/
  `parsedDataContainer` as plain module state (worst case on service-worker restart is a
  harmless re-extraction), but persist `optionPageId`/`lastWorkingTabId` via
  `chrome.storage.session` since losing those silently breaks the `backNavigation`
  option over a realistic idle window.
- **Finish the MV3 edits** flagged as pending in `background_load_resources.js`
  (checklist item 9).
- **Re-run the DOM-API and blocking-API audit** (checklist items 11–12) once the above
  files are migrated in, since they haven't been checked yet.
- **Set up the per-site manual test matrix** once core functionality is working
  end-to-end — deferred for now so effort stays on getting the extension running rather
  than on testing infrastructure for a not-yet-working build.
