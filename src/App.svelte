<script lang="ts">
  import { onMount } from 'svelte';
  import { session, authLoading, persistSession, restoreSession } from './lib/store';
  import { refreshToken } from './lib/supabase';
  import AuthGate from './lib/AuthGate.svelte';
  import Budget from './lib/Budget.svelte';

  onMount(async () => {
    const s = restoreSession();
    if (s) {
      // jeton possiblement périmé : on le renouvelle au démarrage
      try { persistSession(await refreshToken(s.refresh_token)); }
      catch { persistSession(s); }
    }
    authLoading.set(false);
  });
</script>

{#if $authLoading}
  <div class="boot"></div>
{:else if $session}
  <Budget />
{:else}
  <AuthGate />
{/if}

<style>
.boot { min-height:100dvh; }
</style>
