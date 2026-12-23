<script>
  import { summary } from '../../stores/data.js';
  import { usd } from '../../lib/format.js';
</script>

<header class="bar">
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
