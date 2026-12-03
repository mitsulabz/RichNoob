<script lang="ts">
  import { persistSession } from './store';
  import { signIn } from './supabase';

  let email = $state('');
  let password = $state('');
  let loading = $state(false);
  let error = $state('');

  async function submit() {
    loading = true; error = '';
    try {
      persistSession(await signIn(email.trim(), password));
    } catch (e: unknown) {
      error = e instanceof Error ? e.message : 'Connexion impossible';
    } finally {
      loading = false;
    }
  }
</script>

<div class="wrap">
  <div class="card">
    <div class="logo">RN</div>
    <h1>RichNoob</h1>
    <p class="caption">Budget partagé. Connecte-toi avec ton compte FitProX.</p>
    <form onsubmit={(e) => { e.preventDefault(); submit(); }}>
      <label class="field"><span>Email</span>
        <input type="text" bind:value={email} autocomplete="email" autocapitalize="none" spellcheck="false" />
      </label>
      <label class="field"><span>Mot de passe</span>
        <input type="password" bind:value={password} autocomplete="current-password" />
      </label>
      {#if error}<p class="err">{error}</p>{/if}
      <button type="submit" class="btn" disabled={loading || !email || !password}>
        {loading ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  </div>
</div>

<style>
.wrap { min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:24px; }
.card { width:100%; max-width:380px; display:flex; flex-direction:column; gap:6px; }
.logo { width:52px; height:52px; border-radius:14px; background:var(--c-accent); color:var(--c-accent-fg); display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:700; margin-bottom:8px; }
h1 { font-size:28px; font-weight:600; letter-spacing:-0.5px; color:var(--c-text); }
.caption { font-size:13px; color:var(--c-text3); }
form { display:flex; flex-direction:column; gap:14px; margin-top:24px; }
.field { display:flex; flex-direction:column; gap:6px; }
.field span { font-size:12px; font-weight:500; color:var(--c-text3); text-transform:uppercase; letter-spacing:.05em; }
input { padding:13px 14px; border:1px solid var(--c-border); border-radius:var(--r-md); background:var(--c-surface); color:var(--c-text); font-size:16px; font-family:var(--font); }
input:focus { outline:none; border-color:var(--c-accent); }
.btn { background:var(--c-accent); color:var(--c-accent-fg); border:none; border-radius:var(--r-md); padding:14px; font-size:15px; font-weight:600; cursor:pointer; font-family:var(--font); margin-top:4px; }
.btn:disabled { opacity:.5; cursor:not-allowed; }
.err { font-size:13px; color:var(--c-red); }
</style>
