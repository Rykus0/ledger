<script>
  import Alert from './Alert.svelte';
  import { dismissAlert } from '../../stores/data.js';

  export let alert;
</script>

<Alert variant="warning" title={alert.title}>
  <p>{alert.message}</p>
  <div class="alert-actions">
    {#each alert.actions as action (action.label)}
      <button class="primary" on:click={action.handler}>{action.label}</button>
    {/each}
    <button class="link" on:click={() => dismissAlert(alert.key)}
      >Dismiss</button
    >
  </div>
</Alert>
