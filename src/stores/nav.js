import { writable, get } from 'svelte/store';

// Each view has a URL hash, so the browser's back and forward buttons work
const VIEWS = new Set([
  'dashboard',
  'transactions',
  'categories',
  'merchants',
  'uploads',
  'recurring',
  'compare',
]);

const fromHash = () => {
  const name = globalThis.location?.hash.slice(1);
  return VIEWS.has(name) ? name : 'dashboard';
};

export const view = writable(fromHash());

/** Filters saved with the history entry just returned to, if it had any. */
export const restored = writable(null);

export function navigate(v, filters = null) {
  if (v === get(view)) return;
  globalThis.history?.pushState({ filters }, '', `#${v}`);
  view.set(v);
}

/** Remember filters on the current entry, so returning to it restores them. */
export function saveState(filters) {
  globalThis.history?.replaceState({ filters }, '');
}

globalThis.addEventListener?.('popstate', (event) => {
  view.set(fromHash());
  restored.set(event.state?.filters ?? null);
});
