<script lang="ts">
  import {onMount,tick} from 'svelte';
  import {listSales,saveSale,type Sale} from './supabase';
  let {token}:{token:string}=$props();
  let items=$state<Sale[]>([]), name=$state(''), price=$state(''), editing=$state<string|null>(null);
  let busy=$state(false), ready=$state(false), error=$state(''), filter=$state(0);
  let field:HTMLInputElement;
  let seq=0;
  const money=(n:number)=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  const sold=$derived(items.filter(i=>i.sold));
  const pending=$derived(items.filter(i=>!i.sold));
  const visible=$derived(filter===0?items:filter===1?pending:sold);
  const sum=(rows:Sale[])=>money(rows.reduce((s,r)=>s+Math.round(r.price*100),0)/100);
  async function sync(){
    if(busy||document.hidden)return;
    const id=++seq;
    try{const data=await listSales(token);if(id===seq){items=data;ready=true;error=''}}
    catch{if(id===seq)error='Liste indisponible. Réessaie dans un instant.'}
  }
  onMount(()=>{
    void sync();
    const timer=setInterval(sync,5000);
    document.addEventListener('visibilitychange',sync);
    return ()=>{seq++;clearInterval(timer);document.removeEventListener('visibilitychange',sync)};
  });
  function reset(){editing=null;name='';price=''}
  async function edit(i:Sale){
    editing=i.id;name=i.name;price=String(i.price).replace('.',',');
    await tick();field.focus();field.scrollIntoView({block:'center'});
  }
  async function change(id:string|null,patch:Parameters<typeof saveSale>[2]){
    if(busy)return;
    if(!patch&&!confirm('Retirer cet objet de la liste commune ?'))return;
    busy=true;seq++;error='';
    try{
      await saveSale(token,id,patch);
      if(patch && 'name' in patch){reset();filter=0}
      if(!patch && id===editing)reset();
    }catch{error='Modification non enregistrée. Réessaie.';busy=false;return}
    busy=false;await sync();
  }
  function submit(e:SubmitEvent){
    e.preventDefault();
    const raw=price.trim().replace(/\s/g,'').replace(',','.');
    if(!name.trim()||!/^\d{1,9}([.]\d{1,2})?$/.test(raw)||Number(raw)<=0){error='Indique un objet et un prix positif.';return}
    void change(editing,{name:name.trim(),price:Number(raw)});
  }
</script>

<section aria-label="Ventes">
  <h1>Ventes</h1>
  <div class="summary">
    <div>À vendre<strong>{sum(pending)}</strong></div>
    <div>Vendus<strong>{sum(sold)}</strong></div>
  </div>
  <form onsubmit={submit}>
    <input bind:this={field} bind:value={name} maxlength="100" placeholder="Nom de l’objet" aria-label="Nom de l’objet" disabled={busy} required/>
    <input bind:value={price} inputmode="decimal" placeholder="Prix €" aria-label="Prix en euros" disabled={busy} required/>
    <button class="add" disabled={busy||!ready} aria-label={editing?'Enregistrer':'Ajouter'}>{editing?'✓':'+'}</button>
  </form>
  {#if editing}<button class="cancel" onclick={reset}>Annuler la modification</button>{/if}
  {#if error}<p role="alert">{error} <button onclick={sync}>Actualiser</button></p>{/if}
  <div class="filters">
    {#each ['Tous','À vendre','Vendus'] as title,i}
      <button aria-pressed={i===filter} onclick={()=>filter=i}>{title} · {[items,pending,sold][i].length}</button>
    {/each}
  </div>
  {#each visible as item (item.id)}
    <div class="entry" class:sold={item.sold}>
      <input type="checkbox" checked={item.sold} disabled={busy} aria-label={'Vendu · '+item.name}
        onchange={e=>{e.currentTarget.checked=item.sold;void change(item.id,{sold:!item.sold})}}/>
      <button class="object" onclick={()=>edit(item)} disabled={busy} aria-label={'Modifier '+item.name}>
        <span>{item.name}</span><b>{money(item.price)}</b>
      </button>
      <button class="remove" disabled={busy} aria-label={'Supprimer '+item.name} onclick={()=>change(item.id,null)}>×</button>
    </div>
  {:else}
    <p>{!ready?'Chargement…':!items.length?'Ajoute le premier objet à vendre.':filter===2?'Aucun objet vendu.':'Tout est vendu !'}</p>
  {/each}
  <p>Liste commune · Les ventes ne créditent pas automatiquement le budget.</p>
</section>
<style>
  h1{font-size:27px;letter-spacing:-.7px;margin:6px 0 16px}
  button,input{font:inherit;color:inherit;min-width:0}
  button{border:0;background:none;cursor:pointer;min-height:40px}
  .summary,.filters,form,.entry,.object{display:flex;align-items:center;gap:8px}
  .summary{background:var(--c-surface);border:1px solid var(--c-border);padding:16px 0;border-radius:18px}
  .summary div{flex:1;padding:0 12px;color:var(--c-text2);font-size:13px;overflow-wrap:anywhere;min-width:0}
  .summary div+div{border-left:1px solid var(--c-border)}
  strong{display:block;color:var(--c-text);font-size:clamp(17px,5vw,23px);margin-top:5px;font-variant-numeric:tabular-nums}
  .summary div+div strong{color:var(--c-green)}
  form{margin-top:18px}
  form input{border:1px solid var(--c-border);background:var(--c-surface);padding:12px 9px;border-radius:12px;flex:1}
  form input+input{flex:0 0 27%;text-align:right}
  .add{background:var(--c-accent);color:var(--c-accent-fg);height:45px;width:45px;font-size:24px;border-radius:12px}
  .filters{padding:3px;gap:2px;background:var(--c-surface2);border-radius:13px;margin:18px 0 12px}
  .filters button{flex:1;font-size:12px;font-weight:600;border-radius:10px;min-height:35px}
  .filters [aria-pressed=true]{background:var(--c-surface);box-shadow:0 1px 5px #0001}
  .entry{padding:6px 3px 6px 13px;border:1px solid var(--c-border);border-radius:14px;background:var(--c-surface);margin:7px 0}
  .entry input{width:24px;height:24px;flex-shrink:0;accent-color:var(--c-green)}
  .object{flex:1;text-align:left;justify-content:space-between;font-size:15px;overflow-wrap:anywhere}
  .object b{font-variant-numeric:tabular-nums}
  .sold span{text-decoration:line-through;color:var(--c-text2)}
  .sold b{color:var(--c-green)}
  .remove{width:34px;color:var(--c-text2);font-size:22px}
  .cancel,p{font-size:13px;color:var(--c-text2)}
  p{text-align:center;margin:24px 6px;line-height:1.55}
  [role=alert]{color:var(--c-red)}
</style>
