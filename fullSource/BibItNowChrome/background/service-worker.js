// background/service-worker.js

console.log('Pulse heartbeat just to check logging works.');


// Keep the worker as a classic worker (no "type": "module") so we can use importScripts.
importScripts(
  './background_url.js',
  './background_load.js',
  './background_resources.js'
);

// Tiny self-checks so you can confirm everything loaded.
chrome.runtime.onInstalled.addListener(() => {
  console.log('[SW] BINURLMatcher loaded?', typeof BINURLMatcher === 'object');
  console.log('[SW] BINData loaded?', typeof BINData === 'object');
  console.log('[SW] BINResources loaded?', typeof BINResources === 'object');
});
