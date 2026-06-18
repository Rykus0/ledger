<script>
  import { createEventDispatcher } from 'svelte';
  import Button from './Button.svelte';
  import Select from './Select.svelte';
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
      {#if field.type === 'select'}
        <Select
          label={field.label}
          options={field.options}
          id={field.name}
          name={field.name}
          required={field.required}
        />
      {:else}
        <label for={field.name}>{field.label}</label>
        <input
          id={field.name}
          name={field.name}
          type={field.type}
          required={field.required}
        />
      {/if}
    </div>
  {/each}

  <footer class="form-actions">
    <Button type="submit" prominence="primary">Confirm</Button>
    <Button type="button" prominence="secondary" on:click={handleCancel}
      >Cancel</Button
    >
  </footer>
</form>

<style>
  .bulk-form {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    padding: var(--s4);

    position: absolute;
    top: 100%;
    right: 0;
    z-index: 1000;

    background: var(--paper);
    border: 1px solid var(--ink-muted);
    box-shadow: -5px 5px 10px var(--ink-muted);
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--s2);
  }
</style>
