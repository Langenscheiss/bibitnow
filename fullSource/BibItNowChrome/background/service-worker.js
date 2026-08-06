// background/service-worker.js

// Keep the worker as a classic worker (no "type": "module") so we can use importScripts.
importScripts(
  './background_url.js',
  './background_load_core.js',
  './background_load_resources.js',
  './background_resources.js',
  './parser/background_schema.js',
  './parser/background_parse_bib.js',
  './adjuster_scripts_manifest.js'
);

// All site-adjuster scripts (extractors/prefselectors/*.js, background/preformatters/*.js) are
// loaded statically here, up front -- dynamic importScripts() of a new file after this point does
// not work in this environment (confirmed empirically: fails with a NetworkError even for a
// trivial one-line file, despite Chrome's documentation saying extension service workers can call
// importScripts() "at any time"). Each file declares a uniquely-named global
// (BINPrefselector_<name>/BINPreformatter_<name> -- see rename_adjuster_globals.py) rather than the
// shared name every file's source uses, so loading all 156 at once here doesn't have later files
// clobber earlier ones. background_interaction.js's loadAdjusterScripts() selects the right pair by
// name once a site is matched.
importScripts(...BIN_ADJUSTER_SCRIPTS);

importScripts('./background_interaction.js');

// Tiny self-checks so you can confirm everything loaded.
chrome.runtime.onInstalled.addListener(() => {
  console.log('[SW] BINURLMatcher loaded?', typeof BINURLMatcher === 'object');
  console.log('[SW] BINData loaded?', typeof BINData === 'object');
  console.log('[SW] BINResources loaded?', typeof BINResources === 'object');
  console.log('[SW] BINSchema loaded?', typeof BINSchema === 'object');
  console.log('[SW] BINParser loaded?', typeof BINParser === 'object');
  // Verify every entry in BIN_ADJUSTER_SCRIPTS actually resolved to its expected global,
  // not just a same-count sample of two -- mirrors rename_adjuster_globals.py's own
  // name derivation (directory picks BINPrefselector_/BINPreformatter_, hyphens in the
  // filename become underscores). This is exactly the class of bug checklist item 15 in
  // MIGRATION.md found (the lookup key and the actual global silently never matching for
  // hyphenated names), so a full check here catches a repeat of it immediately on load
  // rather than only when a hyphenated site happens to get tested.
  const missingAdjusterGlobals = BIN_ADJUSTER_SCRIPTS.map((path) => {
    const [, kind, stem] = path.match(/\/(prefselectors|preformatters)\/([^/]+)\.js$/);
    const globalName = (kind === 'prefselectors' ? 'BINPrefselector_' : 'BINPreformatter_') + stem.replace(/-/g, '_');
    return typeof self[globalName] === 'object' ? null : globalName;
  }).filter(Boolean);
  console.log('[SW] adjuster globals resolved?',
    (BIN_ADJUSTER_SCRIPTS.length - missingAdjusterGlobals.length) + '/' + BIN_ADJUSTER_SCRIPTS.length,
    missingAdjusterGlobals.length ? { missing: missingAdjusterGlobals } : '(all present)');
  // BINInteraction's IIFE has no return statement (runs purely for its listener-registration
  // side effects), so checking typeof BINInteraction wouldn't be meaningful -- check that its
  // chrome.runtime.onMessage listener actually got registered instead.
  console.log('[SW] BINInteraction message listener registered?', chrome.runtime.onMessage.hasListeners());
});
