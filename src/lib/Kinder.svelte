<script lang="ts">
  import { tick, untrack } from 'svelte';
  import egg from './kinder/egg.png';

  let { user }: { user: string } = $props();
  const images = import.meta.glob<string>('./kinder/*.webp', {eager:true,query:'?url',import:'default'});
  const series = [
    {label:'Classiques', pairs:[
      ['Toy Story', 'VS422','Jessie', 'VS407','Woody'],
      ['Peter Pan', 'VS401','Fée Clochette', 'VS417','Peter Pan'],
      ['Hercule', 'VS420','Mégara', 'VS421','Hercule'],
      ['Les Indestructibles', 'VS429','Elastigirl', 'VS436','M. Indestructible'],
      ['Coco', 'VS435','Héctor', 'VS423','Miguel'],
      ['Mickey et ses amis', 'VS431','Mickey', 'VS432','Donald'],
      ['Pinocchio', 'VS425','Pinocchio', 'VS424','Geppetto'],
      ['Aladdin', 'VS406','Aladdin', 'VS418','Le Génie'],
      ['Vaiana', 'VS437','Maui', 'VS430','Vaiana']
    ]},
    {label:'Maxi', pairs:[
      ['Toy Story','VSB09','Woody','VSB10','Buzz l’Éclair'],
      ['Peter Pan','VSB11','Fée Clochette','VSB12','Peter Pan']
    ]}
  ].map(s => ({label:s.label, figures:s.pairs.flatMap(([film,a,x,b,y])=>[
    {film,code:a,name:x},{film,code:b,name:y}
  ])}));
  const key = untrack(()=>'richnoob.kinder.disney.2026.'+user);
  let page:HTMLDialogElement;
  let list:HTMLDivElement;
  let owned=$state<string[]>([]);
  let failed=$state(false);
  let active=$state(0);
  let filter=$state(0);
  let opened=$state(false);
  const figures=$derived(series[active].figures);
  const count=$derived(figures.filter(f=>owned.includes(f.code)).length);
  const missing=$derived(figures.length-count);
  const visible=$derived(figures.filter(f=>filter===0||owned.includes(f.code)===(filter===2)));

  function read(){
    try{
      const data:unknown=JSON.parse(localStorage.getItem(key)??'[]');
      if(Array.isArray(data)) owned=data.filter(v=>typeof v==='string');
    }catch{failed=true}
  }
  async function open(){
    if(!failed) read();
    opened=true;
    await tick();
    page.showModal();
    list.scrollTop=0;
  }
  function toggle(code:string){
    owned=owned.includes(code)?owned.filter(c=>c!==code):[...owned,code];
    try{localStorage.setItem(key,JSON.stringify(owned));failed=false}
    catch{failed=true}
  }
</script>

<button class="egg" aria-label="Collection Kinder Surprise Disney Playmobil" title="Collection Kinder Surprise" aria-haspopup="dialog" onclick={open}>
  <img src={egg} alt=""/>
</button>
<dialog bind:this={page} aria-label="Collection Disney Playmobil" onclose={()=>opened=false}>
  <div class="top">
    <div class="title">
      <div><small>Kinder Surprise</small><h2>Disney Playmobil</h2></div>
      <button class="close" aria-label="Revenir au budget" onclick={()=>page.close()}>✕</button>
    </div>
    <nav aria-label="Format des œufs">
      {#each series as s,i}
        <button aria-pressed={i===active} onclick={()=>{active=i;list.scrollTop=0}}>{s.label} · {s.figures.length}</button>
      {/each}
    </nav>
    <div class="score" aria-live="polite">
      <strong>{count} / {figures.length}</strong>
      <span>{missing===0?'Collection complète !':missing===1?'Il en manque une':missing+' manquantes'}</span>
    </div>
    <div class="track"><div style:width={count/figures.length*100+'%'}></div></div>
    <div class="filters">
      {#each ['Toutes','Manquantes','Obtenues'] as name,i}
        <button aria-pressed={i===filter} onclick={()=>{filter=i;list.scrollTop=0}}>{name}</button>
      {/each}
    </div>
    {#if failed}<p role="alert">Sauvegarde indisponible sur cet appareil.</p>{/if}
  </div>
  <div class="list" bind:this={list}>
    {#if opened}
      <div class="figures">
        {#each visible as f (f.code)}
          {@const checked=owned.includes(f.code)}
          <label class:checked>
            <input type="checkbox" checked={checked} aria-label={f.name+' · '+f.code} onchange={()=>toggle(f.code)}/>
            <span class="code">{f.code}</span>
            <img class:maxi={active===1} src={images['./kinder/'+f.code+'.webp']} alt="" />
            <b>{f.name}</b>
            <span>{f.film}</span>
          </label>
        {/each}
      </div>
      {#if !visible.length}
        <div class="empty">
          <b>{filter===1?'Tu les as toutes !':'Aucune figurine cochée.'}</b>
          <button onclick={()=>filter=0}>Voir toute la série</button>
        </div>
      {/if}
      <p>Touche une figurine pour la cocher ou la décocher.<br/>Ta collection est enregistrée sur cet appareil.</p>
      <p>Visuels · <a href="https://www.kinder.com/fr/fr/xp/kinder-digital-catalogue/playmobil-disney" target="_blank" rel="noreferrer">Kinder</a> et <a href="https://www.collexstash.com/en/collections/kinder/kinder-maxi-disney-playmobil" target="_blank" rel="noreferrer">ColleX</a></p>
    {/if}
  </div>
</dialog>
<style>
  button{font:inherit;font-weight:600;cursor:pointer;color:inherit;background:var(--c-surface2);border:0;border-radius:12px;padding:0 10px;min-height:42px}
  .egg{width:34px;height:34px;min-height:34px;padding:0;display:grid;place-items:center;background:transparent;overflow:hidden}
  .egg img{width:43px;height:34px;margin:0 -5px;object-fit:contain;display:block}
  :global(html:has(dialog[open])),:global(body:has(dialog[open])){overflow:hidden}
  dialog{position:fixed;inset:0;margin:auto;background:var(--c-bg);color:var(--c-text);border:0;width:100%;height:100vh;height:100dvh;max-height:none;max-width:560px;overflow:hidden;padding:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 0 max(14px,env(safe-area-inset-left));font-size:14px}
  dialog[open]{display:flex;flex-direction:column}
  dialog::backdrop{background:#080718b0}
  .title,.score,nav,.filters{display:flex;align-items:center;justify-content:space-between;gap:6px}
  small{font-weight:650;color:var(--c-text2);font-size:12px}
  h2{font-size:23px;letter-spacing:-.7px}
  .close{border-radius:50%;width:44px;height:44px;font-size:17px}
  nav{margin:12px 0;padding:4px;background:var(--c-surface2);border-radius:15px}
  nav button{flex:1}
  nav button[aria-pressed=true]{color:var(--c-accent-fg);background:var(--c-accent)}
  .score strong{font-size:20px;font-variant-numeric:tabular-nums}
  .track{height:5px;border-radius:10px;overflow:hidden;background:var(--c-surface2);margin:7px 0}
  .track div{height:100%;background:var(--c-accent)}
  .filters button{flex:auto;font-size:13px;background:none;color:var(--c-text2);padding:0 3px;border-bottom:2px solid transparent;border-radius:0}
  .filters button[aria-pressed=true]{border-bottom-color:var(--c-accent);color:var(--c-text)}
  .list{min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px 0 max(22px,env(safe-area-inset-bottom))}
  .figures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  label{position:relative;text-align:center;background:var(--c-surface);border:1.5px solid var(--c-border);border-radius:16px;padding:26px 4px 12px;cursor:pointer;overflow:hidden}
  label.checked{border-color:var(--c-accent);background:color-mix(in srgb,var(--c-accent) 8%,var(--c-surface))}
  label:focus-within{outline:2px solid var(--c-accent);outline-offset:-3px}
  input{position:absolute;right:10px;top:10px;width:23px;height:23px;accent-color:var(--c-accent);cursor:pointer;z-index:1}
  label img{height:clamp(110px,35vw,160px);width:100%;object-fit:contain;display:block;pointer-events:none}
  label img.maxi{transform:scale(1.43)}
  label b,label span{position:relative;display:block}
  label span{font-size:12px;color:var(--c-text2);margin-top:3px}
  span.code{position:absolute;left:11px;top:12px;font:11px ui-monospace,monospace}
  p{text-align:center;color:var(--c-text2);font-size:12px;line-height:1.5;margin:12px 0}
  a{color:inherit}
  .empty{display:grid;justify-items:center;gap:16px;margin:40px 0}
  @media(min-width:600px) and (min-height:620px){dialog{height:min(90dvh,840px);border-radius:22px;padding:16px 20px 0}}
  @media(max-height:470px){.top{display:grid;grid-template-columns:1fr 1fr;gap:5px}.track{display:none}nav{margin:0}.score{justify-content:start}h2{font-size:18px}}
</style>
