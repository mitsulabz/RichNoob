<script lang="ts">
  import {onMount,tick} from 'svelte';
  import {loadRules} from './supabase';
  import {project,monthAt,type Rule,type Row} from './forecast';
  let {history,today,ym,token}:{history:Row[];today:string;ym:string;token:string}=$props();
  let rules=$state<Rule[]>([]), fail=$state(false), defer=$state(false), selected=$state(0), all=$state(false), focus=$state(0);
  const anchor=$derived(rules.map(r=>r.start_ym).sort()[0]||today.slice(0,7));
  const from=$derived([anchor,today.slice(0,7),ym].sort()[2]);
  const months=$derived(project(history,rules,from,today,defer));
  const month=$derived(months[selected]);
  const days=$derived(months.flatMap(m=>m.days));
  const low=$derived(days.reduce((a,b)=>a.cash<=b.cash?a:b,days[0]));
  const first=$derived(days.find(d=>d.cash<0));
  const max=$derived(Math.max(100,...days.map(d=>d.cash)));
  const min=$derived(Math.min(0,...days.map(d=>d.cash)));
  const x=(i:number)=>4+312*i/Math.max(1,days.length-1);
  const y=(v:number)=>6+82*(max-v)/(max-min);
  const fmt=(n:number)=> (n/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  const sign=(n:number)=>(n>0?'+':'')+fmt(n);
  const label=(s:string,long=false)=>new Date(s+'-01T12:00:00').toLocaleDateString('fr-FR',{month:long?'long':'short',year:long?'numeric':undefined});
  const date=(d:{day:number;ym:string})=>d.day+' '+label(d.ym);
  async function load(){fail=false;try{rules=await loadRules(token)}catch{fail=true}}
  onMount(()=>{void load()});
  async function jump(d:typeof low){
    selected=months.findIndex(m=>m.ym===d.ym);focus=d.day;
    await tick();
    const row=document.getElementById('forecast-day-'+d.day);
    if(row instanceof HTMLDetailsElement){row.open=true;row.scrollIntoView({block:'center',behavior:'smooth'})}
  }
</script>

<h1>Chronologie</h1>
{#if fail}
  <button onclick={load}>Prévisions indisponibles · Réessayer</button>
{:else if month}
  <div class="period">{label(from,true)} – {label(monthAt(from,2),true)}</div>
  <div class="panel">
    <button class="lowest" onclick={()=>jump(low)}>
      <span>Point bas · {date(low)}<strong class:negative={low.cash<0}>{fmt(low.cash)}</strong></span>
      <span aria-hidden="true">›</span>
    </button>
    <svg viewBox="0 0 320 96" role="img" aria-label="Solde quotidien estimé sur trois mois">
      <defs>
        <linearGradient id="cashline" x1="0%" x2="0%" y1="0%" y2="100%" gradientUnits="userSpaceOnUse">
          <stop offset={y(0)/96} stop-color="var(--c-green)"/>
          <stop offset={y(0)/96} stop-color="var(--c-red)"/>
        </linearGradient>
      </defs>
      <line x1="2" x2="318" y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".4" stroke-dasharray="3 4"/>
      {#each months.slice(1) as m}
        {@const pos=x(days.indexOf(m.days[0]))}
        <line x1={pos} x2={pos} y1="0" y2="95" stroke="currentColor" opacity=".14"/>
      {/each}
      <polyline points={days.map((d,i)=>x(i)+','+y(d.cash)).join(' ')} fill="none" stroke="url(#cashline)" stroke-linejoin="round" stroke-width="2.4"/>
      <circle cx={x(days.indexOf(low))} cy={y(low.cash)} r="4" fill={low.cash<0?'var(--c-red)':'var(--c-green)'}/>
    </svg>
    <div class="axis">{#each months as m}<span>{label(m.ym)}</span>{/each}</div>
    {#if first}
      <button class="warning" onclick={()=>jump(first)}>Solde négatif dès le {date(first)} · {fmt(first.cash)} ›</button>
    {:else}<p>Solde positif ou nul sur les trois mois.</p>{/if}
  </div>
  <label class="option"><input type="checkbox" bind:checked={defer}/>Simuler le report des Loggias</label>
  {#if defer}<p>{fmt(months[2].debt)} restent dus après ces trois mois. Aucun virement modifié.</p>{/if}
  <div class="head"><b>Soldes de fin de mois</b></div>
  <div class="tabs">
    {#each months as m,i}
      <button aria-pressed={i===selected} onclick={()=>{selected=i;focus=0}}>
        {label(m.ym)}<b class:negative={m.closing<0}>{fmt(m.closing)}</b>
      </button>
    {/each}
  </div>
  <div class="head"><b>Début du mois</b><b>{fmt(month.opening)}</b></div>
  <div class="head"><span>Fin du mois</span><b class:negative={month.closing<0}>{fmt(month.closing)}</b></div>
  <details class="method">
    <summary>Hypothèses · {fmt(month.spread)} à répartir</summary>
    <p>Solde estimé en fin de journée, comptes et espèces réunis, sans découvert ajouté. Les revenus habituels sont placés le 5, le crédit le 4, les autres prélèvements le 6 et la retraite le 28. La retraite du 28 est comptée une fois par mois. Les montants mensuels manquants sont repris du calendrier de référence. Un nouveau relevé « comptes » remplace le solde reporté.</p>
    <p>Les achats sont comptés à leur date. Le reste des enveloppes est réparti sur les jours restants. Les réservations ne sont pas déduites deux fois. Seules les ventes saisies en rentrée dans Budget sont comptées.</p>
    {#each month.plans as plan}
      <div class="part"><span>{plan.title}</span><b>{fmt(plan.limit)}</b></div>
    {/each}
  </details>
  <div class="head"><b>Jour par jour</b><button onclick={()=>all=!all}>{all?'Dates clés':'Tous les jours'}</button></div>
  {#key month.ym}
    {#each month.days as d}
      {@const turning=d.cash<0 && d.previous>=0 || d.cash>=0 && d.previous<0}
      {#if all||d.items.length||turning||d.day===1||d.day===month.days.length||d===low||focus===d.day}
        <details id={'forecast-day-'+d.day} class="event" class:highlight={d.day===focus} open={focus===d.day}>
          <summary>
            <span class="day">{d.day}</span>
            <span class="descr">{d.items.length===1?d.items[0].title:d.items.length?d.items.every(i=>i.value>0)?'Rentrées':d.items.every(i=>i.value<0)?'Paiements':d.items.length+' opérations':'Enveloppes'}<small>{sign(d.change)}</small></span>
            <b class:negative={d.cash<0}>{fmt(d.cash)}</b>
          </summary>
          <div class="part"><span>Avant</span><b>{fmt(d.previous)}</b></div>
          {#each d.items as item}<div class="part"><span>{item.title}{item.estimate?' · prévu':''}</span><b>{sign(item.value)}</b></div>{/each}
          {#if d.variable}<div class="part"><span>Enveloppes du jour</span><b>{sign(-d.variable)}</b></div>{/if}
        </details>
      {/if}
    {/each}
  {/key}
  <p>Simulation sur trois mois à partir du mois choisi dans Budget. Les dates clés masquent les jours sans opération particulière.</p>
{:else}<p>Calcul des trois mois…</p>{/if}
<style>
  h1{font-size:27px;letter-spacing:-.7px;margin:6px 0}
  .period,p,.axis,.part,small,.method{color:var(--c-text2);font-size:13px;line-height:1.45}
  p{margin:8px 0 14px}
  button{font:inherit;background:none;color:inherit;border:0;cursor:pointer;min-height:40px}
  .panel,.event,.method{border:1px solid var(--c-border);border-radius:16px;background:var(--c-surface);padding:12px}
  .panel{margin-top:14px}
  .lowest,.head,.part,.axis,.tabs,summary,.option{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .lowest{width:100%;text-align:left;color:var(--c-text2);font-size:13px}
  .lowest span+span{font-size:24px}
  strong{display:block;color:var(--c-green);font-size:26px;margin:3px 0 6px;letter-spacing:-.6px}
  .negative{color:var(--c-red)}
  svg{display:block;width:100%;max-height:144px}
  .axis span{flex:1;text-align:center}
  .warning{background:color-mix(in srgb,var(--c-red) 11%,var(--c-surface));font-size:13px;font-weight:600;margin-top:8px;border-radius:10px;width:100%}
  .option{justify-content:flex-start;min-height:46px;font-size:14px;cursor:pointer}
  input{width:21px;height:21px;accent-color:var(--c-accent)}
  .tabs{gap:4px;padding:4px;border-radius:14px;background:var(--c-surface2);margin:4px 0 12px}
  .tabs button{flex:1;min-width:0;font-size:13px;padding:8px 0;border-radius:11px;text-transform:capitalize}
  .tabs b{display:block;margin-top:4px;font-size:clamp(11px,3.2vw,15px);overflow-wrap:anywhere}
  .tabs [aria-pressed=true]{background:var(--c-surface);box-shadow:0 2px 6px #0001}
  .head{margin:6px 1px;font-size:14px}
  .head button{font-size:13px;text-decoration:underline}
  .method{margin:12px 0}
  summary{cursor:pointer;list-style:none}
  summary::-webkit-details-marker{display:none}
  summary:after{content:'⌄';color:var(--c-text2)}
  [open]>summary:after{transform:rotate(180deg)}
  .event{margin-bottom:6px;font-size:14px; font-variant-numeric:tabular-nums}
  .day{background:var(--c-surface2);padding:8px 0;text-align:center;border-radius:9px;min-width:32px;font-weight:bold}
  .descr,.part span{flex:1;min-width:0;overflow-wrap:anywhere}
  small{display:block;margin-top:2px}
  .part{margin:7px 0}
  .highlight{border-color:var(--c-accent)}
</style>
