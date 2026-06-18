<script>
  import { createEventDispatcher } from 'svelte';
  export let action;

  const dispatch = createEventDispatcher();

  function handleCancel() {
    dispatch('cancel');
  }
</script>

<form class="bulk-form" on:submit={action.handler}>
  <header>
    <h2>{action.form.title}</h2>
  </header>

  {#each action.form.fields as field (field.name)}
    <div class="form-group">
      <label for={field.name}>{field.label}</label>
      <svelte:element
        this={field.type === 'select' ? 'select' : 'input'}
        id={field.name}
        name={field.name}
        type={field.type !== 'select' ? field.type : undefined}
        required={field.required}
      >
        {#if field.type === 'select'}
          {#each field.options as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        {/if}
      </svelte:element>
    </div>
  {/each}

  <footer class="form-actions">
    <button type="submit">Confirm</button>
    <button type="button" on:click={handleCancel}>Cancel</button>
  </footer>
</form>
