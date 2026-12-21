<script>
  import { actions } from '../../lib/bulkActions.js';
  import BulkActionForm from './BulkActionForm.svelte';
  import Select from './Select.svelte';

  // Declare showBulkForm as a reactive statement
  const noBulkAction = -1;
  let currentBulkAction = noBulkAction;

  $: actionOptions = $actions.map((action, index) => ({
    label: action.label,
    value: index,
  }));
</script>

<div class="bulk-actions">
  <Select
    label="Bulk Actions"
    options={actionOptions}
    bind:value={currentBulkAction}
    placeholderValue={noBulkAction}
  />

  {#if currentBulkAction !== noBulkAction}
    <BulkActionForm
      action={$actions[currentBulkAction]}
      on:cancel={() => {
        console.log('hi');
        currentBulkAction = noBulkAction;
      }}
    />
  {/if}
</div>

<style>
  .bulk-actions {
    position: relative;
  }
</style>
