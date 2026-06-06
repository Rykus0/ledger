<script>
  import { actions } from '../../lib/bulkActions.js';
  import BulkActionForm from './BulkActionForm.svelte';

  // Declare showBulkForm as a reactive statement
  const noBulkAction = -1;
  let currentBulkAction = noBulkAction;
</script>

<div class="bulk-actions">
  <label for="bulk-action-select">Bulk actions:</label>
  <select
    id="bulk-action-select"
    bind:value={currentBulkAction}
    class="form-select"
  >
    <option value={noBulkAction}></option>

    {#each actions as action, index (action.label)}
      <option value={index}>{action.label}</option>
    {/each}
  </select>

  {#if currentBulkAction !== noBulkAction}
    <BulkActionForm action={actions[currentBulkAction]} />
  {/if}
</div>
