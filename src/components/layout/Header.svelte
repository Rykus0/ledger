<script>
  import { summary } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
</script>

<header>
  <h1>Ledger</h1>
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

<style>
  header {
    height: var(--header-h);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 var(--s5);
    border-bottom: 1px solid var(--rule);
    background: var(--paper-warm);
    flex-shrink: 0;
  }
  h1 {
    font-size: 1.4rem;
    letter-spacing: -0.02em;
  }
  .stats {
    display: flex;
    align-items: center;
    gap: var(--s3);
    font-size: 12px;
  }
  .sep {
    color: var(--rule);
  }
  .net {
    font-weight: 500;
  }
  .net.neg {
    color: var(--accent-debit);
  }
  .credit {
    color: var(--accent-credit);
  }
  .debit {
    color: var(--accent-debit);
  }
  .count {
    font-size: 11px;
  }
</style>
