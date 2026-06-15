import { writable } from 'svelte/store';

// Possible values: 'dashboard' | 'transactions' | 'categories' | 'uploads' | 'recurring'
export const view = writable('dashboard');

export function navigate(v) {
  view.set(v);
}
