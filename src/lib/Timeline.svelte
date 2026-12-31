<script lang="ts">
  import {onMount,tick} from 'svelte';
  import {loadRules} from './supabase';
  import {project,type Rule,type Row} from './forecast';
  let {history,today,ym,token}:{history:Row[];today:string;ym:string;token:string}=$props();
  let rules=$state<Rule[]>([]), fail=$state(false), defer=$state(true), selected=$state(0), all=$state(false), focus=$state(0);
  const anchor=$derived(rules.map(r=>r.start_ym).sort()[0]||today.slice(0,7));
  const target=$derived(ym<anchor ? anchor : ym);
  const from=$derived(target.slice(0,4)+'-01');
  const months=$derived(project(history,rules,from,today,defer,12));
  $effect(()=>{
    const initial=target;
    selected=Number(initial.slice(5))-1;
    expanded='';
    focus=0;
  });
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
    expanded='';selected=months.findIndex(m=>m.ym===d.ym);focus=d.day; if(!changed(d))all=true;
    await tick();
    const row=document.getElementById('forecast-day-'+d.day);
    row?.scrollIntoView({block:'center',behavior:'smooth'});
  }
  // Comparer les soldes en centimes, y compris au passage d'un mois au suivant.
  function changed(d:typeof low){
    const previous=d.day===1 ? days[days.indexOf(d)-1]?.cash : d.previous;
    return d.items.some(item=>item.loggias) || d.cash!==(previous??d.previous);
  }
  const visible=$derived(month?.days.filter(d=>all||changed(d))??[]);
  let expanded=$state('');
  const signed=(n:number)=>(n>0?'+':'')+fmt(n);
  function transactions(day:typeof low){
    const previous=day.day===1 ? days[days.indexOf(day)-1]?.cash : undefined;
    if(previous===undefined || previous===day.previous)return day.items;
    return [{title:'Ajustement du solde initial',value:day.previous-previous,estimate:false},...day.items];
  }
  async function toggleDate(key:string,button:HTMLButtonElement){
    expanded=expanded===key?'':key;
    await tick();
    if(expanded===key && button.getBoundingClientRect().top<0)
      button.scrollIntoView({block:'start'});
  }
</script>

<h1>Chronologie</h1>
{#if fail}
  <button onclick={load}>Prévisions indisponibles · Réessayer</button>
{:else if month}
  <div class="period">Janvier – décembre {from.slice(0,4)}</div>
  <div class="panel">
    <button class="lowest" onclick={()=>jump(low)}>
      <span>Point bas · {date(low)}<strong class:negative={low.cash<0}>{fmt(low.cash)}</strong></span>
      <span aria-hidden="true">›</span>
    </button>
    <svg viewBox="0 0 320 96" role="img" aria-label="Solde quotidien estimé sur l’année">
      <defs>
        <linearGradient id="cashline" x1="0%" x2="0%" y1="0%" y2="100%" gradientUnits="userSpaceOnUse">
          <stop offset={y(0)/96} stop-color="var(--c-green)"/>
          <stop offset={y(0)/96} stop-color="var(--c-red)"/>
        </linearGradient>
      </defs>
      <line x1="2" x2="318" y1={y(0)} y2={y(0)} stroke="currentColor" opacity=".4" stroke-dasharray="3 4"/>
      <rect x={x(days.indexOf(month.days[0]))} y="0" width={312*month.days.length/days.length} height="95" fill="var(--c-accent)" opacity=".12"/>
      {#each months.slice(1) as m}
        {@const pos=x(days.indexOf(m.days[0]))}
        <line x1={pos} x2={pos} y1="0" y2="95" stroke="currentColor" opacity=".14"/>
      {/each}
      <polyline points={days.map((d,i)=>x(i)+','+y(d.cash)).join(' ')} fill="none" stroke="url(#cashline)" stroke-linejoin="round" stroke-width="1.7"/>
      <circle cx={x(days.indexOf(low))} cy={y(low.cash)} r="4" fill={low.cash<0?'var(--c-red)':'var(--c-green)'}/>
    </svg>
    <div class="axis">{#each months as m}<span class:chosen={month.ym===m.ym}>{label(m.ym)[0].toUpperCase()}</span>{/each}</div>
    {#if first}
      <button class="warning" onclick={()=>jump(first)}>Solde négatif dès le {date(first)} · {fmt(first.cash)} ›</button>
    {:else}<p>Solde positif ou nul sur l’année.</p>{/if}
  </div>
  <label class="option"><input type="checkbox" bind:checked={defer} onchange={()=>{expanded='';focus=0}}/>charge des loggias pas payée jusqu'a nouvel ordre</label>
  {#if defer && month.debt>0}<p>Loggias · {fmt(month.debt)} restent à prévoir fin {label(month.ym)}</p>{/if}
  <div class="head"><b>Soldes de fin de mois</b></div>
  <div class="tabs">
    {#each months as m,i}
      <button aria-pressed={i===selected} onclick={()=>{expanded='';selected=i;focus=0}}>
        {label(m.ym)}<b class:negative={m.closing<0}>{fmt(m.closing)}</b>
      </button>
    {/each}
  </div>
  <div class="head">
    <b>{label(month.ym,true)}</b>
    <button class="days-toggle" onclick={()=>{expanded='';all=!all;focus=0}}>{all?'Dates clés':'Tous les jours'}</button>
  </div>
  <table aria-label={'Soldes estimés de '+label(month.ym,true)}>
    <thead><tr><th scope="col">Date</th><th scope="col">Solde estimé</th></tr></thead>
    {#each visible as d (d.ym+'-'+d.day)}
      {@const key=d.ym+'-'+d.day}
      {@const open=expanded===key}
      <tbody class:opened={open}>
        <tr id={'forecast-day-'+d.day} class:highlight={d.day===focus} class:important={d===first || d===low}>
          <th scope="rowgroup">
            <button class="date-link" aria-expanded={open} aria-controls={open?'entries-'+key:undefined} onclick={e=>toggleDate(key,e.currentTarget)}>{d.day} {fullMonth}<span aria-hidden="true"> ›</span></button>
          </th>
          <td><span class="dot" class:loss={d.cash<0} aria-hidden="true"></span>{fmt(d.cash)}</td>
        </tr>
        {#if open}
          <tr id={'entries-'+key} class="inline-detail">
            <td colspan="2">
              {#each transactions(d) as item}
                <div class="movement">
                  <span>{item.title}</span>
                  <b class:credit={item.value>0}>{signed(item.value)}</b>
                </div>
              {:else}
                <div class="movement">Aucune transaction ce jour-là.</div>
              {/each}
            </td>
          </tr>
        {/if}
      </tbody>
    {:else}
      <tbody><tr><td colspan="2" class="unchanged">Solde inchangé ce mois-ci</td></tr></tbody>
    {/each}
  </table>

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
  .axis{gap:0}.axis span{flex:1;text-align:center;font-size:11px}.axis .chosen{color:var(--c-text);font-weight:800}
  .warning{background:color-mix(in srgb,var(--c-red) 11%,var(--c-surface));font-size:13px;font-weight:600;margin-top:8px;border-radius:10px;width:100%}
  .option{justify-content:flex-start;min-height:46px;font-size:14px;cursor:pointer}
  input{width:21px;height:21px;accent-color:var(--c-accent)}
  .tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;border-radius:14px;background:var(--c-surface2);margin:4px 0 12px}
  .tabs button{flex:1;min-width:0;font-size:13px;padding:8px 0;border-radius:11px;text-transform:capitalize}
  .tabs b{display:block;margin-top:4px;font-size:clamp(11px,3.25vw,15px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .tabs [aria-pressed=true]{outline:1.5px solid var(--c-accent);background:var(--c-surface);box-shadow:0 2px 6px #0001}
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
  tbody th{padding-block:0}
  .date-link{font:inherit;text-align:left;min-height:44px}
  .date-link span{margin-left:5px;color:var(--c-text2)}
  .date-link{scroll-margin-top:12px}
  .date-link span{display:inline-block}
  .date-link[aria-expanded=true] span{transform:rotate(90deg)}
  .inline-detail td{text-align:left;padding:0 6px 0 16px}
  .movement{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:10px 0;font-size:14px;color:var(--c-text2)}
  .movement+.movement{border-top:1px solid var(--c-border)}
  .movement span{min-width:0;overflow-wrap:anywhere}
  .movement b{white-space:nowrap;font-weight:600;color:var(--c-text)}
  .movement .credit{color:var(--c-green)}
  .unchanged{text-align:center;color:var(--c-text2)}
  .opened{background:color-mix(in srgb,var(--c-accent) 7%,var(--c-surface))}
  .opened tr:first-child>*{border-bottom:0}
  .opened .inline-detail td{border-left:3px solid var(--c-accent);padding-bottom:5px}
  .opened .date-link{font-weight:700}
  .date-link[aria-expanded=true] span{display:inline-block;transform:rotate(90deg)}
</style>
