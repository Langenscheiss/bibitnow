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
| 2 | `background.scripts` (persistent background page) | ✅ Done (`6ac1ed3`) | Replaced with `background.service_worker` (`30bbd0b`, `ce0d2f0`). See item 8 below — all original scripts now wired in. |
| 3 | `browser_action` key | ✅ Done (`30bbd0b`) | Renamed to `action`. |
| 4 | `options_page` key | ✅ Done (`30bbd0b`) | Renamed to `options_ui: { page, open_in_tab }`. |
| 5 | `_execute_browser_action` command | ✅ Done (`30bbd0b`) | Renamed to `_execute_action`. |
| 6 | Host patterns inside `optional_permissions` | ✅ Done (`30bbd0b`) | Moved to new `optional_host_permissions` key. |
| 7 | Programmatic script injection needs `scripting` permission | ✅ Done (`30bbd0b`) | Added to `permissions`. |
| 8 | Service worker can only load scripts via `importScripts` (classic worker) or `service_worker` entry point — MV2's flat `background.scripts` array has no direct MV3 equivalent | ✅ Done (`6ac1ed3`) | `service-worker.js` now imports all six original MV2 `background.scripts` entries: `background_url.js`, `background_load_core.js`, `background_load_resources.js`, `background_resources.js`, `background/parser/background_schema.js`, `background/parser/background_parse_bib.js` (`6b2a9f4`), and `background_interaction.js` (`6ac1ed3`). |
| 9 | Code inside background scripts that is not yet known to be MV3-safe | ✅ Done (`4b5b973`) | `background_load_resources.js` (split off in `758a34c`/`c36f89c`) used `XMLHttpRequest`, which doesn't exist in a service worker — this is what was actually causing "Service worker registration failed. Status code: 15" when first loaded unpacked. Rewritten to `fetch()`; see the `4b5b973` log entry for the two XML→JSON data-file conversions this required. |
| 10 | Module-level mutable state — a non-persistent (event-driven, suspendable) service worker can be torn down and restarted at any time, silently resetting top-level `var`/`let` state that MV2's persistent background page never lost | ✅ Done (`1d46fb5`) | `optionPageId`/`lastWorkingTabId` persisted to `chrome.storage.session` (rehydrated via a startup promise, `tabMemoryReady`, that `updateTab()`/`resetTabMemory()`/`openOptionPage()` wait on before touching either variable) — chosen because losing them silently breaks the `backNavigation` feature over a realistic idle window. Also re-registers `openOptionPage()`'s dynamic `chrome.tabs.onActivated` listener on startup when restored state says an option page tab is still open, since that registration doesn't itself persist. `parsedData`/`allowAutoCopy`/`allowAutoDownload`/`parsedDataContainer` deliberately left as plain, non-persisted state — worst case on restart is a harmless re-extraction or momentarily-stale cache, not a silently broken feature. Manually verified: opened the options page, force-terminated the service worker via `chrome://serviceworker-internals`, closed the options tab, confirmed focus switched back to the original working tab. |
| 11 | DOM APIs (`document`, `DOMParser`, `window`) — unavailable in a service worker | ✅ Audited, none found | Checked and clean: `background_url.js`, `background_load_core.js`, `background_load_resources.js`, `background_resources.js`, `background/parser/background_schema.js`, `background/parser/background_parse_bib.js`, `background_interaction.js` (fixed in `c3a55c7`, see item 15). |
| 12 | Blocking `webRequest`, synchronous XHR, `eval`/`new Function` — disallowed or restricted under MV3 | ✅ Audited, none found | Checked repo-wide. |
| 13 | Remote-hosted or inline `<script>` — disallowed under MV3's stricter CSP | ✅ Audited, none found | `popup/popup.html` and `description.html` only load local script files. |
| 14 | `chrome.extension.getBackgroundPage()` — no persistent background page exists to fetch under MV3 | ✅ Done (`72670bf`) | `getBackgroundPage` itself: audited, no calls found anywhere. **But the original audit here was wrong** — it found `background_interaction.js`'s `chrome.extension.getURL(...)` call and concluded "not an MV3 blocker, just a deprecated alias," reasoning by analogy from `chrome.runtime.getURL` rather than actually testing it. It's not just deprecated — `chrome.extension` is unavailable in a service worker at all. Only caught when `openOptionPage()` was manually exercised for the first time (clicking "Global Options→" in the popup): `TypeError: chrome.extension.getURL is not a function`, silently doing nothing visible in the popup itself (the error only showed in the service worker console). Fixed to `chrome.runtime.getURL`; repo-wide grep confirmed it was the only `chrome.extension.*` call site in the whole Chrome build. Left here as a reminder that "looks like a harmless deprecated alias" is a claim to verify, not assume — same lesson as item 15's original `importScripts` "at any time" mistake. |
| 15 | `background_interaction.js` dynamically loads one of the 76 `extractors/prefselectors/*.js` (+ optional `background/preformatters/*.js`) files by injecting a `<script>` tag into the background page's own `document`, then waits on that element's `.onload` — no `document` in a service worker | ✅ Done (`691b3e4`, `5d6d59b`) | **Superseded design.** First attempt (`c3a55c7`) replaced the `<script>`-tag injection with `importScripts(chrome.runtime.getURL(...))` called on demand, matched to the site — but end-to-end testing against a real page (github.com) showed dynamic `importScripts()` of a new file fails in this environment ("NetworkError: ... failed to load"), confirmed down to a flat console call with zero nesting, contradicting Chrome's documented "at any time" behavior for extension service workers. Replaced with static preload: all 156 site-adjuster files load up front in `service-worker.js` (664K total, no startup-cost concern), each renamed to a unique global (`BINPrefselector_<name>`/`BINPreformatter_<name>`, mechanically, via `rename_adjuster_globals.py` — verified beforehand that all 156 files declare exactly the same shared name with zero exceptions, so this was safe) so they don't clobber each other; `loadAdjusterScripts()` now just selects the matched pair by name (`self["BINPrefselector_" + name]`) into the shared `BINPrefselector`/`BINPreformatter` bindings the rest of the codebase already reads from. Rejected alternatives (reconsidered after the dynamic-`importScripts` failure): ES-module dynamic `import()` (a different mechanism that might carry the same kind of unverified-assumption risk, and requires converting every statically-loaded background file to ES modules, not just the 156 site files); an offscreen document (would require turning the whole "background reads several properties/methods off the loaded object over the course of extraction" pattern into a message-passing protocol, since live objects can't cross `chrome.runtime.sendMessage`). |
| 16 | `chrome.browserAction.openPopup()` → renamed `chrome.action.openPopup()` under MV3 | ✅ Done and verified (`07833f8`) | Two call sites in `background_interaction.js`, inside the Alt+W/Alt+Q auto-copy/auto-download command handler. `chrome.action.openPopup()` is promise-based rather than callback-based; converted 1:1 (`.then()`/`.catch()` mapped to the old success/`chrome.runtime.lastError` branches) rather than collapsed, even though both branches are a no-op either way — kept the diff structurally parallel to the original for easy review. Manually verified working in Chrome. See below re: an unrelated Chrome shortcut-registration quirk hit while testing this. |
| 17 | `chrome.tabs.executeScript()` → replaced by `chrome.scripting.executeScript()` under MV3 (different signature: `{target: {tabId}, files: [...]}`, callback receives an array of `InjectionResult`) | ✅ Done (`6ac1ed3`) | One call site, in `injectScript()` (`background_interaction.js:680`), used once (line 893) to inject `/extractors/bib_meta.js` into the target tab. The `scripting` permission needed for this was already added to the manifest in `30bbd0b`. Result array now holds `{result,frameId,documentId}` objects instead of raw values; unwrapped inside `injectScript()` so callers (`loadSiteAdjusters()`'s `arr[0]`) needed no changes. `onError` param still accepted-but-unused, matching `sendMsg()`'s same pattern elsewhere in the file — confirmed consistent, not a fix-worthy oversight. |
| 18 | `XMLHttpRequest` — unavailable in a service worker | ✅ Done and verified (`489a25e`) | One call site, in `validateCitationDownload()` — the fallback path that fetches citation-download data directly from the background context (rather than the tab) when the content script's own download attempt reports status `-2`. Rewritten with `fetch()`: `withCredentials` → `credentials:'include'`, XHR's `.timeout` → `AbortController`+`setTimeout` (only started for a positive timeout, matching XHR's "0/unset means no timeout"), exact `=== 200` status check preserved. Found and deliberately left unfixed: a pre-existing copy/paste bug where the "cookie" header line actually sets `Content-Type` a second time instead of `Cookie` — harmless either way since `Cookie` is a forbidden header name browsers block scripts from setting regardless, so fixing it now would be a first-time behavior change disguised as a platform migration. Manually verified against a real Nature article, both the CORS-blocked-before-permission and successful-after-permission branches. |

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

### `4b5b973` — Replace XMLHttpRequest with fetch() in background_load_resources.js — *(`[MV3]`)*
Addresses checklist item 9. Attempting to load the unpacked extension to test `c3a55c7`
surfaced a *separate*, pre-existing problem: `background_load_resources.js` still held
the original MV2 code (`XMLHttpRequest`, unavailable in a service worker), which threw
immediately on import and failed service worker registration entirely — "Service worker
registration failed. Status code: 15" in `chrome://extensions`, with a dead "(inactive)"
console link. This blocked all testing, not just of `c3a55c7`.

Three of five resource loads (`urlSpecificAdjusterList.json`, `publisherInfo.json`,
`schemata.json`) converted mechanically: `XMLHttpRequest` → `fetch()`, same
try/catch-around-`JSON.parse` and per-file fallback defaults kept as-is.

The other two (`charTable.xml`, `journalAbbrevs.xml`) needed more thought. Confirmed
empirically via the service worker's own console that `DOMParser` is *not* available in
this context either (only `fetch` is), and tracing their consumption in
`background_resources.js` found real DOM `Element` usage downstream — `getElementById`,
`getAttribute`, `getElementsByTagName`, `.innerHTML` — not simple text extraction, on a
path exercised by every character of every extracted citation. Considered three options:
a `chrome.offscreen` document doing real `DOMParser`-based parsing (most "idiomatically
MV3", but new permission + message-passing architecture, and still would've required
rewriting the same consuming call sites since `Document`s can't cross
`chrome.runtime.sendMessage`); a hand-rolled XML parser shim faking the DOM interface
(smallest diff to the consuming code, but new from-scratch parsing logic — entity
decoding, CDATA — trusted on a high-blast-radius path); or a one-time XML→JSON
conversion. Went with the third: `nameResources/convert_xml_to_json.py` (Python's
standard-library `xml.etree.ElementTree`, not hand-rolled) converts both files once,
script and output (`charTable.json`: 2,480 entries; `journalAbbrevs.json`: 29 letter
groups / 20,556 journals) committed together so the conversion can be re-run and diffed.
`background_load_resources.js` now just `fetch()`s the JSON directly, and the two
consuming call sites in `background_resources.js` moved from DOM-Element-method style to
plain object/array access (`getElementById` → property lookup, `getElementsByTagName` +
`.innerHTML` → plain field, `querySelector` → `Array.find`). Verified this is
behaviorally exact for the current data: the handful of XML entities in the source
(`&amp;`, `&lt;`, `&gt;`) all correspond to character codes already hardcoded/
special-cased earlier in `convertSpecialChars()` (38, 60, 62, 8814, 8815), so they never
reach the DOM-vs-plain-object code path in either version.

The `backgroundState`/`backgroundStateFinal = 10` readiness gate in
`background_load_core.js` was a hard constraint: counted exactly 10
`BINData.increaseBackgroundState()` call sites in the original file (1 each for
`journalAbbrevs`, `urlSpecificAdjusterList`, `publisherAddressList`, `schemata`,
`displayOptions`, plus 1 for `charTable` itself + 4 more nested inside it for
`generalOptions`/`redirectionSchemeFormatStrings`/`redirectionSchemes`/
`citationFormats`) — all 10 preserved at the same logical completion points, now inside
`.then()` callbacks instead of `onreadystatechange` handlers. A failed fetch/parse is
caught and logged without calling `increaseBackgroundState`, matching the original's
silent non-completion on a non-200 XHR response (`BINData.isReady()` never becomes true
for that resource, same failure mode as before — these are all local, bundled files that
shouldn't fail to load in normal operation).

Also found, while auditing for other `XMLHttpRequest` usage: a third, unrelated call
site in `background_interaction.js`'s `validateCitationDownload()` (checklist item 18,
not yet addressed — separate self-contained feature).

### `6ac1ed3` — Replace chrome.tabs.executeScript with chrome.scripting.executeScript; wire background_interaction.js into the service worker — *(`[MV3]`)*
Addresses checklist item 17. `injectScript()` is the very first step in the extraction
flow (injects the meta-extractor into the target tab) — everything downstream, including
item 15's `importScripts`-based site-adjuster loading, was unreachable through the real
popup flow until this was fixed, since `chrome.tabs.executeScript` doesn't exist under
MV3. `chrome.scripting.executeScript()`'s result array holds `{result, frameId,
documentId}` objects rather than the old API's raw per-frame values, so that gets
unwrapped inside `injectScript()` itself (`results.map(r => r.result)`) — callers,
including `loadSiteAdjusters()`'s `arr[0]`, needed no changes.

Checked whether `onError` (accepted as a parameter, never actually invoked — failures
just get `console.error`'d) was a bug specific to this function before leaving it as-is:
`sendMsg()` elsewhere in the same file has the identical shape, confirming it's a
consistent pattern across the file rather than an isolated oversight. No new call to
`onError` was introduced.

`background_interaction.js` is now in `service-worker.js`'s `importScripts` (completing
checklist item 8 — all six original MV2 `background.scripts` entries are wired in).
Items 16 (`chrome.browserAction.openPopup`, only reached via the Alt+W/Alt+Q shortcuts)
and 18 (`XMLHttpRequest` in `validateCitationDownload`, only reached via a specific
dynamic-download retry path) remain unfixed inside this now-live file — judged safe to
leave for now since neither is on the path of a basic extraction, but worth remembering
this file isn't fully clean yet.

Also had to fix the diagnostic self-check added for this file in `service-worker.js`:
`BINInteraction`'s IIFE has no `return` statement (unlike the other `BIN*` modules, it
runs purely for its listener-registration side effects), so `typeof BINInteraction ===
'object'` would have wrongly read as a load failure. Checks
`chrome.runtime.onMessage.hasListeners()` instead.

**Verified in Chrome**: service worker registers cleanly, all self-checks pass. Not yet
verified: an actual extraction on a real site through the popup UI.

### `691b3e4` + `5d6d59b` — Preload all site-adjuster scripts statically instead of dynamic importScripts() — *(`[MV3]`)*
Supersedes the `c3a55c7` design (checklist item 15's row now documents the full story).
Testing `c3a55c7` end-to-end against a real page (github.com) surfaced the actual finding
behind this pivot: dynamic `importScripts()` of a new file after service worker startup
fails — `NetworkError: Failed to execute 'importScripts' ... failed to load` — for the
matched prefselector *and* preformatter script. Isolated in the service worker console,
step by step: same failure for a completely flat call with zero async nesting (ruling out
"too deep in a promise chain" as the cause); same failure for a trivial one-line test
file at the extension root (ruling out anything specific to the prefselector files or
their directory). Conclusion: dynamic `importScripts()` of any new file just doesn't work
here, contrary to Chrome's own documentation that extension service workers can call it
"at any time" — an assumption stated confidently and wrongly in the `c3a55c7` log entry.

Static `importScripts()` — the list at the top of `service-worker.js` — does work, since
that's how the other 7 background files already load successfully. So instead of
fetching a script on demand, all 156 site-adjuster scripts now load statically at
startup. This only works because every one of the 156 files declares the *exact same*
shared global (`var BINPrefselector = ...` / `var BINPreformatter = ...`) — verified
programmatically before proceeding: 76/76 prefselector files and 80/80 preformatter
files match with zero exceptions, and no other top-level declarations exist in any of
them. Loading them all under the shared name at once would have each subsequent file
silently clobber the previous one's global, so `691b3e4`'s companion commit `5d6d59b`
mechanically renames each file's declaration to a unique name
(`BINPrefselector_<name>`/`BINPreformatter_<name>`) via `rename_adjuster_globals.py`,
which also generates `background/adjuster_scripts_manifest.js` (the literal list of all
156 paths, `importScripts`'d via `importScripts(...BIN_ADJUSTER_SCRIPTS)`). Combined size
of all 156 files: 664K — a non-issue at startup.

`loadAdjusterScripts()` changes from "fetch a script by path" to "look up the
already-loaded global by name" (`self["BINPrefselector_" + name]`), assigning the match
into the shared `BINPrefselector`/`BINPreformatter` bindings the rest of the codebase
already reads from — nothing downstream of that selection needed to change.
`loadSiteAdjusters()`'s call site simplifies too, since there's no path to construct any
more, just the two names to pass through.

Split into two commits deliberately for review: `691b3e4` holds the actual design (the
generator script, the generated manifest, and the two real logic changes in
`service-worker.js`/`background_interaction.js`); `5d6d59b` holds the 156 purely
mechanical one-line renames (exactly 156 insertions/156 deletions, one line per file, no
other content touched), reviewable by re-running `rename_adjuster_globals.py` and
diffing rather than reading line-by-line.

**Verified in Chrome**: reloaded, revisited the same github.com page that originally
surfaced the dynamic-`importScripts()` failure, re-triggered extraction — clean, no
errors, popup produced actual bibliographic data instead of getting stuck on "loading
page...". This is the first successful end-to-end extraction since the MV3 migration
began, confirming checklist items 8, 9, 11, 15, and 17 all work together correctly, not
just individually. Follow-up spot checks against a few journal-article pages also worked.

### `07833f8` — Replace chrome.browserAction.openPopup with chrome.action.openPopup — *(`[MV3]`)*
Addresses checklist item 16. Two call sites in the Alt+W/Alt+Q auto-copy/auto-download
command handler. `chrome.action.openPopup()` is promise-based rather than
callback-based; converted 1:1 (`.then()` for the old success branch, `.catch()` for the
old `chrome.runtime.lastError` branch) rather than collapsed into something shorter,
even though both branches were — and still are — a no-op either way, so the diff stays
structurally parallel to the original and easy to verify by inspection.

**Manual test surfaced an unrelated environmental issue, not a code defect.**
`chrome://extensions/shortcuts` showed Alt+W/Alt+Q as "Not set" despite the manifest's
`suggested_key` — Chrome silently skips auto-binding a suggested shortcut on conflict,
leaving it unassigned until a user manually sets it there; nothing in the extension can
fix that from the manifest side. Manually assigning them there made both work
immediately, confirming this commit's `chrome.action.openPopup()` code is correct.
Separately, Alt+C (`_execute_action`, handled entirely by Chrome — `background_interaction.js`
has no listener for it and no code touched in this whole migration affects that path) was
shown as bound but didn't fire, until re-entering the identical binding through the same
shortcuts UI, after which it worked reliably across reload and full reinstall. Read as
stale Chrome-internal shortcut-registration state from repeated unpacked-extension
reloads during development, unrelated to any source change — noted here so a future
reviewer hitting the same symptom doesn't mistake it for a regression.

### `489a25e` — Replace XMLHttpRequest with fetch() in validateCitationDownload() — *(`[MV3]`)*
Addresses checklist item 18 — the last MV3-blocking API in `background_interaction.js`.
This is the fallback path that retries a citation download directly from the background
context (bypassing the tab) when the content script's own attempt reports status `-2`.

Behavior preserved: `withCredentials` → `credentials:'include'`; XHR's `.timeout`
(which, on expiry, silently fell through to this function's own non-200 branch — there
was never an explicit `ontimeout` handler) → `AbortController`+`setTimeout`, landing on
the same `parseMetaData(null, metaData)` outcome via `.catch()`, and only started for a
positive timeout value, matching XHR's own "0/unset means no timeout" default;
`.responseText.slice(0,200000)` → `response.text()` then the same slice; the exact
`status === 200` check kept (not an `.ok`/2xx-range check); request body sent only when
non-empty, same condition as before.

Found and deliberately *not* fixed: the second header-setting line sets `Content-Type`
a second time rather than `Cookie`, despite its variable name and comment — reads as a
pre-existing copy/paste bug. Left as-is because `Cookie` is a forbidden header name
blocked from script-based setting regardless (true for both `XHR.setRequestHeader` and
fetch's `Headers`), so this line never actually set a cookie either way — correcting the
header name now would be a genuine first-time behavior change riding along on what's
meant to be a platform migration, not a bugfix pass.

**Manually verified in Chrome, both branches.** Traced which real site exercises the
`-2` path: `extractors/bib_meta.js`'s citation-download XHR (a content script, runs in
the tab — fine as-is under MV3, not migrated) sets `-2` on a `status === 0` response,
and the manifest's `optional_host_permissions` + a dedicated `springer.js`
prefselector/preformatter confirm this whole mechanism exists for Nature/Springer's
citation export endpoint (`citation-needed.springer.com`). Tested against a real Nature
article (`nature.com/articles/s41566-024-01499-8`):
- **Before granting the optional host permission**: the background `fetch()` was
  CORS-blocked (`No 'Access-Control-Allow-Origin' header...`, logged by Chrome — expected,
  not a bug), caught cleanly by `.catch()`, landed on `parseMetaData(null, metaData)`,
  and surfaced through the popup's pre-existing "Dynamic citation: Failed!" +
  retry/allow UI exactly as designed (this mechanism exists specifically to prompt for
  that permission on this exact failure).
- **After granting it** (via the popup's "allow" prompt → Chrome's native permission
  dialog): the retry `fetch()` succeeded with real data, popup showed "Successful dynamic
  citation" — confirming `credentials: 'include'`, headers, and response handling all
  work correctly.

This closes out the full breaking-changes checklist except item 10 (module-state
persistence, still open) — everything else is either done or was already audited clean,
and every item touching real runtime behavior (not just an audit) has now been manually
verified in Chrome against a real site.

### `1d46fb5` — Persist optionPageId/lastWorkingTabId across service worker restarts — *(`[MV3]`)*
Addresses checklist item 10, the last open item. `optionPageId`/`lastWorkingTabId` now
persist to `chrome.storage.session` (cleared on browser close, unlike `.local` —
appropriate for this ephemeral, per-session tab bookkeeping; already covered by the
existing `storage` permission). The two `var`s stay the synchronous, authoritative
in-memory copy for the service worker's current lifetime — everything that reads them
is unchanged. The only new requirement: the three functions that read/write them
(`updateTab`, `resetTabMemory`, `openOptionPage`) now wait on a startup rehydration
promise (`tabMemoryReady`) first, since there's no guarantee it resolves before a
listener that just woke the service worker up runs.

Also fixed a related gap found while designing this: `openOptionPage()` dynamically
registers a `chrome.tabs.onActivated` listener (`resetTabMemory`) whenever an
option-page tab is open, but that registration doesn't itself survive a restart the way
the persisted variables now do. Re-added on startup whenever restored state says an
option page tab is still open, preserving the invariant that this listener is active
exactly when `optionPageId` is non-null.

The other four module-level vars in this file (`parsedData`, `allowAutoCopy`,
`allowAutoDownload`, `parsedDataContainer`) are deliberately left as plain,
non-persisted state, per the lean already recorded above: the worst case of losing them
on a restart is a harmless re-extraction or a momentarily-stale cache, not a silently
broken feature.

**Manually tested via `chrome://serviceworker-internals`** — force-terminated the
service worker while the options page was open, closed the options tab, confirmed
`backNavigation` correctly switched focus back to the original working tab. (First
attempt at testing this surfaced the unrelated `chrome.extension.getURL` bug below —
`openOptionPage()` couldn't even open the options page until that was fixed.)

### `72670bf` — Fix chrome.extension.getURL -> chrome.runtime.getURL in openOptionPage() — *(`[MV3]`)*
Corrects checklist item 14. Attempting to manually test `1d46fb5`'s persistence fix (by
actually clicking "Global Options→" in the popup, the trigger for `openOptionPage()`)
surfaced that it does nothing — no new tab, no visible error in the popup. The service
worker console showed why: `TypeError: chrome.extension.getURL is not a function`. This
line was already flagged in item 14's original audit, but that audit concluded it was
"not an MV3 blocker, just a deprecated alias" — reasoning by analogy to
`chrome.runtime.getURL` rather than actually testing it. `chrome.extension` is
unavailable in a service worker outright, not merely deprecated. Fixed; repo-wide grep
confirmed it was the only `chrome.extension.*` call site in the whole Chrome build.

### Final deprecated-API sweep — no commit, verification only
With the full checklist otherwise done, re-ran a comprehensive grep across all 174 `.js`
files in the Chrome build (not just the background files this migration touched) for
every deprecated/unavailable-in-a-service-worker pattern found so far:
`chrome.extension.*`, `chrome.browserAction`, `chrome.tabs.executeScript`,
`XMLHttpRequest`, `eval`/`new Function`, `chrome.webRequest`. Every remaining hit is
either an explanatory comment left by this migration, harmless dead commented-out code,
or `extractors/bib_meta.js`'s legitimate content-script `XMLHttpRequest` usage (runs in
the tab with a normal page context, never in scope for migration). Also specifically
checked `popup/*.js` and `description.js` — never audited the way the background files
were — and found nothing. Prompted by the `chrome.extension.getURL` miss above: that bug
survived an earlier "looks fine by analogy" audit, so this sweep re-checked everything
directly rather than trusting the earlier per-file audits' conclusions at face value.

<!-- Add new entries above this line, most recent last. -->

---

## Outstanding work / open design decisions

The full breaking-changes checklist (18/18 items) is now done, manually verified in
Chrome where the item touches real runtime behavior, and a final repo-wide sweep for
every deprecated pattern found along the way came back clean. What's left is breadth,
not known bugs:

- **Set up the per-site manual test matrix** — deliberately deferred until core
  functionality was solid, which it now is. ~64 site-specific adjusters
  (`nameResources/urlSpecificAdjusterList.json`); only a handful have been spot-checked
  so far (github.com, a Nature article, a few journal pages).
- **No systematic audit yet of secondary features** beyond the extraction/download/
  options-page-navigation paths this migration exercised directly — e.g. redirection
  schemes, citation format customization, bibkey formatting, PDF fallback. These run
  through the same now-migrated code paths, so no specific reason to expect problems,
  but they haven't been individually exercised the way extraction and dynamic download
  were.
