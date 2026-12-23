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

<button
  {type}
  {disabled}
  class={prominence === 'urgent' ? 'danger' : prominence}
  on:click><slot /></button
>
