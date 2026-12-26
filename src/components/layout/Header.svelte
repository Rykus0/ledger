<script>
  import { summary, hasActiveFilters } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';

  export let menuOpen = false;
  export let onToggle;
</script>

<header class="bar">
  <div class="brand">
    <button
      class="menu-btn"
      class:filtered={$hasActiveFilters}
      aria-expanded={menuOpen}
      aria-controls="sidebar"
      aria-label={$hasActiveFilters
        ? 'Menu and filters (filters on)'
        : 'Menu and filters'}
      on:click={onToggle}
    >
      ☰
    </button>
    <h1>Ledger</h1>
  </div>
  <div class="stats">
    <span class="credit">+{usd($summary.credits)}</span>
    <span class="sep">/</span>
    <span class="debit">−{usd($summary.debits)}</span>
    <span class="sep">/</span>
    <span class="net" class:neg={$summary.net < 0}>
      {$summary.net >= 0 ? '+' : ''}{usd($summary.net)}
    </span>
    <span class="count muted">({$summary.count} txns)</span>
  </div>
</header>
