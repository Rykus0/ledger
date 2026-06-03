/**
 * reset-database.js
 * -----------
 * This is a browser-side operation (IndexedDB lives in the browser).
 * Run this script from the browser console, or open the app and call
 * window.__ledger_reset() after importing the store.
 *
 * Alternatively, open DevTools → Application → IndexedDB → ledger → Delete database.
 *
 * This file documents that pattern and provides a helper snippet.
 */
console.log(`
To reset the Ledger database:
  1. Open the app in Chrome/Firefox
  2. Open DevTools (F12) → Application tab → IndexedDB → ledger
  3. Right-click "ledger" → Delete database
  4. Reload the page

Or paste this in the browser console:
  indexedDB.deleteDatabase('ledger'); location.reload();
`);
