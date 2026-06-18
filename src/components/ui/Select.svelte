<script>
  export let id = generateUniqueId();
  export let options;
  export let name;
  export let value;
  export let label;
  export let required;
  export let placeholderValue = '';
  export let placeholderLabel = '';

  function generateUniqueId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
</script>

<label for={id}>{label}</label>
<select {id} {name} {required} bind:value>
  <option value={placeholderValue}>{placeholderLabel}</option>

  {#each options as option (option.value)}
    <option value={option.value}>{option.label}</option>
  {/each}
</select>

<style>
  select {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    font-size: 12px;
    background: white;
    color: var(--ink);
    cursor: pointer;
  }

  select:focus {
    outline: none;
    border-color: var(--ink-muted);
  }
</style>
