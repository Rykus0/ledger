import { writable } from 'svelte/store';

// Possible values: 'dashboard' | 'transactions' | 'categories' | 'uploads'
export const view = writable('dashboard');

export function navigate(v) {
  view.set(v);
}
