<script lang="ts">
  import { onMount } from 'svelte'
  import './layout.css'
  import { themeState } from '#lib/stores/theme.svelte'

  let { children } = $props()

  onMount(() => {
    themeState.init()
  })
</script>

{@render children()}
