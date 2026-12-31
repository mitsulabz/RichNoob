<script lang="ts">
  import Kinder from './Kinder.svelte';
  import Game from './Game.svelte';
  import type {Entry} from './game';
  import { onMount } from 'svelte';
  import { session, persistSession, theme, THEMES } from './store';
  import {
    loadMonth, loadMonths, setBudget, loadPurchases, loadRecentPurchases,
    addPurchase, updatePurchase, deletePurchase, loadProfiles, refreshToken, isMember,
    type Purchase,
  } from './supabase';

  import { envelopes, monthlyReserves, budgetLines, isHolder, splitName, type Line } from './budgetLines';

  const BUILD = 'V2.5.1';
  /* Recharge la dernière version déployée : en app installée sur iPhone, il n'y a pas
     de bouton « recharger ». URL anti-cache + mise à jour d'un éventuel service worker. */
  async function hardReload() {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations?.();
      await Promise.all((regs ?? []).map((r) => r.update()));
    } catch {}
    const u = new URL(location.href);
    u.searchParams.set('r', String(Date.now()));
    location.replace(u.toString());
  }

  const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  const ymOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const labelOf = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MOIS[m - 1]} ${y}`; };
  const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const eur = (v: number) => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  /* Rentrées d'argent : stockées en montant négatif, ce qui fait que tous les totaux
     (reste, catégorie, mois passés) restent de simples additions. À l'écran on les
     affiche « + 1 200,00 € » en vert, jamais avec un signe moins. */
  const signed = (v: number) => (v < 0 ? '+ ' + eur(-v) : eur(v));
  const isIn = (p: Purchase) => p.amount < 0;
  // Svelte convertit la valeur d'un champ « number » en nombre : on accepte les deux formes
  const num = (v: unknown): number => {
    if (typeof v === 'number') return v;
    const x = parseFloat(String(v ?? '').replace(',', '.'));
    return isFinite(x) ? x : NaN;
  };

  let today=$state(todayIso());
  const thisYm=$derived(today.slice(0,7));
  let history=$state<(Entry & {name:string})[]>([]);
  const reserves=$derived(monthlyReserves(history));
  const rows=$derived([...history,...Array.from(reserves, ([ym,amount])=>({ym,amount,at:ym+'-01'}))]);
  let loaded=$state('');
  let serial=0;
  const lastMonth=$derived(thisYm>'2027-12'?thisYm:'2027-12');
  const requestedMonth=new URL(location.href).searchParams.get('mois')??'';
  let ym=$state(/^2027-(0[1-9]|1[0-2])$/.test(requestedMonth)?requestedMonth:ymOf(new Date()));
  const planning=$derived(ym>thisYm);
  const options=$derived([...new Set([ym,thisYm,...Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'))])].sort());
  let budget = $state<number | null>(null);
  let purchases = $state<Purchase[]>([]);
  let months = $state<{ ym: string; budget: number }[]>([]);
  let monthTotals = $state<Record<string, number>>({});
  let monthIncomes = $state<Record<string, number>>({});
  let profiles = $state<Record<string, string>>({});
  let allowed = $state(true);
  let err = $state('');
  let busy = $state(false);

  let name = $state('');
  let amount = $state<string | number>('');
  // sens de la ligne qu'on est en train de saisir : dépense (par défaut) ou rentrée
  let credit = $state(false);
  let editBudget = $state(false);
  let budgetDraft = $state<string | number>('');

  const env = $derived(envelopes(purchases));
  const lines = $derived(budgetLines(purchases, env));
  let nameInput = $state<HTMLInputElement>();
  function startPurchase(cat:string) {
    const label = name.includes('/') ? splitName(name).label : name;
    name = cat + '/' + (name.endsWith('/') ? '' : label);
    nameInput?.focus();
  }
  async function editLimit(cat:string, marker?:Purchase) {
    const current=env.find({name:cat,amount:0})?.limit;
    const input=prompt('Budget de « '+cat+' » en € (0 pour retirer le budget)',current ? String(current/100) : '');
    if(input===null || !input.trim())return;
    const value=num(input);
    if(!/^\d{1,6}([.,]\d{1,2})?$/.test(input.trim()) || cat.length>95){err='Montant ou nom de catégorie invalide';return;}
    if(!value&&!marker)return;
    const title=cat+'/@budget '+value.toFixed(2)+' EUR';
    busy=true;
    try {
      const tk=await token();
      if(marker) await updatePurchase(tk,marker.id,{name:value?title:cat+'/'});
      else await addPurchase(tk,{ym,name:title,amount:0,at:ym+'-01'});
      await load();
    } catch(e:unknown){err=e instanceof Error?e.message:'Erreur';}
    finally {busy=false;}
  }
  let openCats = $state<Record<string, boolean>>({});
  const toggleCat = (c: string) => (openCats = { ...openCats, [c.toLowerCase()]: !openCats[c.toLowerCase()] });

  const spent = $derived(purchases.reduce((s, p) => (p.amount > 0 ? s + p.amount : s), 0));
  const income = $derived(purchases.reduce((s, p) => (p.amount < 0 ? s - p.amount : s), 0));
  // une rentrée vient s'ajouter à ce qu'il y a à dépenser ce mois-ci
  const pot = $derived((budget ?? 0) + income);
  const left = $derived((Math.round(pot*100) - Math.round(spent*100) - Math.round(env.reserved*100))/100);
  const pct = $derived(pot > 0 ? Math.round((spent / pot) * 100) : 0);
  const prevBudget = $derived(months.find((m) => m.ym < ym)?.budget ?? null);
  const who = (p: Purchase) => {
    const mail = p.user_id ? profiles[p.user_id] : '';
    return mail ? mail.split('@')[0] : '';
  };

  // Le jeton expire : on le rafraîchit avant les appels, sinon tout échoue en silence
  async function token(): Promise<string> {
    const s = $session;
    if (!s) throw new Error('Non connecté');
    try {
      const fresh = await refreshToken(s.refresh_token);
      persistSession(fresh);
      return fresh.access_token;
    } catch { return s.access_token; }
  }

  async function load(showErr = true, poll = false) {
    const next=todayIso();
    if(next!==today){
      if(ym===thisYm&&!name&&!amount&&!editBudget)ym=next.slice(0,7);
      today=next;
    }
    const requested=ym, request=++serial;
    try {
      const tk = await token();
      const member=await isMember(tk);
      if(request!==serial)return;
      allowed=member;
      if (!allowed) return;
      // Le rafraîchissement périodique réutilise les mois archivés.
      const partial=poll && requested===thisYm && loaded===requested && today===next;
      const [m,p,ms,prof,entries]=await Promise.all([
        loadMonth(tk,requested),loadPurchases(tk,requested),loadMonths(tk),loadProfiles(tk),
        loadRecentPurchases(tk,partial?requested:'2000-01')
      ]);
      if(request!==serial || ym!==requested)return;
      budget=m.budget; purchases=p; months=ms; profiles=prof;
      const recent=partial?[...history.filter(r=>r.ym<requested),...entries]:entries;
      history=recent; loaded=requested;
      const tot: Record<string, number> = {};
      const inc: Record<string, number> = {};
      for (const r of recent) {
        if (r.amount < 0) inc[r.ym] = (inc[r.ym] ?? 0) - r.amount;
        else tot[r.ym] = (tot[r.ym] ?? 0) + r.amount;
      }
      monthTotals = tot; monthIncomes = inc;
      err = '';
    } catch (e: unknown) {
      if (request===serial&&showErr) err = e instanceof Error ? e.message : 'Erreur de chargement';
    }
  }

  onMount(() => {
    load();
    // l'autre personne ajoute des achats de son côté : on resynchronise régulièrement
    const iv = setInterval(() => load(false,true), 30000);
    const onFocus = () => load(false);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(iv); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  });

  function selectMonth(next:string) {
    if(busy||next===ym||next>lastMonth)return;
    loaded=''; ym=next; budget=null; purchases=[];
    editBudget=false; budgetDraft=''; err='';
    const url=new URL(location.href);
    if(planning)url.searchParams.set('mois',next);
    else url.searchParams.delete('mois');
    window.history.replaceState(window.history.state,'',url);
    load();
  }

  function shiftMonth(delta: number) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    selectMonth(ymOf(d));
  }

  async function saveBudget() {
    const v = num(budgetDraft);
    if (!isFinite(v) || v < 0) { err = 'Montant invalide'; return; }
    busy = true;
    try { await setBudget(await token(), ym, +v.toFixed(2)); budget = +v.toFixed(2); editBudget = false; err = ''; await load(); }
    catch (e: unknown) { err = e instanceof Error ? e.message : 'Erreur'; }
    finally { busy = false; }
  }

  async function add() {
    // montant facultatif : « prag/ » seul crée simplement la catégorie
    const raw = String(amount ?? '').trim();
    const v0 = raw === '' ? 0 : num(amount);
    if (!name.trim()) { err = 'Donne au moins un nom'; return; }
    if (!isFinite(v0) || v0 < 0) { err = 'Montant invalide'; return; }
    const v = credit ? -v0 : v0;
    busy = true;
    try {
      await addPurchase(await token(), { ym, name: name.trim().slice(0, 120), amount: +v.toFixed(2), at: ym === thisYm ? todayIso() : `${ym}-01` });
      name = ''; amount = ''; credit = false; err = '';
      await load();
    } catch (e: unknown) { err = e instanceof Error ? e.message : 'Erreur'; }
    finally { busy = false; }
  }

  async function remove(p: Purchase) {
    if (!confirm(`Supprimer « ${p.name} » (${signed(p.amount)}) ?`)) return;
    busy = true;
    try { await deletePurchase(await token(), p.id); await load(); }
    catch (e: unknown) { err = e instanceof Error ? e.message : 'Erreur'; }
    finally { busy = false; }
  }

  /* Supprimer dans une catégorie : on choisit les lignes à retirer plutôt que de tout
     effacer d'un bloc. Vider entièrement une catégorie retire aussi son marque-place. */
  let showThemes = $state(false);
  // la déconnexion oblige à ressaisir le mot de passe : on confirme avant
  function signOut() {
    if (confirm('Se déconnecter ? Il faudra retaper ton mot de passe pour revenir.')) persistSession(null);
  }
  let delCat = $state<(Line & { kind: 'cat' }) | null>(null);
  let delSel = $state<Record<string, boolean>>({});
  const delCount = $derived(Object.values(delSel).filter(Boolean).length);
  function openDelete(l: Line & { kind: 'cat' }) { delCat = l; delSel = {}; }
  async function doDelete(all: boolean) {
    const l = delCat;
    if (!l) return;
    const ids = all ? [...l.items, ...l.holders].map((x) => x.id) : l.items.filter((x) => delSel[x.id]).map((x) => x.id);
    if (!ids.length) return;
    const msg = all
      ? `Supprimer toute la catégorie « ${l.cat} » (${l.items.length} dépense${l.items.length > 1 ? 's' : ''}) ?`
      : `Supprimer ${ids.length} dépense${ids.length > 1 ? 's' : ''} de « ${l.cat} » ?`;
    if (!confirm(msg)) return;
    busy = true;
    try {
      const tk = await token();
      for (const id of ids) await deletePurchase(tk, id);
      delCat = null; delSel = {};
      await load();
    } catch (e: unknown) { err = e instanceof Error ? e.message : 'Erreur'; }
    finally { busy = false; }
  }

  async function rename(p: Purchase) {
    const inc = isIn(p);
    const nn = prompt(inc ? 'Nom de la rentrée' : 'Nom de la dépense', p.name);
    if (nn == null) return;
    // on garde le sens de la ligne : le montant se saisit toujours en positif
    const na = prompt(inc ? 'Montant reçu en €' : 'Montant en €', String(Math.abs(p.amount)).replace('.', ','));
    if (na == null) return;
    const v0 = Math.abs(num(na));
    if (!nn.trim() || !isFinite(v0) || v0 <= 0) { err = 'Nom et montant requis'; return; }
    const v = inc ? -v0 : v0;
    busy = true;
    try { await updatePurchase(await token(), p.id, { name: nn.trim().slice(0, 120), amount: +v.toFixed(2) }); await load(); }
    catch (e: unknown) { err = e instanceof Error ? e.message : 'Erreur'; }
    finally { busy = false; }
  }
</script>

<div class="page">
  <header>
    <div class="brand">RichNoob<span class="build">{BUILD}</span>
      <button class="reload" onclick={hardReload} aria-label="Recharger l'app" title="Recharger">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
      </button>
    </div>
    <div class="hactions">
      {#if allowed && $session}{#key $session.user.id}<Kinder user={$session.user.id} />{/key}{/if}
      <button class="icon" onclick={() => (showThemes = true)} aria-label="Changer de couleurs">◑</button>
      <button class="icon" onclick={signOut} aria-label="Se déconnecter">⎋</button>
    </div>
  </header>

  {#if !allowed}
    <div class="card notice">
      <b>Compte non autorisé.</b>
      <p class="caption">Ce budget est réservé aux personnes inscrites dans la table <code>richnoob_members</code>. Ajoute cet utilisateur dans Supabase pour lui ouvrir l'accès.</p>
      <p class="caption">Connecté en tant que {$session?.user?.email}</p>
    </div>
  {:else}
    <div class="monthbar">
      <button class="icon" disabled={busy} onclick={() => shiftMonth(-1)} aria-label="Mois précédent">‹</button>
      <select class="month" aria-label="Choisir le mois" disabled={busy} value={ym} onchange={e=>selectMonth(e.currentTarget.value)}>
        {#each options as option}
          <option value={option}>{labelOf(option)}</option>
        {/each}
      </select>
      <button class="icon" onclick={() => shiftMonth(1)} disabled={busy || ym >= lastMonth} aria-label="Mois suivant">›</button>
    </div>

    <div class="card hero">
      <Game {budget} {left} {ym} {today} {months} {rows} purchases={env.movements} ready={loaded===ym} user={$session?.user.id??''}>
      <div class="lab">{planning?'Solde prévisionnel':'Reste à dépenser'}</div>
      <div class="big" style="color:{left < 0 ? 'var(--c-red)' : 'var(--c-accent)'}">{eur(left)}</div>
      </Game>
      <div class="sub">
        <span>{eur(spent)} {planning?'prévus':'dépensés'}{#if pot>0}&nbsp;({pct} %){/if}{#if income > 0}<span class="plus">&nbsp;· {eur(income)} {planning?'attendus':'reçus'}</span>{/if}</span>
        {#if editBudget}
          <span class="binline">
            <input type="text" inputmode="decimal" bind:value={budgetDraft} placeholder="budget" />
            <button class="mini" onclick={saveBudget} disabled={busy}>✓</button>
            <button class="mini ghost" onclick={() => (editBudget = false)}>✕</button>
          </span>
        {:else}
          <button class="budget-btn" onclick={() => { editBudget = true; budgetDraft = String(budget ?? prevBudget ?? ''); }}>
            {budget == null ? 'définir le budget du mois' : `sur ${eur(budget)}`} ✎
          </button>
        {/if}
      </div>
      {#if budget == null && prevBudget != null}
        <button class="reuse" onclick={() => { budgetDraft = prevBudget; saveBudget(); }} disabled={busy}>
          Reprendre le dernier budget défini ({eur(prevBudget)})
        </button>
      {/if}
    </div>

    {#if planning}<div class="forecast">Les opérations prévues seront conservées en {labelOf(ym)}.</div>{/if}
    {#if env.plans.size}
      <div class="envelopes">
        {#each Array.from(env.plans.values()) as plan (plan.cat)}
          {@const balance=plan.limit-plan.used}
          <button class="envelope" class:over={balance<0} disabled={busy} onclick={()=>startPurchase(plan.cat)} aria-label={'Saisir dans '+plan.cat}>
            <strong>{plan.cat} <span>＋</span></strong>
            <b>{eur(Math.abs(balance)/100)}</b>
            <small>{balance<0?'de dépassement': 'disponibles'} sur {eur(plan.limit/100)}</small>
            <progress max={plan.limit} value={Math.max(0,plan.used)} aria-label={plan.cat}></progress>
          </button>
        {/each}
      </div>
      <div class="reserved">{eur(env.reserved)} encore réservés hors portefeuille</div>
    {/if}
    <form class="addrow" onsubmit={(e) => { e.preventDefault(); add(); }}>
      <input bind:this={nameInput} class="nm" type="text" placeholder={credit ? 'Rentrée (ex : salaire)' : 'Dépense (ex : courses)'} bind:value={name} />
      <!-- le clavier numérique de l'iPhone n'a pas de signe moins : ce bouton tient ce rôle -->
      <button class="sign" class:credit type="button" onclick={() => (credit = !credit)}
        aria-pressed={credit} title={credit ? 'Rentrée d’argent' : 'Dépense'}
        aria-label={credit ? 'Rentrée d’argent, appuyer pour repasser en dépense' : 'Dépense, appuyer pour passer en rentrée'}>{credit ? '+' : '−'}</button>
      <input class="am" type="text" inputmode="decimal" placeholder="€" bind:value={amount} />
      <button class="add" class:credit type="submit" disabled={busy || !name.trim()}>+</button>
    </form>
    {#if credit}<div class="hint">Cette ligne sera comptée comme une rentrée d’argent.</div>{/if}

    {#if err}<div class="err">{err}</div>{/if}

    {#if delCat}
      <button class="sheet-bg" aria-label="Fermer" onclick={() => (delCat = null)}></button>
      <div class="sheet" role="dialog" aria-modal="true">
        <div class="sheet-title">Supprimer dans « {delCat.cat} »</div>
        <p class="caption">Coche ce que tu veux retirer, ou supprime toute la catégorie.</p>
        <div class="list">
          {#each delCat.items as p (p.id)}
            <label class="row pick">
              <input type="checkbox" checked={!!delSel[p.id]} onchange={() => (delSel = { ...delSel, [p.id]: !delSel[p.id] })} />
              <span class="rinfo">
                <span class="rname">{splitName(p.name).label}</span>
                <span class="rsub">{new Date(p.at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}{#if who(p)}{' · ' + who(p)}{/if}</span>
              </span>
              <span class="ramount" class:in={isIn(p)}>{signed(p.amount)}</span>
            </label>
          {/each}
          {#if !delCat.items.length}<div class="empty">Catégorie vide.</div>{/if}
        </div>
        <button class="mini wide" onclick={() => doDelete(false)} disabled={busy || !delCount}>
          Supprimer la sélection{delCount ? ` (${delCount})` : ''}
        </button>
        <button class="mini wide ghost" onclick={() => doDelete(true)} disabled={busy}>Supprimer toute la catégorie</button>
        <button class="linkbtn" onclick={() => (delCat = null)}>Annuler</button>
      </div>
    {/if}

    {@const nDep = purchases.filter((p) => !isHolder(p) && !isIn(p)).length}
    {@const nInc = purchases.filter((p) => isIn(p)).length}
    <div class="section-title">{nDep} dépense{nDep > 1 ? 's' : ''}{#if nInc}{` · ${nInc} rentrée${nInc > 1 ? 's' : ''}`}{/if}</div>
    <div class="list">
      {#each lines as l (l.kind === 'one' ? l.p.id : 'cat:' + l.cat.toLowerCase())}
        {#if l.kind === 'one'}
          <div class="row">
            <button class="rinfo" onclick={() => rename(l.p)}>
              <span class="rname">{l.p.name}</span>
              <span class="rsub">{new Date(l.p.at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}{#if who(l.p)}{' · ' + who(l.p)}{/if}</span>
            </button>
            <span class="ramount" class:in={isIn(l.p)}>{signed(l.p.amount)}</span>
            <button class="del" onclick={() => remove(l.p)} aria-label="Supprimer">✕</button>
          </div>
        {:else}
          {@const open = !!openCats[l.cat.toLowerCase()]}
          <div class="row">
            <button class="rinfo cathead" onclick={() => toggleCat(l.cat)} aria-expanded={open}>
              <span class="rname">{l.cat}<span class="chev" class:open>⌄</span></span>
              <span class="rsub">{l.items.length} ligne{l.items.length > 1 ? 's' : ''}</span>
            </button>
            <span class="ramount" class:in={l.total < 0}>{signed(l.total)}</span>
            <button class="del" onclick={() => openDelete(l)} aria-label="Supprimer dans {l.cat}">✕</button>
          </div>
          {#if open}
            {@const plan=env.find({name:l.cat,amount:0})}
            <button class="mini ghost" disabled={busy} onclick={()=>editLimit(l.cat,plan?.marker)}>
              {plan?'Modifier le budget de '+eur(plan.limit/100):'Définir un budget'}
            </button>
            {#each l.items as p (p.id)}
              <div class="row sub">
                <button class="rinfo" onclick={() => rename(p)}>
                  <span class="rname">{splitName(p.name).label}</span>
                  <span class="rsub">{new Date(p.at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}{#if who(p)}{' · ' + who(p)}{/if}</span>
                </button>
                <span class="ramount" class:in={isIn(p)}>{signed(p.amount)}</span>
                <button class="del" onclick={() => remove(p)} aria-label="Supprimer">✕</button>
              </div>
            {/each}
          {/if}
        {/if}
      {/each}
      {#if !purchases.length}
        <div class="empty">Aucune dépense ce mois-ci.</div>
      {/if}
    </div>

    {#if months.some(m=>m.ym!==ym&&m.ym<=thisYm)}
      <div class="section-title">Autres mois</div>
      <div class="list">
        {#each months.filter((m) => m.ym !== ym && m.ym<=thisYm).slice(0, 6) as m (m.ym)}
          {@const dep = monthTotals[m.ym] ?? 0}
          {@const inc = monthIncomes[m.ym] ?? 0}
          {@const rest = m.budget + inc - dep - (reserves.get(m.ym) ?? 0)}
          <button class="row past" disabled={busy} onclick={() => selectMonth(m.ym)}>
            <span class="rinfo">
              <span class="rname">{labelOf(m.ym)}</span>
              <span class="rsub">{eur(dep)} sur {eur(m.budget)}{#if inc > 0}{` · ${eur(inc)} reçus`}{/if}</span>
            </span>
            <span class="ramount" style="color:{rest < 0 ? 'var(--c-red)' : 'var(--c-green)'}">{eur(rest)}</span>
          </button>
        {/each}
      </div>
    {/if}
  {/if}

  {#if showThemes}
    <button class="sheet-bg" aria-label="Fermer" onclick={() => (showThemes = false)}></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Couleurs">
      <div class="sheet-title">Couleurs</div>
      <div class="list">
        {#each THEMES as t (t.key)}
          <button class="row theme" onclick={() => { theme.set(t.key); showThemes = false; }}>
            <span class="swatch">{#each t.dots as d}<span class="dot" style="background:{d}"></span>{/each}</span>
            <span class="rinfo"><span class="rname">{t.label}</span></span>
            {#if $theme === t.key}<span class="ramount">✓</span>{/if}
          </button>
        {/each}
      </div>
      <button class="linkbtn" onclick={() => (showThemes = false)}>Fermer</button>
    </div>
  {/if}
</div>

<style>
.page { max-width:560px; margin:0 auto; padding:max(16px, env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom)); }
header { display:flex; align-items:center; justify-content:space-between; padding:6px 0 14px; }
.brand { font-size:20px; font-weight:700; letter-spacing:-0.5px; color:var(--c-text); display:flex; align-items:center; gap:7px; }
.build { font-size:11px; font-weight:500; color:var(--c-text3); letter-spacing:0; }
.reload { display:inline-flex; align-items:center; justify-content:center; width:26px; height:26px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--c-text3); cursor:pointer; -webkit-tap-highlight-color:transparent; }
.reload:active { background:var(--c-surface2); color:var(--c-text); }
.hactions { display:flex; gap:6px; }
.icon { width:34px; height:34px; border:1px solid var(--c-border); border-radius:10px; background:var(--c-surface); color:var(--c-text2); font-size:15px; cursor:pointer; font-family:var(--font); }
.icon:disabled { opacity:.35; cursor:default; }
.monthbar { display:flex; align-items:center; justify-content:center; gap:14px; margin-bottom:10px; }
.forecast {text-align:center;color:var(--c-text2);font-size:12px;margin:10px 0}
.month { font-family:inherit;background:var(--c-surface);border:1px solid var(--c-border);border-radius:10px;padding:7px 10px;font-size:16px; font-weight:600; color:var(--c-text); text-transform:capitalize; min-width:150px; text-align:center; }
.card { background:var(--c-surface); border:0.5px solid var(--c-border); border-radius:var(--r-lg); padding:18px; }
.hero { display:flex; flex-direction:column; gap:6px; padding:12px 16px; }
.lab { font-size:11px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:var(--c-text3); }
.hero .lab,.hero .big { text-align:center; }
.big { margin-top:-4px; overflow-wrap:anywhere; font-size:clamp(26px,8vw,40px); font-weight:700; letter-spacing:-1px; font-variant-numeric:tabular-nums; }
.sub { display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:13px; color:var(--c-text2); flex-wrap:wrap; }
.budget-btn { border:none; background:none; color:var(--c-text2); font-size:13px; cursor:pointer; font-family:var(--font); text-decoration:underline; }
.binline { display:flex; align-items:center; gap:6px; }
.binline input { width:110px; padding:7px 9px; border:1px solid var(--c-border); border-radius:9px; background:var(--c-bg); color:var(--c-text); font-size:15px; text-align:right; font-family:var(--font); }
.mini { border:none; border-radius:8px; background:var(--c-accent); color:var(--c-accent-fg); font-size:13px; font-weight:600; padding:7px 10px; cursor:pointer; font-family:var(--font); }
.mini.ghost { background:var(--c-surface2); color:var(--c-text2); }
.reuse { margin-top:4px; border:1px dashed var(--c-accent); border-radius:var(--r-md); background:transparent; color:var(--c-accent); font-size:13px; font-weight:600; padding:10px; cursor:pointer; font-family:var(--font); }
.addrow { display:flex; gap:8px; margin:14px 0 4px; }
.addrow input { padding:12px; border:1px solid var(--c-border); border-radius:var(--r-md); background:var(--c-surface); color:var(--c-text); font-size:16px; font-family:var(--font); min-width:0; }
.addrow input:focus { outline:none; border-color:var(--c-accent); }
.nm { flex:1; }
.am { width:84px; text-align:right; }
.sign { width:38px; flex-shrink:0; border:1px solid var(--c-border); border-radius:var(--r-md); background:var(--c-surface); color:var(--c-text2); font-size:19px; font-weight:600; line-height:1; cursor:pointer; font-family:var(--font); -webkit-tap-highlight-color:transparent; }
.sign.credit { border-color:var(--c-green); background:color-mix(in srgb, var(--c-green) 14%, transparent); color:var(--c-green); }
.add { width:46px; border:none; border-radius:var(--r-md); background:var(--c-accent); color:var(--c-accent-fg); font-size:22px; font-weight:300; cursor:pointer; flex-shrink:0; }
.add.credit { background:var(--c-green); color:#06130c; }
.add:disabled { opacity:.4; cursor:default; }
.hint { font-size:12px; color:var(--c-green); padding:6px 2px 0; }
.plus { color:var(--c-green); }
.ramount.in { color:var(--c-green); }
.section-title { font-size:11px; font-weight:500; text-transform:uppercase; letter-spacing:.06em; color:var(--c-text3); margin:18px 0 8px; }
.list { display:flex; flex-direction:column; gap:6px; }
.row { display:flex; align-items:center; gap:10px; padding:12px 14px; background:var(--c-surface); border:0.5px solid var(--c-border); border-radius:var(--r-md); width:100%; text-align:left; font-family:var(--font); }
.envelopes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
.envelope { background:var(--c-surface); border:1px solid var(--c-border); border-radius:var(--r-md); color:var(--c-text); text-align:left; font:inherit; padding:11px; display:grid; gap:4px; cursor:pointer; min-width:0; overflow-wrap:anywhere; }
.envelope strong { font-size:13px; }
.envelope span { float:right; color:var(--c-accent); }
.envelope b { font-size:18px; font-variant-numeric:tabular-nums; }
.envelope small,.reserved { font-size:11px; color:var(--c-text2); }
.reserved { text-align:center; margin:6px 0 10px; }
.envelope progress { width:100%; min-width:0; height:6px; accent-color:var(--c-accent); }
.envelope.over b { color:var(--c-red); }
.envelope.over progress { accent-color:var(--c-red); }
.row.past { cursor:pointer; }
.cathead { cursor:pointer; }
.chev { display:inline-block; margin-left:7px; color:var(--c-text3); font-size:14px; line-height:1; transform:translateY(-1px); transition:transform .15s; }
.chev.open { transform:translateY(-1px) rotate(180deg); }
.sheet-bg { position:fixed; inset:0; z-index:300; border:0; padding:0; background:rgba(0,0,0,.45); cursor:default; }
.sheet { position:fixed; left:0; right:0; bottom:0; z-index:301; max-height:86dvh; overflow-y:auto; background:var(--c-bg); border-radius:18px 18px 0 0; padding:16px 16px calc(18px + env(safe-area-inset-bottom, 0px)); display:flex; flex-direction:column; gap:10px; max-width:560px; margin:0 auto; }
.sheet-title { font-size:16px; font-weight:600; color:var(--c-text); }
.row.pick { cursor:pointer; }
.row.pick input { width:20px; height:20px; flex-shrink:0; margin:0; accent-color:var(--c-accent); }
.mini.wide { width:100%; padding:12px; font-size:14px; }
.mini:disabled { opacity:.45; cursor:default; }
.row.theme { cursor:pointer; }
.swatch { display:flex; gap:3px; flex-shrink:0; padding:3px; border:1px solid var(--c-border); border-radius:8px; background:var(--c-bg); }
.swatch .dot { width:13px; height:18px; border-radius:4px; }
.linkbtn { border:none; background:none; color:var(--c-text3); font-size:13px; cursor:pointer; font-family:var(--font); padding:4px; }
.row.sub { margin-left:18px; width:calc(100% - 18px); background:var(--c-bg); }
.rinfo { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; border:0; background:none; padding:0; text-align:left; font-family:var(--font); color:inherit; cursor:pointer; }
.rname { font-size:14px; font-weight:500; color:var(--c-text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.rsub { font-size:11px; color:var(--c-text3); }
.past .rname { text-transform:capitalize; }
.ramount { font-size:15px; font-weight:600; color:var(--c-text); font-variant-numeric:tabular-nums; flex-shrink:0; }
.del { width:30px; height:30px; border:none; border-radius:50%; background:var(--c-surface2); color:var(--c-text3); font-size:13px; cursor:pointer; flex-shrink:0; }
.empty { text-align:center; color:var(--c-text3); font-size:13px; padding:26px 0; }
.err { font-size:13px; color:var(--c-red); padding:8px 2px; }
.notice { display:flex; flex-direction:column; gap:8px; }
.caption { font-size:13px; color:var(--c-text2); line-height:1.5; }
code { background:var(--c-surface2); border-radius:5px; padding:1px 5px; font-size:12px; }
@media(max-height:700px){
  .page{padding-top:max(4px, env(safe-area-inset-top))}
  header{padding:3px 0 6px}
  .monthbar{margin-bottom:5px}
  .hero{gap:4px;padding:8px 12px}
  .hero > :global(button > svg){height:22svh}
  .addrow{margin-top:7px}
}
</style>
