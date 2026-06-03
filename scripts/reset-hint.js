/**
 * reset-hint.js
 *
 * This script reminds you how to clear the IndexedDB data
 * (since IndexedDB lives in the browser, not on disk).
 *
 * To wipe all data:
 *   1. Open the app in your browser
 *   2. Open DevTools (F12) → Console
 *   3. Paste and run:
 *
 *      import('/src/lib/database.js').then(m => m.clearAll()).then(() => console.log('Cleared!'))
 *
 * Or use the browser's DevTools → Application → IndexedDB → right-click "ledger" → Delete database
 */
console.log('─'.repeat(60));
console.log('Ledger — Reset instructions');
console.log('─'.repeat(60));
console.log('');
console.log('IndexedDB lives in the browser. To wipe all data:');
console.log('');
console.log('  Option A: Browser DevTools');
console.log('    F12 → Application → IndexedDB → "ledger" → Delete database');
console.log('');
console.log('  Option B: DevTools Console');
console.log("    const db = await indexedDB.open('ledger')");
console.log("    indexedDB.deleteDatabase('ledger')");
console.log('');
