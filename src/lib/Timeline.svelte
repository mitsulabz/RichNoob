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
  const fullMonth=$derived(month ? new Date(month.ym+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long'}) : '');
  const label=(s:string,long=false)=>new Date(s+'-01T12:00:00').toLocaleDateString('fr-FR',{month:long?'long':'short',year:long?'numeric':undefined});
  const date=(d:{day:number;ym:string})=>d.day+' '+label(d.ym);
  async function load(){fail=false;try{rules=await loadRules(token)}catch{fail=true}}
  onMount(()=>{void load()});
  async function jump(d:typeof low){
    selected=months.findIndex(m=>m.ym===d.ym);focus=d.day;
    await tick();
    const row=document.getElementById('forecast-day-'+d.day);
    row?.scrollIntoView({block:'center',behavior:'smooth'});
  }
  const visible=$derived(month?.days.filter(d=>{
    const turning=(d.cash<0)!==(d.previous<0);
    const beforeDrop=d.cash>=0 && month.days[d.day]?.cash<0;
    return all || d.items.length || turning || beforeDrop || [1,15,25,month.days.length].includes(d.day) || d===low || d===first || focus===d.day;
  })??[]);
  let sheet:HTMLDialogElement;
  let start=$state(0), end=$state(1);
  const signed=(n:number)=>(n>0?'+':'')+fmt(n);
  const range=$derived(days.slice(start+1,end+1));
  const estimate=$derived(range.reduce((n,d)=>n+d.variable,0));
  const before=$derived(start<0?days[0]?.previous:days[start]?.cash);
  const after=$derived(days[end]?.cash);
  async function showRange(i:number){
    const at=days.indexOf(visible[i]);
    // Les soldes sont ceux du soir. À la fin des trois mois, montrer le dernier intervalle.
    const next=visible[i+1]??days[at+1];
    start=next?at:days.indexOf(visible[i-1]);
    end=next?days.indexOf(next):at;
    await tick();
    sheet.showModal();
    sheet.scrollTop=0;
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
  <div class="head">
    <b>{label(month.ym,true)}</b>
    <button class="days-toggle" onclick={()=>{all=!all;focus=0}}>{all?'Dates clés':'Tous les jours'}</button>
  </div>
  <table aria-label={'Soldes estimés de '+label(month.ym,true)}>
    <thead><tr><th scope="col">Date</th><th scope="col">Solde estimé</th></tr></thead>
    <tbody>
      {#each visible as d,i}
        <tr id={'forecast-day-'+d.day} class:highlight={d.day===focus} class:important={d===first || d===low}>
          <th scope="row"><button class="date-link" aria-haspopup="dialog" onclick={()=>showRange(i)}>{d.day} {fullMonth}<span aria-hidden="true"> ›</span></button></th>
          <td><span class="dot" class:loss={d.cash<0} aria-hidden="true"></span>{fmt(d.cash)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
  <dialog class="detail" bind:this={sheet} aria-labelledby="range-title">
    <div class="sheet-head"><h2 id="range-title">Variation du solde</h2>
      <button onclick={()=>sheet.close()} aria-label="Fermer le détail">×</button>
    </div>
    {#if days[end]}
      <div class="bounds">
        <label>Départ
          <select bind:value={start} aria-label="Date de départ">
            <option value={-1}>Ouverture</option>
            {#each days.slice(0,end) as d,i}<option value={i}>{date(d)}</option>{/each}
          </select>
          <b>{fmt(before)}</b>
        </label>
        <label>Arrivée
          <select bind:value={end} aria-label="Date d’arrivée">
            {#each days.slice(start+1) as d,i}<option value={start+1+i}>{date(d)}</option>{/each}
          </select>
          <b>{fmt(after)}</b>
        </label>
      </div>
      <div class="change"><span>Variation</span><strong class:negative={after<before}>{signed(after-before)}</strong></div>
      <p>Opérations {range.length===1?'du '+date(range[0]):'du '+date(range[0])+' au '+date(days[end])+' inclus'}.</p>
      {#each range as day}
        {@const reset=day.previous-(days[days.indexOf(day)-1]?.cash??day.previous)}
        {#if day.items.length || reset}
          <h3>{date(day)}</h3>
          {#if reset}<div class="movement"><span>Ajustement du solde initial</span><b>{signed(reset)}</b></div>{/if}
          {#each day.items as item}
            <div class="movement"><span>{item.title}{#if item.estimate}<small>Prévision</small>{/if}</span><b class:credit={item.value>0}>{signed(item.value)}</b></div>
          {/each}
        {/if}
      {/each}
      {#if estimate}
        <div class="movement estimated"><span>Dépenses courantes<small>Part estimée des enveloppes sur la période</small></span><b>{signed(-estimate)}</b></div>
      {:else if !range.some(d=>d.items.length) && after===before}
        <p>Aucune opération sur cette période.</p>
      {/if}
    {/if}
  </dialog>
{:else}<p>Calcul des trois mois…</p>{/if}
<style>
  h1{font-size:27px;letter-spacing:-.7px;margin:6px 0}
  .period,p,.axis{color:var(--c-text2);font-size:13px;line-height:1.45}
  p{margin:8px 0 14px}
  button{font:inherit;background:none;color:inherit;border:0;cursor:pointer;min-height:40px}
  .panel{border:1px solid var(--c-border);border-radius:16px;background:var(--c-surface);padding:12px}
  .panel{margin-top:14px}
  .lowest,.head,.axis,.tabs,.option{display:flex;align-items:center;justify-content:space-between;gap:8px}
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
  .head b:first-letter{text-transform:uppercase}
  table{width:100%;border-collapse:collapse;font-size:clamp(14px,4vw,16px);font-variant-numeric:tabular-nums}
  th,td{padding:12px 4px;text-align:left;border-bottom:1px solid var(--c-border)}
  thead th{padding-top:6px;border-color:color-mix(in srgb,var(--c-text) 20%,var(--c-surface));font-size:14px}
  th:last-child,td{text-align:right}
  tbody th{font-weight:400}
  .important th,.important td{font-weight:700}
  .highlight{background:color-mix(in srgb,var(--c-accent) 14%,var(--c-surface))}
  .dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--c-green);margin-right:7px;vertical-align:1px}
  .dot.loss{background:var(--c-red)}
  tbody tr{position:relative}
  tbody th{padding-block:0}
  .date-link{font:inherit;text-align:left;min-height:44px}
  .date-link span{margin-left:5px;color:var(--c-text2)}
  .date-link::after{content:'';position:absolute;inset:0}
  :global(body:has(dialog.detail[open])),:global(html:has(dialog.detail[open])){overflow:hidden}
  .detail{position:fixed;inset:auto 0 0;margin:0 auto;width:100%;max-width:560px;max-height:88dvh;overflow-y:auto;overscroll-behavior:contain;border:0;border-radius:22px 22px 0 0;background:var(--c-bg);color:var(--c-text);padding:0 16px calc(22px + env(safe-area-inset-bottom,0px));font-size:14px;font-variant-numeric:tabular-nums}
  .detail::backdrop{background:#08071899}
  .sheet-head,.movement,.change{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .sheet-head{position:sticky;top:0;padding:12px 0;background:var(--c-bg)}
  h2{font-size:20px;letter-spacing:-.4px}
  .sheet-head button{width:42px;height:42px;border-radius:50%;background:var(--c-surface2);font-size:23px}
  .bounds{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .bounds label{font-size:12px;color:var(--c-text2)}
  .bounds b{font-size:clamp(14px,4vw,18px);color:var(--c-text);overflow-wrap:anywhere}
  select{display:block;width:100%;font:inherit;font-size:16px;min-height:42px;border:1px solid var(--c-border);border-radius:11px;padding:6px;color:var(--c-text);background:var(--c-surface);margin:5px 0 9px}
  .change{padding:10px 12px;border-radius:12px;background:var(--c-surface2);margin:14px 0 8px;font-weight:600}
  .change strong{font-size:19px;margin:0}
  h3{margin:18px 0 4px;font-size:14px}
  .movement{padding:10px 0;border-bottom:1px solid var(--c-border)}
  .movement span{min-width:0;overflow-wrap:anywhere}
  .movement b{white-space:nowrap}
  .movement small{display:block;color:var(--c-text2);margin-top:3px}
  .credit{color:var(--c-green)}
  .estimated{margin-top:10px}
</style>
