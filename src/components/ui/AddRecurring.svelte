<script>
  import { saveRecurringItem, accounts } from '../../stores/data.js';
  import { FREQUENCIES } from '../../lib/recurring.js';
  import Button from './Button.svelte';

  let name = '';
  let kind = 'bill';
  let amount = null;
  let frequency = 'monthly';
  let dueDate = '';
  let accountId = null;

  // Income and card payments move cash, so they belong to a checking account
  $: choices = $accounts.filter(
    (a) => kind === 'bill' || a.kind === 'checking'
  );
  $: chosen = choices.find((a) => a.id === accountId) ?? choices[0];

  $: valid = name.trim() && amount > 0 && dueDate && chosen;

  async function add() {
    if (!valid) return;
    await saveRecurringItem({
      merchantId: null,
      accountId: chosen.id,
      status: 'confirmed',
      name: name.trim(),
      kind,
      amount,
      frequency,
      dueDate,
    });
    name = '';
    amount = null;
    dueDate = '';
  }
</script>

<details>
  <summary>Add a bill or income by hand</summary>
  <form class="form" on:submit|preventDefault={add}>
    <input placeholder="Name" aria-label="Name" bind:value={name} />
    <select aria-label="Bill or income" bind:value={kind}>
      <option value="bill">Bill</option>
      <option value="income">Income</option>
      <option value="payment">Card payment</option>
    </select>
    <select
      aria-label="Account"
      value={chosen?.id}
      on:change={(event) => (accountId = Number(event.target.value))}
    >
      {#each choices as account (account.id)}
        <option value={account.id}>{account.name}</option>
      {/each}
    </select>
    <input
      type="number"
      min="0.01"
      step="0.01"
      placeholder="Amount"
      aria-label="Amount"
      bind:value={amount}
    />
    <select aria-label="Frequency" bind:value={frequency}>
      {#each FREQUENCIES as option (option.key)}
        <option value={option.key}>{option.label}</option>
      {/each}
    </select>
    <label>Next date <input type="date" bind:value={dueDate} /></label>
    <Button type="submit" prominence="primary" disabled={!valid}>Add</Button>
  </form>
</details>
