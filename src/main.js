import { followSystemTheme } from './lib/theme.js';
import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';

const app = mount(App, { target: document.getElementById('app') });
export default app;

followSystemTheme();
