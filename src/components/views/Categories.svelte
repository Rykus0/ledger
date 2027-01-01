<script>
  import {
    topLevelCategories,
    subcategories,
    categories,
    effectiveTags,
    reportTxs,
    merchants,
    directTags,
    addCategory,
    removeCategory,
    updateCategory,
    drillDown,
  } from '../../stores/data.js';
  import { usd, generateRandomColor } from '../../lib/format.js';
  import Button from '../ui/Button.svelte';
  import SpendingByCategory from '../charts/SpendingByCategory.svelte';

  let categoryName = '';
  let categoryColor = generateRandomColor();
  let subcategoryColor = generateRandomColor();
  let subcategoryNames = {};
  let editingId = null;
  let editName = '';
  let editColor = '';
  let editParentId = null;
  let draggedSubcategoryId = null;
  let dragOverCategoryId = null;
  let selectedCategoryId = null;
  let selectedCategoryName = '';

  async function createCategory() {
    if (!categoryName.trim()) return;
    await addCategory(categoryName.trim(), categoryColor);
    categoryName = '';
    categoryColor = generateRandomColor();
  }

  async function createSubcategory(parentId) {
    const name = subcategoryNames[parentId]?.trim();
    if (!name) return;
    await addCategory(name, subcategoryColor, parentId);
    subcategoryNames[parentId] = '';
    subcategoryColor = generateRandomColor();
  }

  function setSubcategoryName(parentId, event) {
    subcategoryNames = {
      ...subcategoryNames,
      [parentId]: event.target.value,
    };
  }

  function startDrag(event, subcategoryId) {
    draggedSubcategoryId = subcategoryId;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(subcategoryId));
  }

  function enterDropZone(event, parentId) {
    event.preventDefault();
    if (
      draggedSubcategoryId !== null &&
      $subcategories.find((candidate) => candidate.id === draggedSubcategoryId)
        ?.parentId !== parentId
    ) {
      dragOverCategoryId = parentId;
    }
  }

  function leaveDropZone(event, parentId) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (dragOverCategoryId === parentId) dragOverCategoryId = null;
  }

  async function moveSubcategory(event, parentId) {
    event.preventDefault();
    const subcategoryId =
      draggedSubcategoryId ??
      Number.parseInt(event.dataTransfer.getData('text/plain'), 10);
    const subcategory = $subcategories.find(
      (candidate) => candidate.id === subcategoryId
    );
    draggedSubcategoryId = null;
    dragOverCategoryId = null;
    if (!subcategory || subcategory.parentId === parentId) return;
    await updateCategory(
      subcategory.id,
      subcategory.name,
      subcategory.color,
      parentId
    );
  }

  async function saveCategory() {
    if (!editingId || !editName.trim()) return;
    await updateCategory(editingId, editName.trim(), editColor, editParentId);
    editingId = null;
  }

  function startEdit(category) {
    editingId = category.id;
    editName = category.name;
    editColor = category.color;
    editParentId = category.parentId ?? null;
  }

  async function confirmRemove(category) {
    const childIds = $subcategories
      .filter((candidate) => candidate.parentId === category.id)
      .map((candidate) => candidate.id);
    const ids =
      category.parentId == null
        ? new Set([category.id, ...childIds])
        : new Set([category.id]);
    const tagged = $directTags.filter((tag) => ids.has(tag.categoryId)).length;
    const linked = $merchants.filter((merchant) =>
      ids.has(merchant.categoryId)
    ).length;
    const detail =
      category.parentId == null
        ? ` It also deletes ${childIds.length} subcategory/subcategories.`
        : '';
    const message = `Delete "${category.name}"? This can't be undone.${detail} It is set directly on ${tagged} transaction(s) and assigned to ${linked} merchant(s).`;
    if (confirm(message)) await removeCategory(category.id);
  }

  function spendForCategory(catId, tags, txs) {
    const taggedIds = new Set(
      tags.filter((tag) => tag.categoryId === catId).map((tag) => tag.txId)
    );
    return txs
      .filter((tx) => taggedIds.has(tx.id) && tx.type === 'DEBIT')
      .reduce((sum, tx) => sum + tx.amount, 0);
  }
</script>

<div class="categories">
  <h2>Categories</h2>

  <form class="create-form" on:submit|preventDefault={createCategory}>
    <input
      bind:value={categoryName}
      placeholder="Category name…"
      class="name-input"
      required
    />
    <label class="color-wrap">
      <input type="color" bind:value={categoryColor} />
      <span class="muted">Color</span>
    </label>
    <button type="submit" class="primary">Add Category</button>
  </form>

  <div class="layout">
    <div class="chart">
      <h3>
        By Category
        {#if selectedCategoryId !== null}
          &gt;
          <button
            class="link chart-category-button"
            aria-label="Back to all categories"
            on:click={() => (selectedCategoryId = null)}
          >
            {selectedCategoryName}<span
              class="chart-clear-icon"
              aria-hidden="true">×</span
            >
          </button>
        {/if}
      </h3>
      <SpendingByCategory
        txs={$reportTxs}
        cats={$categories}
        tags={$effectiveTags}
        bind:selectedCategoryId
        bind:selectedCategoryName
      />
    </div>

    <div class="cat-list">
      {#each $topLevelCategories as category (category.id)}
        <div
          class="category-group"
          class:drag-target={dragOverCategoryId === category.id}
          role="region"
          aria-label="{category.name} subcategories"
          on:dragover={(event) => enterDropZone(event, category.id)}
          on:dragleave={(event) => leaveDropZone(event, category.id)}
          on:drop={(event) => moveSubcategory(event, category.id)}
        >
          {#if dragOverCategoryId === category.id}
            <div class="drop-zone" aria-hidden="true">
              Drop subcategory here
            </div>
          {/if}
          {#if editingId === category.id}
            <form
              class="cat-row edit-mode"
              on:submit|preventDefault={saveCategory}
            >
              <input
                bind:value={editName}
                aria-label="Category name"
                required
                on:keydown={(event) => {
                  if (event.key === 'Escape') editingId = null;
                }}
              />
              <input type="color" bind:value={editColor} />
              <Button type="submit" prominence="primary">Save</Button>
              <Button on:click={() => (editingId = null)}>Cancel</Button>
            </form>
          {:else}
            <div class="cat-row card-row category-header">
              <span class="swatch" style="background:{category.color}"></span>
              <div class="card-main">
                <strong>{category.name}</strong>
              </div>
              <div class="card-actions">
                <Button on:click={() => startEdit(category)}>Edit</Button>
                <Button
                  prominence="urgent"
                  on:click={() => confirmRemove(category)}>Delete</Button
                >
              </div>
            </div>
          {/if}

          <form
            class="subcategory-add"
            on:submit|preventDefault={() => createSubcategory(category.id)}
          >
            <input
              value={subcategoryNames[category.id] ?? ''}
              placeholder="New subcategory…"
              aria-label="New subcategory for {category.name}"
              class="name-input"
              required
              on:input={(event) => setSubcategoryName(category.id, event)}
            />
            <label class="color-wrap">
              <input type="color" bind:value={subcategoryColor} />
              <span class="muted">Color</span>
            </label>
            <button type="submit" class="primary">Add</button>
          </form>

          <div class="subcategory-list">
            {#each $subcategories
              .filter((item) => item.parentId === category.id)
              .toSorted( (a, b) => a.name.localeCompare(b.name) ) as subcategory (subcategory.id)}
              {#if editingId === subcategory.id}
                <form
                  class="cat-row edit-mode subcategory-row"
                  on:submit|preventDefault={saveCategory}
                >
                  <input
                    bind:value={editName}
                    aria-label="Subcategory name"
                    required
                    on:keydown={(event) => {
                      if (event.key === 'Escape') editingId = null;
                    }}
                  />
                  <select bind:value={editParentId}>
                    {#each $topLevelCategories as parent (parent.id)}
                      <option value={parent.id}>{parent.name}</option>
                    {/each}
                  </select>
                  <input type="color" bind:value={editColor} />
                  <Button type="submit" prominence="primary">Save</Button>
                  <Button on:click={() => (editingId = null)}>Cancel</Button>
                </form>
              {:else}
                <div
                  class="cat-row card-row subcategory-row"
                  role="listitem"
                  draggable="true"
                  on:dragstart={(event) => startDrag(event, subcategory.id)}
                >
                  <span class="swatch" style="background:{subcategory.color}"
                  ></span>
                  <div class="card-main">
                    <button
                      class="link"
                      title="Show transactions"
                      on:click={() => drillDown({ categoryId: subcategory.id })}
                    >
                      {subcategory.name}
                    </button>
                    <span class="card-spend muted">
                      {usd(
                        spendForCategory(
                          subcategory.id,
                          $effectiveTags,
                          $reportTxs
                        )
                      )} spent
                    </span>
                  </div>
                  <div class="card-actions">
                    <Button on:click={() => startEdit(subcategory)}>Edit</Button
                    >
                    <Button
                      prominence="urgent"
                      on:click={() => confirmRemove(subcategory)}>Delete</Button
                    >
                  </div>
                </div>
              {/if}
            {:else}
              <p class="muted empty">No subcategories yet.</p>
            {/each}
          </div>
        </div>
      {:else}
        <p class="muted empty">No categories yet. Create one above.</p>
      {/each}
    </div>
  </div>
</div>
