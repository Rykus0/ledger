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
    setAlert,
    clearAlert,
  } from '../../stores/data.js';
  import { parseCSVFile } from '../../lib/csv.js';
  import { parseBackup } from '../../lib/backup.js';
  import ColumnMapping from '../ui/ColumnMapping.svelte';
  import Accounts from '../ui/Accounts.svelte';
  import Alert from '../ui/Alert.svelte';
  import Sync from '../ui/Sync.svelte';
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

  function reportUploadError(title, message) {
    setAlert({
      key: 'upload',
      tabs: ['uploads'],
      title,
      message,
      actions: [],
    });
  }

  function isDatabaseError(error) {
    return [
      'VersionError',
      'QuotaExceededError',
      'NS_ERROR_DOM_QUOTA_REACHED',
      'SecurityError',
      'InvalidStateError',
    ].includes(error?.name);
  }

  async function handleFiles(files) {
    if (queue.length === 0) results = [];
    status = results.join(' ');
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.csv')) {
        report(`${file.name}: only CSV files are supported.`);
        reportUploadError(
          'That file is not a CSV',
          `Choose a Webster Bank .csv export. ${file.name} was not imported.`
        );
        continue;
      }
      try {
        const rows = await parseCSVFile(file);
        if (rows.length === 0) {
          report(`${file.name}: no rows found.`);
          reportUploadError(
            'The CSV has no transactions',
            `Check that ${file.name} is a Webster Bank export with transaction rows, then choose it again.`
          );
          continue;
        }
        clearAlert('upload');
        const headers = Object.keys(rows[0]).filter(
          (header) => header !== '__parsed_extra'
        );
        queue = [...queue, { id: nextId++, name: file.name, headers, rows }];
      } catch (error) {
        report(`${file.name}: error: ${error.message}`);
        reportUploadError(
          'The CSV could not be read',
          `Check that ${file.name} is a valid Webster Bank CSV export. ${error.message}`
        );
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
      clearAlert('upload');
    } catch (error) {
      report(`${file.name}: error: ${error.message}`);
      if (!isDatabaseError(error)) {
        reportUploadError(
          'The upload could not be completed',
          'No transactions were added. Check the CSV and account mapping, then try the file again.'
        );
      }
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
    if (confirm(message)) {
      try {
        await removeUpload(upload.id);
        clearAlert('upload');
      } catch (error) {
        reportUploadError(
          'The upload could not be removed',
          `${error.message} The upload was not removed. Retry, or restore the database from a backup if it remains unavailable.`
        );
      }
    }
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
      reportUploadError(
        'The backup could not be downloaded',
        'Keep the app open and retry. If browser storage is unavailable, allow site storage or restore from an existing backup.'
      );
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
      reportUploadError(
        'The backup could not be restored',
        'Choose a valid Ledger backup file and try again. No existing data was changed.'
      );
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
    <p class="muted">or</p>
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

  <Accounts />

  <Sync />

  <section class="backup">
    <h3>Backup &amp; Restore</h3>
    <Alert variant="warning" title="Protect your Ledger data">
      <p>
        Clearing browser data deletes everything in Ledger. Save a backup file
        regularly and keep it somewhere private: it is not encrypted.
      </p>
    </Alert>
    <div class="backup-actions">
      <button
        class="file-btn backup-action"
        disabled={busy}
        on:click={downloadBackup}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M12 3v12m-5-5 5 5 5-5M5 15v5h14v-5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        Download backup
      </button>
      <label class="file-btn backup-action">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M12 21V9m-5 5 5-5 5 5M5 9V4h14v5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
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

  <!-- Upload history -->
  <div class="upload-list">
    <h3>Upload History</h3>
    {#if $uploads.length === 0}
      <p class="muted empty">No uploads yet.</p>
    {:else}
      {#each [...$uploads].toReversed() as up (up.id)}
        <div class="upload-row">
          <div class="upload-info">
            <span class="filename">{up.fileName}</span>
            <span class="muted">
              — {up.rowCount} rows — {new Date(
                up.uploadedAt
              ).toLocaleString()}</span
            >
            <div class="muted">
              {getUploadDateRange(getTransactionsForUpload(up.id))}
            </div>
          </div>
          <div class="upload-controls">
            <select
              aria-label="Account for {up.fileName}"
              value={up.accountId}
              on:change={(event) =>
                moveUpload(up.id, Number(event.target.value))}
            >
              {#each $accounts as account (account.id)}
                <option value={account.id}>{account.name}</option>
              {/each}
            </select>
            <button class="del" on:click={() => confirmRemove(up)}
              >Remove</button
            >
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>
