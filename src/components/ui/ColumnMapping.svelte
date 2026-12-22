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

  const dispatch = createEventDispatcher();
  let mapping = guessMapping(headers);

  $: missing = missingFields(mapping);
  $: mapped = missing.length === 0 ? applyMapping(rows, mapping) : [];
  $: unreadable = missing.length === 0 ? rows.length - mapped.length : 0;
  $: chosen = new Set(Object.values(mapping));

  const sample = (header) =>
    rows.find((row) => row[header]?.trim())?.[header] ?? '';
</script>

<section class="mapping" aria-label="Map columns">
  <h3>Map columns: {fileName}</h3>
  <p class="muted">{rows.length} rows found.</p>

  <table>
    <thead>
      <tr><th>CSV column</th><th>Example</th><th>Ledger column</th></tr>
    </thead>
    <tbody>
      {#each headers as header (header)}
        <tr>
          <td>{header || '(unnamed column)'}</td>
          <td class="muted sample">{sample(header)}</td>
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
      disabled={mapped.length === 0}
      on:click={() => dispatch('import', mapped)}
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
