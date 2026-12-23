<script>
  import { createEventDispatcher } from 'svelte';
  import {
    FIELDS,
    SKIP,
    guessMapping,
    missingFields,
    applyMapping,
  } from '../../lib/mapping.js';
  import Button from './Button.svelte';

  export let fileName;
  export let headers;
  export let rows;
  export let accounts;

  const dispatch = createEventDispatcher();
  // Preselect an account only when exactly one has saved this layout
  const sameLayout = accounts.filter(
    (a) =>
      a.mapping &&
      Object.keys(a.mapping).length === headers.length &&
      headers.every((header) => header in a.mapping)
  );
  let choice = accounts.length === 0 ? 'new' : '';
  let newName = accounts.length === 0 ? 'Checking' : '';
  let newKind = 'checking';
  let invert = false;
  let mapping = guessMapping(headers);
  if (sameLayout.length === 1) pick(sameLayout[0].id);

  function pick(id) {
    choice = id;
    const account = accounts.find((a) => a.id === id);
    mapping = guessMapping(headers, account?.mapping);
    invert = account?.invert ?? false;
  }

  $: taken = accounts.some(
    (a) => a.name.toLowerCase() === newName.trim().toLowerCase()
  );
  $: account =
    choice === 'new'
      ? newName.trim() && !taken && { name: newName.trim(), kind: newKind }
      : accounts.find((a) => a.id === choice);

  $: missing = missingFields(mapping);
  $: mapped = missing.length === 0 ? applyMapping(rows, mapping, invert) : [];
  $: unreadable = missing.length === 0 ? rows.length - mapped.length : 0;
  $: chosen = new Set(Object.values(mapping));

  const sample = (header) =>
    rows.find((row) => row[header]?.trim())?.[header] ?? '';
</script>

<section class="mapping" aria-label="Map columns">
  <h3>Map columns: {fileName}</h3>
  <p class="muted">{rows.length} rows found.</p>

  <p>
    <label>
      Account
      <select
        value={choice}
        on:change={(event) => {
          const { value } = event.target;
          pick(value === 'new' || value === '' ? value : Number(value));
        }}
      >
        <option value="" disabled>Choose an account…</option>
        {#each accounts as option (option.id)}
          <option value={option.id}>{option.name}</option>
        {/each}
        <option value="new">New account…</option>
      </select>
    </label>
    {#if choice === 'new'}
      <input
        aria-label="New account name"
        placeholder="Account name"
        bind:value={newName}
      />
      <select aria-label="New account type" bind:value={newKind}>
        <option value="checking">Checking</option>
        <option value="credit">Credit card</option>
      </select>
      {#if taken}<span class="debit">That name is in use.</span>{/if}
    {/if}
  </p>

  <table>
    <thead>
      <tr><th>CSV column</th><th>Example</th><th>Ledger column</th></tr>
    </thead>
    <tbody>
      {#each headers as header (header)}
        <tr>
          <td>{header || '(unnamed column)'}</td>
          <td class="muted sample" title={sample(header)}>{sample(header)}</td>
          <td>
            <select
              bind:value={mapping[header]}
              aria-label="Ledger column for {header}"
            >
              <option value={SKIP}>Skip</option>
              {#each FIELDS as field (field.key)}
                <option
                  value={field.key}
                  disabled={chosen.has(field.key) &&
                    mapping[header] !== field.key}
                >
                  {field.label}
                </option>
              {/each}
            </select>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>

  {#if chosen.has('Amount')}
    <label>
      <input type="checkbox" bind:checked={invert} />
      Positive amounts are money spent
    </label>
  {/if}
  {#if mapped.length > 0}
    <p>
      Check: “{mapped[0].Description}” imports as
      <strong>{mapped[0].Debit ? 'money out' : 'money in'}</strong>.
    </p>
  {/if}

  {#if missing.length > 0}
    <p class="muted" role="status">Still needed: {missing.join('; ')}.</p>
  {:else if unreadable > 0}
    <p class="debit" role="status">
      Rows without a readable date, which will be left out: {unreadable}.
    </p>
  {/if}

  <div class="actions">
    <Button
      prominence="primary"
      disabled={mapped.length === 0 || !account}
      on:click={() =>
        dispatch('import', { rows: mapped, account, mapping, invert })}
    >
      Import {mapped.length} rows
    </Button>
    <Button prominence="secondary" on:click={() => dispatch('cancel')}>
      Cancel
    </Button>
  </div>
</section>

<style>
  .mapping {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    padding: var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper-warm);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  th,
  td {
    padding: var(--s2);
    text-align: left;
    border-bottom: 1px solid var(--paper-rule);
  }
  .sample {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  select {
    width: 100%;
    font-family: var(--font-mono);
  }
  .actions {
    display: flex;
    gap: var(--s2);
  }
</style>
