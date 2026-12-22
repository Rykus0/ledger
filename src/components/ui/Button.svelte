<script>
  export let prominence;
  export let type = 'button';
  export let disabled = false;

  const prominenceValues = new Set(['primary', 'secondary', 'urgent']);

  $: {
    if (!prominenceValues.has(prominence)) {
      prominence = 'secondary';
    }
  }
</script>

<button {type} {disabled} class="button button--{prominence}" on:click
  ><slot /></button
>

<style>
  .button {
    padding: var(--s2) var(--s3);
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    font-family: var(--font-mono);
    cursor: pointer;
    font-size: 0.875rem;
    transition: all 0.2s;
    background: white;
    color: var(--ink);
  }

  .button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .button--primary {
    background: var(--accent-tag);
    color: white;
  }

  .button--primary:hover {
    background: #1f3a5f;
    color: white;
    border-color: var(--accent-tag);
  }

  .button--secondary {
    background: var(--paper-rule);
  }

  .button--secondary:hover {
    background: var(--rule);
  }

  .button--urgent:hover {
    background: #fee;
    border-color: var(--accent-debit);
    color: var(--accent-debit);
  }
</style>
