<script>
  import { parseCSV } from '../../lib/parse.js';
  import {
    insertTransactions,
    logUpload,
    getUploads,
    deleteUploadData,
  } from '../../lib/database.js';
  import { refresh } from '../../stores/transactions.js';
  import { fmtDate } from '../../lib/format.js';
  import { onMount } from 'svelte';

  let uploads = [];
  let dragging = false;
  let status = '';
  let loading = false;

  onMount(async () => {
    uploads = await getUploads();
  });

  async function handleFile(file) {
    if (!file || !file.name.endsWith('.csv')) {
      status = 'Please upload a .csv file.';
      return;
    }
    loading = true;
    status = `Parsing ${file.name}…`;
    const uploadId = await logUpload(file.name, 0);
    const { rows, errors } = await parseCSV(file, uploadId);
    if (rows.length === 0) {
      status = `No rows found. Errors: ${errors.join(', ')}`;
      loading = false;
      return;
    }
    await insertTransactions(rows);
    await refresh();
    uploads = await getUploads();
    status = `Imported ${rows.length} transactions from ${file.name}.`;
    loading = false;
  }

  function onDrop(event) {
    event.preventDefault();
    dragging = false;
    const file = event.dataTransfer.files[0];
    handleFile(file);
  }

  async function removeUpload(u) {
    if (!confirm(`Remove all ${u.rowCount} transactions from "${u.fileName}"?`))
      return;
    loading = true;
    await deleteUploadData(u.id);
    await refresh();
    uploads = await getUploads();
    status = `Removed "${u.fileName}".`;
    loading = false;
  }
</script>

<div class="page">
  <h2>Import / Remove Data</h2>

  <div
    class="dropzone"
    class:dragging
    on:dragover|preventDefault={() => (dragging = true)}
    on:dragleave={() => (dragging = false)}
    on:drop={onDrop}
    role="region"
    aria-label="CSV drop zone"
  >
    <p class="drop-label">Drop a CSV file here</p>
    <p class="or">or</p>
    <label class="pick">
      Choose file
      <input
        type="file"
        accept=".csv"
        on:change={(event) => handleFile(event.target.files[0])}
      />
    </label>
    <p class="hint">Webster Bank CSV export format</p>
  </div>

  {#if status}
    <p class="status" class:loading>{status}</p>
  {/if}

  {#if uploads.length}
    <h3>Loaded files</h3>
    <table>
      <thead>
        <tr>
          <th>File</th>
          <th>Uploaded</th>
          <th class="r">Rows</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each uploads as u (u.id)}
          <tr>
            <td>{u.fileName}</td>
            <td class="muted">{fmtDate(u.uploadedAt?.slice(0, 10))}</td>
            <td class="r">{u.rowCount.toLocaleString()}</td>
            <td>
              <button
                class="remove"
                on:click={() => removeUpload(u)}
                disabled={loading}
              >
                Remove
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p class="muted empty">No files loaded yet.</p>
  {/if}
</div>

<style>
  .page {
    max-width: 680px;
    display: flex;
    flex-direction: column;
    gap: var(--s5);
  }
  h2 {
    font-size: 2rem;
    margin-bottom: var(--s3);
  }
  h3 {
    font-size: 1.1rem;
    margin-top: var(--s3);
  }

  .dropzone {
    border: 2px dashed var(--rule);
    border-radius: var(--radius);
    padding: var(--s8) var(--s6);
    text-align: center;
    transition:
      border-color 0.2s,
      background 0.2s;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s3);
  }
  .dropzone.dragging {
    border-color: var(--tag);
    background: rgba(42, 74, 127, 0.05);
  }

  .drop-label {
    font-family: var(--font-display);
    font-size: 1.3rem;
    color: var(--ink-muted);
  }
  .or {
    color: var(--ink-faint);
    font-size: 11px;
  }
  .hint {
    font-size: 11px;
    color: var(--ink-faint);
  }

  .pick {
    background: var(--ink);
    color: var(--paper);
    padding: var(--s2) var(--s4);
    border-radius: var(--radius);
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 12px;
    letter-spacing: 0.06em;
  }
  .pick input {
    display: none;
  }

  .status {
    padding: var(--s3) var(--s4);
    background: var(--paper-warm);
    border-radius: var(--radius);
  }
  .status.loading {
    color: var(--ink-muted);
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    padding: var(--s2) var(--s3);
    text-align: left;
    border-bottom: 1px solid var(--paper-rule);
    font-size: 12px;
  }
  th {
    color: var(--ink-faint);
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .r {
    text-align: right;
  }

  .remove {
    background: none;
    border: 1px solid var(--rule);
    color: var(--accent-debit, #8b2e1a);
    font-family: var(--font-mono);
    font-size: 11px;
    padding: 2px var(--s2);
    border-radius: var(--radius);
    cursor: pointer;
  }
  .remove:hover {
    background: #8b2e1a;
    color: white;
    border-color: #8b2e1a;
  }
  .remove:disabled {
    opacity: 0.4;
    pointer-events: none;
  }
  .empty {
    margin-top: var(--s3);
  }
</style>
