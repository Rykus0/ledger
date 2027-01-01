<script>
  import { onMount, tick } from 'svelte';
  import { view } from './stores/nav.js';
  import {
    loadAll,
    loaded,
    transactions,
    drill,
    alerts,
  } from './stores/data.js';

  import Header from './components/layout/Header.svelte';
  import Sidebar from './components/layout/Sidebar.svelte';
  import DrillDown from './components/ui/DrillDown.svelte';
  import WelcomeAlert from './components/ui/WelcomeAlert.svelte';
  import ErrorAlert from './components/ui/ErrorAlert.svelte';

  import Dashboard from './components/views/Dashboard.svelte';
  import Transactions from './components/views/Transactions.svelte';
  import Categories from './components/views/Categories.svelte';
  import Merchants from './components/views/Merchants.svelte';
  import Uploads from './components/views/Uploads.svelte';
  import Recurring from './components/views/Recurring.svelte';
  import Compare from './components/views/Compare.svelte';

  // Below this width the sidebar is a drawer; keep in step with app.css
  const narrow = '(max-width: 899px)';
  let menuOpen = false;

  // Back and forward change the page underneath, so close the dialog with it
  $: closeOnNavigate($view);
  function closeOnNavigate(current) {
    if (current) {
      menuOpen = false;
      drill.set(null);
    }
  }

  async function toggleMenu() {
    menuOpen = !menuOpen;
    await tick();
    const target = menuOpen ? '#sidebar button' : '.menu-btn';
    document.querySelector(target)?.focus();
  }

  function closeMenu() {
    menuOpen = false;
  }

  function onKeydown(event) {
    if (menuOpen && event.key === 'Escape') toggleMenu();
  }

  onMount(() => {
    loadAll().catch(() => {});
    // Widening the window turns the drawer back into a fixed sidebar
    const query = globalThis.matchMedia(narrow);
    query.addEventListener('change', closeMenu);
    return () => query.removeEventListener('change', closeMenu);
  });
</script>

<svelte:window on:keydown={onKeydown} />

<Header {menuOpen} onToggle={toggleMenu} />

<div class="shell">
  <Sidebar open={menuOpen} />
  {#if menuOpen}
    <button class="backdrop" aria-label="Close menu" on:click={toggleMenu}
    ></button>
  {/if}
  <main class="content" inert={menuOpen}>
    {#each $alerts as alert (alert.key)}
      <ErrorAlert {alert} />
    {/each}
    {#if $loaded && $transactions.length === 0}
      <WelcomeAlert />
    {/if}
    {#if $view === 'dashboard'}
      <Dashboard />
    {:else if $view === 'transactions'}
      <Transactions />
    {:else if $view === 'categories'}
      <Categories />
    {:else if $view === 'merchants'}
      <Merchants />
    {:else if $view === 'uploads'}
      <Uploads />
    {:else if $view === 'recurring'}
      <Recurring />
    {:else if $view === 'compare'}
      <Compare />
    {/if}
  </main>
</div>

{#if $drill}
  {#key $drill}
    <DrillDown target={$drill} />
  {/key}
{/if}
