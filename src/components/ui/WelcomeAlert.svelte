<script>
  import Alert from './Alert.svelte';
  import { view } from '../../stores/nav.js';
</script>

<div class="welcome">
  <Alert title="Welcome to Ledger">
    <p>
      Ledger turns your bank’s CSV exports into a private spending dashboard.
      You can browse, categorize, chart and compare your transactions, and your
      data stays in this browser.
    </p>
    <p>
      To get started, download a CSV export from your bank, then
      {#if $view === 'uploads'}
        drop it into the box below or choose Browse.
      {:else}
        import it on the <a href="#uploads">Data / Uploads page</a>.
      {/if}
      Already have a Ledger backup? You can restore it
      {$view === 'uploads' ? 'under Backup & Restore' : 'there too'}.
    </p>
  </Alert>
</div>
