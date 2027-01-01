<script>
  import { createEventDispatcher, tick } from 'svelte';
  import {
    topLevelCategories,
    subcategories,
    addCategory,
  } from '../../stores/data.js';
  import Combobox from './Combobox.svelte';

  export let value = null;
  export let label = 'Category';
  export let noneLabel = '';
  export let id;

  const dispatch = createEventDispatcher();
  let mode = null;
  let name = '';
  let parentId = null;
  let error = '';
  let creating = false;
  let nameInput;
  $: specialOptions = [
    { id: 'new-category', name: 'New category…' },
    ...$topLevelCategories.map((category) => ({
      id: `new-subcategory-${category.id}`,
      name: 'New subcategory…',
      parentId: category.id,
    })),
  ];

  function change(next) {
    value = next;
    dispatch('change', next);
  }

  async function createCategory() {
    const trimmed = name.trim();
    if (!trimmed) return;
    error = '';
    creating = true;
    try {
      await addCategory(trimmed);
      mode = 'subcategory';
      name = '';
      parentId =
        $topLevelCategories.find((category) => category.name === trimmed)?.id ??
        null;
    } catch (createError) {
      error = createError.message;
    } finally {
      creating = false;
    }
  }

  async function chooseSpecial(optionId) {
    mode = null;
    if (optionId === 'new-category') mode = 'category';
    if (optionId.startsWith('new-subcategory-')) {
      mode = 'subcategory';
      parentId = Number.parseInt(optionId.replace('new-subcategory-', ''), 10);
    }
    name = '';
    if (optionId === 'new-category') parentId = null;
    error = '';
    await tick();
    nameInput?.focus();
  }

  async function createSubcategory() {
    const trimmed = name.trim();
    if (!trimmed || parentId === null) return;
    error = '';
    creating = true;
    try {
      const id = await addCategory(trimmed, undefined, parentId);
      mode = null;
      name = '';
      change(id);
    } catch (createError) {
      error = createError.message;
    } finally {
      creating = false;
    }
  }
</script>

<div class="category-picker">
  <Combobox
    {id}
    {label}
    {noneLabel}
    items={$subcategories}
    groups={$topLevelCategories}
    {value}
    {specialOptions}
    on:change={(event) => change(event.detail)}
    on:special={(event) => chooseSpecial(event.detail)}
  />

  {#if mode}
    <form
      class="category-create-form"
      on:submit|preventDefault={mode === 'category'
        ? createCategory
        : createSubcategory}
    >
      <input
        bind:this={nameInput}
        bind:value={name}
        aria-label={mode === 'category'
          ? 'New category name'
          : 'New subcategory name'}
        placeholder={mode === 'category'
          ? 'New category name'
          : 'New subcategory name'}
        required
      />
      <button
        type="submit"
        class="primary create-category-button"
        disabled={creating}
      >
        {#if creating}
          <span class="spinner" aria-label="Loading"></span>
        {:else}
          Add
        {/if}
      </button>
      <button type="button" disabled={creating} on:click={() => (mode = null)}
        >Cancel</button
      >
    </form>
  {/if}

  {#if error}
    <p class="debit" role="alert">{error}</p>
  {/if}
</div>
