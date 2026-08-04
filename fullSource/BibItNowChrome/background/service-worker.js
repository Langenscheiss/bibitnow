// background/service-worker.js

console.log('Pulse heartbeat just to check logging works.');


// Keep the worker as a classic worker (no "type": "module") so we can use importScripts.
importScripts(
  './background_url.js',
  './background_load_core.js',
  './background_load_resources.js',
  './background_resources.js',
  './parser/background_schema.js',
  './parser/background_parse_bib.js'
);

// Tiny self-checks so you can confirm everything loaded.
chrome.runtime.onInstalled.addListener(() => {
  console.log('[SW] BINURLMatcher loaded?', typeof BINURLMatcher === 'object');
  console.log('[SW] BINData loaded?', typeof BINData === 'object');
  console.log('[SW] BINResources loaded?', typeof BINResources === 'object');
  console.log('[SW] BINSchema loaded?', typeof BINSchema === 'object');
  console.log('[SW] BINParser loaded?', typeof BINParser === 'object');
});
