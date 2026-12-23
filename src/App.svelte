<script>
  import { onMount } from 'svelte';
  import { view } from './stores/nav.js';
  import { loadAll } from './stores/data.js';

  import Header from './components/layout/Header.svelte';
  import Sidebar from './components/layout/Sidebar.svelte';

  import Dashboard from './components/views/Dashboard.svelte';
  import Transactions from './components/views/Transactions.svelte';
  import Categories from './components/views/Categories.svelte';
  import Merchants from './components/views/Merchants.svelte';
  import Uploads from './components/views/Uploads.svelte';
  import Recurring from './components/views/Recurring.svelte';
  import Compare from './components/views/Compare.svelte';

  onMount(() => loadAll());
</script>

<Header />

<div class="shell">
  <Sidebar />
  <main class="content">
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

<style>
  .shell {
    flex: 1;
    display: flex;
    overflow: hidden;
  }
  .content {
    flex: 1;
    overflow-y: auto;
    padding: var(--s5);
  }
</style>
