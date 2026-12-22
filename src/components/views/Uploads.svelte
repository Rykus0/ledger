<script>
  import {
    uploads,
    importCSV,
    removeUpload,
    getTransactionsForUpload,
    createBackup,
    accounts,
    saveAccount,
    moveUpload,
    restoreBackup,
  } from '../../stores/data.js';
  import { parseCSVFile } from '../../lib/csv.js';
  import { parseBackup } from '../../lib/backup.js';
  import ColumnMapping from '../ui/ColumnMapping.svelte';
  import Accounts from '../ui/Accounts.svelte';
  import { getUploadDateRange } from '../../lib/format.js';

  let dragging = false;
  let status = '';
  let loading = false;
  let results = [];
  let queue = []; // parsed files waiting for their columns to be mapped
  let nextId = 0;

  function report(message) {
    results = [...results, message];
    status = results.join(' ');
  }

  async function handleFiles(files) {
    if (queue.length === 0) results = [];
    status = results.join(' ');
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.csv')) {
        report(`${file.name}: only CSV files are supported.`);
        continue;
      }
      try {
        const rows = await parseCSVFile(file);
        if (rows.length === 0) {
          report(`${file.name}: no rows found.`);
          continue;
        }
        const headers = Object.keys(rows[0]).filter(
          (header) => header !== '__parsed_extra'
        );
        queue = [...queue, { id: nextId++, name: file.name, headers, rows }];
      } catch (error) {
        report(`${file.name}: error: ${error.message}`);
      }
    }
  }

  async function importFile(file, { rows, account, mapping, invert }) {
    loading = true;
    try {
      // The column layout is remembered on the account
      const accountId = await saveAccount({ ...account, mapping, invert });
      const { added, skipped } = await importCSV(rows, file.name, accountId);
      const note = skipped ? ` Skipped ${skipped} already imported.` : '';
      report(`${file.name}: imported ${added} transactions.${note}`);
    } catch (error) {
      report(`${file.name}: error: ${error.message}`);
    } finally {
      queue = queue.filter((waiting) => waiting.id !== file.id);
      loading = false;
    }
  }

  function cancelFile(file) {
    queue = queue.filter((waiting) => waiting.id !== file.id);
    report(`${file.name}: not imported.`);
  }

  async function confirmRemove(upload) {
    const message = `Remove "${upload.fileName}" and its ${upload.rowCount} transactions? This can't be undone. Rows skipped as duplicates in later files will be removed too.`;
    if (confirm(message)) await removeUpload(upload.id);
  }

  let backupStatus = '';
  let busy = false;

  async function downloadBackup() {
    busy = true;
    try {
      const blob = new Blob([await createBackup()], {
        type: 'application/json',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      const now = new Date();
      link.download = `ledger-backup-${now.toLocaleDateString('en-CA')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      backupStatus = `Saved ${link.download} to your downloads.`;
    } catch (error) {
      backupStatus = `Backup failed: ${error.message}`;
    } finally {
      busy = false;
    }
  }

  async function restore(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    busy = true;
    try {
      const backup = parseBackup(await file.text());
      const { transactions, merchants, categories } = backup.data;
      const made = new Date(backup.createdAt).toLocaleString();
      const message = `Replace ALL current data with the backup from ${made}? It holds ${transactions.length} transactions, ${merchants.length} merchants and ${categories.length} categories. This can't be undone.`;
      if (!confirm(message)) return;
      await restoreBackup(backup);
      backupStatus = `Restored ${transactions.length} transactions from ${file.name}.`;
      status = '';
    } catch (error) {
      backupStatus = `Restore failed, nothing was changed. ${error.message}`;
    } finally {
      busy = false;
    }
  }

  function onDrop(event) {
    event.preventDefault();
    dragging = false;
    handleFiles([...event.dataTransfer.files]);
  }

  function onInput(event) {
    handleFiles([...event.target.files]);
    event.target.value = '';
  }
</script>

<div class="uploads">
  <h2>Data &amp; Uploads</h2>

  <!-- Drop zone -->
  <div
    class="drop-zone"
    class:dragging
    on:dragover|preventDefault={() => (dragging = true)}
    on:dragleave={() => (dragging = false)}
    on:drop={onDrop}
  >
    <p class="drop-label">Drop a CSV file here</p>
    <p class="muted" style="font-size:11px">or</p>
    <label class="file-btn">
      Browse…
      <input
        type="file"
        accept=".csv"
        multiple
        on:change={onInput}
        class="sr-only"
      />
    </label>
  </div>

  {#if status}
    <p class="status" class:loading>{status}</p>
  {/if}

  <!-- Column mapping, one file at a time -->
  {#if queue.length > 0}
    {#key queue[0].id}
      <fieldset disabled={loading}>
        <ColumnMapping
          fileName={queue[0].name}
          headers={queue[0].headers}
          rows={queue[0].rows}
          accounts={$accounts}
          on:import={(event) => importFile(queue[0], event.detail)}
          on:cancel={() => cancelFile(queue[0])}
        />
      </fieldset>
    {/key}
  {/if}

  <section class="backup">
    <h3>Backup &amp; Restore</h3>
    <p class="muted hint">
      Clearing browser data deletes everything in Ledger. Save a backup file
      regularly and keep it somewhere private: it is not encrypted.
    </p>
    <div class="backup-actions">
      <button class="file-btn" disabled={busy} on:click={downloadBackup}>
        Download backup
      </button>
      <label class="file-btn">
        Restore from file…
        <input
          type="file"
          accept=".json"
          disabled={busy}
          on:change={restore}
          class="sr-only"
        />
      </label>
    </div>
    {#if backupStatus}
      <p class="status" role="status">{backupStatus}</p>
    {/if}
  </section>

  <Accounts />

  <!-- Upload history -->
  <div class="upload-list">
    <h3>Upload History</h3>
    {#if $uploads.length === 0}
      <p class="muted empty">No uploads yet.</p>
    {:else}
      {#each [...$uploads].toReversed() as up (up.id)}
        <div class="upload-row">
          <div>
            <span class="filename">{up.fileName}</span>
            <span class="muted" style="font-size:11px">
              — {up.rowCount} rows — {new Date(
                up.uploadedAt
              ).toLocaleString()}</span
            >
            <div class="muted" style="font-size:11px">
              {getUploadDateRange(getTransactionsForUpload(up.id))}
            </div>
          </div>
          <select
            aria-label="Account for {up.fileName}"
            value={up.accountId}
            on:change={(event) => moveUpload(up.id, Number(event.target.value))}
          >
            {#each $accounts as account (account.id)}
              <option value={account.id}>{account.name}</option>
            {/each}
          </select>
          <button class="del" on:click={() => confirmRemove(up)}>Remove</button>
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .uploads {
    display: flex;
    flex-direction: column;
    gap: var(--s5);
    max-width: 680px;
  }
  h2 {
    font-size: 2rem;
  }
  h3 {
    font-size: 1.1rem;
    margin-bottom: var(--s3);
  }

  .drop-zone {
    border: 2px dashed var(--rule);
    border-radius: var(--radius);
    padding: var(--s7) var(--s5);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s3);
    transition:
      border-color 0.2s,
      background 0.2s;
    cursor: default;
  }
  .drop-zone.dragging {
    border-color: var(--accent-tag);
    background: #edf0f7;
  }
  .drop-label {
    font-family: var(--font-display);
    font-size: 1.2rem;
    color: var(--ink-muted);
  }

  .file-btn {
    padding: var(--s2) var(--s5);
    border: 1px solid var(--ink);
    background: transparent;
    font-family: var(--font-mono);
    font-size: 12px;
    cursor: pointer;
    border-radius: var(--radius);
    transition: background 0.15s;
  }
  .file-btn:hover {
    background: var(--ink);
    color: var(--paper);
  }

  .status {
    font-size: 12px;
    padding: var(--s3) var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--paper-warm);
  }
  .status.loading {
    color: var(--ink-muted);
  }

  .hint {
    font-size: 12px;
    margin-bottom: var(--s3);
  }
  .backup-actions {
    display: flex;
    gap: var(--s3);
    margin-bottom: var(--s3);
  }
  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
  }
  .upload-list {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .upload-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--s3) var(--s4);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
  }
  .filename {
    font-weight: 500;
  }
  .del {
    padding: 2px var(--s3);
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--accent-debit);
    font-family: var(--font-mono);
    font-size: 11px;
    cursor: pointer;
    border-radius: var(--radius);
  }
  .del:hover {
    background: #fdf0ed;
  }
  .empty {
    font-size: 12px;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
  }
</style>
