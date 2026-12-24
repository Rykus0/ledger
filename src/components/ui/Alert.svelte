<script>
  export let variant = 'info'; // 'info' or 'warning'
  export let title;
</script>

<div class="alert {variant}" role="status">
  <strong>{title}</strong>
  <slot />
</div>
