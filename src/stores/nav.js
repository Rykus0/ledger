import { writable } from 'svelte/store';

// Possible values: 'dashboard' | 'transactions' | 'categories' | 'merchants' | 'uploads' | 'recurring' | 'compare'
export const view = writable('dashboard');

export function navigate(v) {
  view.set(v);
}
