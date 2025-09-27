// background/service-worker.js

console.log('Pulse heartbeat just to check logging works.');

// Keep the worker as a classic worker (no "type": "module") so we can use importScripts.
importScripts(
  './background_url.js' // defines BINURLMatcher and related helpers
);

// Simple sanity check so you can confirm the worker loaded and stayed responsive.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install' || reason === 'update') {
    console.log('BibItNow! service worker active; URL matcher loaded:', typeof BINURLMatcher === 'object');
  }
});


