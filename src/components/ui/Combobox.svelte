<script>
  import { createEventDispatcher, tick } from 'svelte';

  export let items; // [{ id, name, color }]
  export let groups = null; // [{ id, name }]
  export let value = null; // id of the chosen item
  export let label;
  export let noneLabel = ''; // offers clearing the choice when set
  export let create = null; // async (name) => id of the new item
  export let specialOptions = []; // [{ id, name }]
  export let name = undefined; // submits the chosen id with a form
  export let required = false;
  export let id = `combo-${Math.random().toString(36).slice(2)}`;

  const dispatch = createEventDispatcher();
  let input;
  let list;
  let open = false;
  let query = '';
  let active = 0;
  let browsed = false; // arrow keys used since opening
  let saving = false;
  let error = '';

  $: selected = items.find((item) => item.id === value);
  $: typed = query.trim();
  $: needle = typed.toLowerCase();
  $: groupNames = new Map(
    (groups ?? []).map((group) => [group.id, group.name])
  );
  // Names starting with the text come first, so Enter picks the likeliest
  $: matches = items
    .filter((item) => item.name.toLowerCase().includes(needle))
    .toSorted(
      (a, b) =>
        (groups
          ? (groupNames.get(a.parentId) ?? '').localeCompare(
              groupNames.get(b.parentId) ?? ''
            )
          : 0) ||
        b.name.toLowerCase().startsWith(needle) -
          a.name.toLowerCase().startsWith(needle) ||
        a.name.localeCompare(b.name)
    );
  $: canCreate =
    create && needle && !items.some((i) => i.name.toLowerCase() === needle);
  $: options = buildOptions(
    matches,
    specialOptions,
    groups,
    noneLabel,
    needle,
    canCreate,
    typed
  );

  function buildOptions(
    matchingItems,
    specialItems,
    optionGroups,
    emptyLabel,
    search,
    allowCreate,
    searchText
  ) {
    const empty = emptyLabel && !search ? [{ id: null, name: emptyLabel }] : [];
    const create = allowCreate
      ? [{ id: 'new', name: `Add “${searchText}”` }]
      : [];
    if (!optionGroups) {
      return [...empty, ...specialItems, ...matchingItems, ...create];
    }

    const grouped = [];
    const globalSpecial = specialItems.filter(
      (option) => option.parentId == null
    );
    grouped.push(...globalSpecial);
    for (const group of optionGroups) {
      grouped.push(
        ...[
          ...matchingItems.filter((item) => item.parentId === group.id),
          ...specialItems.filter((option) => option.parentId === group.id),
        ]
      );
    }
    grouped.push(
      ...matchingItems.filter(
        (item) => !optionGroups.some((group) => group.id === item.parentId)
      )
    );
    return [...empty, ...grouped, ...create];
  }

  // A required field is only valid once something has been chosen
  $: input?.setCustomValidity(
    required && value === null ? 'Choose or add one from the list.' : ''
  );

  async function show() {
    if (open || saving) return;
    open = true;
    query = '';
    active = 0;
    browsed = false;
    await tick();
    list?.scrollIntoView({ block: 'nearest' });
  }

  function close() {
    open = false;
    query = '';
  }

  function choose(next) {
    if (next === value) return;
    value = next;
    dispatch('change', next);
  }

  async function pick(option) {
    const newName = typed;
    close();
    error = '';
    if (specialOptions.some((item) => item.id === option.id)) {
      dispatch('special', option.id);
      return;
    }
    if (option.id !== 'new') {
      choose(option.id);
      return;
    }
    saving = true;
    try {
      choose(await create(newName));
    } catch (error_) {
      error = `Couldn’t add “${newName}”. ${error_.message}`;
    } finally {
      saving = false;
    }
  }

  async function move(step) {
    if (!open) return show();
    browsed = true;
    active = (active + step + options.length) % (options.length || 1);
    await tick();
    list
      ?.querySelector(`[data-option-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }

  function onKeydown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && open) {
      // Just tabbing through leaves the list untouched: let the form submit
      if (!typed && !browsed) return close();
      event.preventDefault();
      if (options[active]) pick(options[active]);
    } else if (event.key === 'Escape' && open) {
      // Close only the list, not whatever surrounds it
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  function onInput(event) {
    query = event.target.value;
    open = true;
    active = 0;
  }
</script>

<div class="combo">
  <input
    bind:this={input}
    {id}
    type="text"
    role="combobox"
    autocomplete="off"
    aria-label={label}
    aria-expanded={open}
    aria-controls="{id}-list"
    aria-autocomplete="list"
    aria-activedescendant={open ? `${id}-${active}` : undefined}
    placeholder={open && selected ? selected.name : 'Type to search…'}
    value={open ? query : saving ? 'Adding…' : (selected?.name ?? '')}
    readonly={saving}
    on:focus={show}
    on:click={show}
    on:input={onInput}
    on:keydown={onKeydown}
    on:blur={close}
  />
  {#if name}
    <input type="hidden" {name} value={value ?? ''} />
  {/if}

  {#if open}
    <ul id="{id}-list" role="listbox" aria-label={label} bind:this={list}>
      {#each options as option, index (option.id)}
        {#if groups && option.parentId != null && (index === 0 || options[index - 1]?.parentId !== option.parentId)}
          <li role="presentation" class="optgroup-label">
            {groupNames.get(option.parentId) ?? 'Other'}
          </li>
        {/if}
        <!-- Keys are handled by the input, which keeps focus -->
        <!-- svelte-ignore a11y-click-events-have-key-events -->
        <li
          id="{id}-{index}"
          data-option-index={index}
          role="option"
          aria-selected={index === active}
          class:new={option.id === 'new'}
          class:special={option.id === 'new-category' ||
            (typeof option.id === 'string' &&
              option.id.startsWith('new-subcategory-'))}
          on:mousedown|preventDefault
          on:mousemove={() => (active = index)}
          on:click|preventDefault={() => pick(option)}
        >
          {#if option.color}
            <span class="dot" style="background:{option.color}"></span>
          {/if}
          {option.name}
        </li>
      {:else}
        <li class="none">
          {create ? 'Type a name to add one' : 'No matches'}
        </li>
      {/each}
    </ul>
  {/if}

  {#if error}
    <p class="debit" role="alert">{error}</p>
  {/if}
</div>
