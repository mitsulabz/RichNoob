<script lang="ts">
  import {untrack,onDestroy,type Snippet} from 'svelte';
  import {stages,transitions,type Movement,records,pace,type Entry,type Month} from './game';
  import {humeurs,reactions,tirage} from './repliques';
  import Noob from './Noob.svelte';
  let {budget,left,ym,today,months,rows,purchases,user,ready,children}:{
    budget:number|null;left:number;ym:string;today:string;months:Month[];rows:Entry[];purchases:Movement[];user:string;ready:boolean;children:Snippet
  }=$props();
  const fmt=(n:number)=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  const month=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
  const now=$derived(new Date(today+'T12:00:00'));
  const current=$derived(ym===today.slice(0,7));
  const planning=$derived(ym>today.slice(0,7));
  const stats=$derived(planning?pace(new Date(ym+'-01T12:00:00'),budget,left):pace(now,budget,left,!current));
  const level=$derived(stats.level);
  const history=$derived(records(months,rows,today));
  const key=untrack(()=>'richnoob.play.1.'+user);
  type Profile={seen:number[];rare:number[];last:string};
  function read():Profile{
    try{
      const data=JSON.parse(localStorage.getItem(key)||'{}');
      return {seen:data.seen??[],rare:data.rare??[],last:data.last??''};
    }catch{return {seen:[],rare:[],last:''}}
  }
  let book=$state(read());
  let error=$state(false);
  $effect(()=>{try{localStorage.setItem(key,JSON.stringify(book))}catch{error=true}});
  const tabs=['Oiseaux','Bilans'];
  let content:HTMLDivElement;
  let dialog:HTMLDialogElement;
  let tab=$state(0), page=$state(0), message=$state('');
  let previousIds=new Set<string>();
  let lucky=$state(-1);
  const shiny=$derived(current&&level===lucky);
  let prev:{ym:string;cash:number;base:number|null}|undefined;
  let timeout:ReturnType<typeof setTimeout>;
  function say(text:string){
    clearTimeout(timeout);message=text;
    timeout=setTimeout(()=>{message=''},5200);
  }
  onDestroy(()=>clearTimeout(timeout));
  const phrases=humeurs.map(liste=>tirage(liste));
  const depense=tirage(reactions.depense);
  const grosseDepense=tirage(reactions.grosseDepense);
  const rentree=tirage(reactions.rentree);
  const decouvert=tirage(reactions.decouvert);
  let replique=$state('');
  let derniereHumeur:number|undefined;
  const mood=$derived(stats.mood);
  const quote=$derived(!current ? 'Bilan de '+month(ym) : budget ? replique : '');
  const moodNames=['En panique','Inquiet','Serein','Ravi','Euphorique'];
  function talk(){
    if(!current||!budget)return;
    clearTimeout(timeout);
    message='';
    derniereHumeur=mood;
    replique=phrases[mood+2]();
  }
  $effect(()=>{
    const snapshot={ym,cash:Math.round(left*100),base:budget};
    const log=history, index=level, valid=ready, live=current;
    const movements=purchases.map(({id,amount})=>({id,amount}));
    const date=now;
    if(!valid)return;
    untrack(()=>{
      if(live && log.length && (!prev || prev.ym!==snapshot.ym) && book.last!==log[0].ym){
        say('Bilan de '+month(log[0].ym)+' disponible !');
      }
      if(prev?.ym!==snapshot.ym && prev){message=''}
      const sameMonth=prev?.ym===snapshot.ym;
      const added=live&&sameMonth?movements.filter(m=>!previousIds.has(m.id)&&m.amount!==0):[];
      previousIds=new Set(movements.map(m=>m.id));
      if(!sameMonth||lucky!==index)lucky=-1;
      // Toute espèce affichée après chargement rejoint le nid, même en prévision.
      // Seules les nouvelles opérations du mois en cours déclenchent les tirages.
      if(!book.seen.includes(index))book.seen.push(index);
      if(live && (snapshot.base||snapshot.cash!==0||added.length)){
        const changes=transitions(date,snapshot.base,snapshot.cash/100,added);
        for(const change of changes){
          lucky=change.shiny?change.level:-1;
          if(!book.seen.includes(change.level))book.seen.push(change.level);
          if(change.shiny&&!book.rare.includes(change.level))book.rare.push(change.level);
        }
        if(prev && added.length && prev.cash!==snapshot.cash){
          const delta=snapshot.cash-prev.cash;
          const overdraft=prev.cash>=0 && snapshot.cash<0;
          const reaction=overdraft?decouvert:delta>0?rentree:-delta>=(snapshot.base||100)*10?grosseDepense:depense;
          say(reaction());
        }
        const won=changes.find(change=>change.shiny);
        if(won)say(stages[won.level][0]+' Shiny dans le nid ! ✧');
      }
      prev=snapshot;
    });
  });
  // Un message prioritaire ne doit pas consommer une réplique invisible.
  $effect(()=>{
    if(ready && current && budget && !message && derniereHumeur!==mood){
      derniereHumeur=mood;
      replique=phrases[mood+2]();
    }
  });
  const unread=$derived(history.length>0&&book.last!==history[0].ym);
  function open(i:number){
    tab=i;page=0;
    if(i===1 && history[0])book.last=history[0].ym;
    if(!dialog.open)dialog.showModal();
    content.scrollTop=0;
  }
</script>

{#if ready}
  <Noob {level} {left} active {mood} {shiny} onTap={talk}/>
  {#if !planning && (message || quote)}
  <div class="speech" aria-live="polite">{#if current&&budget}<span aria-label={moodNames[mood+2]}>{['😰','😟','🙂','😄','🤩'][mood+2]}</span>&nbsp;{/if}{message||quote}</div>
  {/if}
{:else}
  <div class="speech">Ouverture du nid…</div>
{/if}
{@render children()}
<button class="launcher" onclick={()=>open(0)} disabled={!ready} aria-haspopup="dialog">
  <span>Mon nid · {book.seen.length}/20</span>
  <span>{#if unread}<small>Nouveau bilan</small>{/if} <b aria-hidden="true">›</b></span>
</button>
{#if error}<small>Sauvegarde locale indisponible.</small>{/if}
<dialog bind:this={dialog} aria-label="Mon nid">
  <header>
    <h2>Mon nid</h2>
    <button class="close" onclick={()=>dialog.close()} aria-label="Fermer le nid">✕</button>
  </header>
  <nav aria-label="Rubriques du nid">
    {#each tabs as t,i}
      <button aria-pressed={tab===i} onclick={()=>open(i)}>{t}{#if i===1&&unread}<span class="dot" aria-label="Nouveau bilan"></span>{/if}</button>
    {/each}
  </nav>
  <div class="content" bind:this={content}>
  {#if tab===0}
    <div class="count">
      <div>Collection classique<strong>{book.seen.length} / {stages.length}</strong></div>
      <div>Collection Shiny <span aria-hidden="true">✧</span><strong>{book.rare.length} / {stages.length}</strong></div>
    </div>
    <div class="grid">
      {#each stages as _,i}
        <div class="tile" class:here={ready&&level===i&&book.seen.includes(i)}>
          <Noob mini level={i} locked={!book.seen.includes(i)} shiny={book.rare.includes(i)}/>
          {#if i===level && ready && book.seen.includes(i)}<small>{current?'Actuel':'Affiché'}</small>{/if}
        </div>
      {/each}
    </div>
  {:else}
    {#if history[page]}
      {@const r=history[page]}
      {#key r.ym}
        <div class="report">
          <div class="months">
            <button disabled={page>=history.length-1} aria-label="Mois plus ancien" onclick={()=>page++}>‹</button>
            <b>{month(r.ym)}</b>
            <button disabled={page===0} aria-label="Mois plus récent" onclick={()=>page--}>›</button>
          </div>
          <Noob active level={pace(now,r.budget,r.left,true).level} left={r.left} mood={pace(now,r.budget,r.left,true).mood}/>
          <strong>{fmt(Math.abs(r.left))}</strong>
          <p>{r.left<0?'de découvert':'restants'} · Budget de {fmt(r.budget)}</p>
        </div>
      {/key}
    {:else}<p>Ton premier bilan apparaîtra à la fin du mois.</p>{/if}
  {/if}
  </div>
</dialog>
<style>
  button{font:inherit;font-weight:650;font-size:14px;border:0;border-radius:12px;background:var(--c-surface2);color:var(--c-text);padding:8px;cursor:pointer;min-height:44px;min-width:44px}
  button:disabled{opacity:.4;cursor:default}
  .launcher,header,.months,.count,nav,.launcher span{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .launcher{padding:0 12px}
  .launcher b,.months button{font-size:24px;line-height:1}
  .speech{text-align:center;font-size:13px}
  .speech{max-width:100%;line-height:1.35;text-wrap:balance;background:var(--c-surface2);border-radius:14px;padding:6px 9px;width:fit-content;margin:0 auto}
  :global(html:has(dialog[open])),:global(body:has(dialog[open])){overflow:hidden}
  dialog{position:fixed;inset:0;margin:auto;width:100%;max-width:560px;height:100vh;height:100dvh;max-height:none;overflow:hidden;border:none;background:var(--c-bg);color:var(--c-text);padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 0 max(14px,env(safe-area-inset-left))}
  dialog[open]{display:flex;flex-direction:column}
  dialog::backdrop{background:#080718b0}
  header,nav{flex:none}
  h2{font-size:24px;letter-spacing:-.7px}
  .close{border-radius:50%;font-size:18px}
  nav{margin:12px 0 0;padding:4px;border-radius:16px;background:var(--c-surface2)}
  nav button{flex:1}
  nav button[aria-pressed=true]{background:var(--c-accent);color:var(--c-accent-fg)}
  .dot{display:inline-block;width:8px;height:8px;margin-left:6px;background:var(--c-accent);border-radius:50%}
  .content{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 0 max(22px,env(safe-area-inset-bottom))}
  .count div{flex:1;align-self:stretch;background:var(--c-surface);border-radius:14px;text-align:center;padding:11px 3px;font-size:13px;font-weight:600}
  .count strong{display:block;font-size:22px;font-variant-numeric:tabular-nums;margin-top:3px}
  .count div:last-child strong,.count span{color:var(--c-accent)}
  @media(max-width:359px){.count div{font-size:12px}}
  p,small{font-size:13px;line-height:1.5;color:var(--c-text2)}
  p{margin:8px 0 14px}
  .grid{margin-top:12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
  .tile,.report{background:var(--c-surface);border-radius:14px;padding:10px 3px;text-align:center;overflow-wrap:anywhere}
  .here{box-shadow:inset 0 0 0 2px var(--c-accent)}
  .tile small{font-size:11px}
  .report{animation:appear .4s ease-out;padding:14px}
  .months{margin-bottom:14px;text-transform:capitalize}
  .report strong{display:block;margin-top:12px;font-size:28px}
  @media(max-width:359px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(min-width:600px) and (min-height:620px){dialog{height:min(88dvh,820px);border-radius:22px;padding:16px 20px 0}}
  @media(max-height:440px){nav{margin-top:4px}}
  @keyframes appear{from{transform:translateY(12px);opacity:0}}
  @media(prefers-reduced-motion:reduce){.report{animation:none}}
</style>
