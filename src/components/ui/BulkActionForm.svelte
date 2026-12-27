<script>
  import { createEventDispatcher } from 'svelte';
  import Button from './Button.svelte';
  import Select from './Select.svelte';
  import Combobox from './Combobox.svelte';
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
      {#if field.type === 'combobox'}
        <label for={field.name}>{field.label}</label>
        <Combobox
          id={field.name}
          label={field.label}
          name={field.name}
          items={field.items}
          create={field.create}
          required={field.required}
        />
      {:else if field.type === 'select'}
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
