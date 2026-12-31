// Cash flow uses integer cents. Stored purchases use positive amounts for outflows.
export type Row = {ym:string; at:string; name:string; amount:number};
export type Rule = {name:string; title:string; kind:'opening'|'offset'|'monthly'|'envelope'|'dated'|'manual'; day:number; amount:number|null; start_ym:string};
export type Item = {title:string; value:number; estimate:boolean};
const cents=(n:number)=>Math.round(n*100);
const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]/g,'').replace(/^peages?$/,'peages');
export function monthAt(ym:string,n:number){
  const [y,m]=ym.split('-').map(Number);
  const d=new Date(y,m-1+n,1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
}
export function project(history:Row[],rules:Rule[],from:string,today:string,defer=false){
  const start=rules.map(r=>r.start_ym).sort()[0];
  if(!start || from<start)return [];
  const byName=new Map(rules.filter(r=>r.kind!=='envelope').map(r=>[norm(r.name),r]));
  let cash=0, debt=0;
  const months=[];
  for(let ym=start;ym<=monthAt(from,2);ym=monthAt(ym,1)){
    const [y,m]=ym.split('-').map(Number);
    const length=new Date(y,m,0).getDate();
    const rows=history.filter(r=>r.ym===ym);
    const daily=Array.from({length},()=>[] as Item[]);
    const plans=new Map<string,{title:string; limit:number; used:number}>();
    const entered=new Set<string>();
    const balances=rows.filter(r=>byName.get(norm(r.name))?.kind==='opening'||norm(r.name.split('/')[0])==='comptes');
    if(balances.length)cash=balances.reduce((v,r)=>v-cents(r.amount),0);
    const opening=cash;
    for(const r of rules){
      if(r.kind==='envelope' && ym>r.start_ym)
        plans.set(norm(r.name),{title:r.title,limit:cents(r.amount!),used:0});
    }
    for(const r of rows){
      const marker=/^([^/]+)\/@budget (\d+(?:\.\d+)?) EUR$/.exec(r.name);
      if(!r.amount && marker)plans.set(norm(marker[1]),{title:marker[1],limit:cents(Number(marker[2])),used:0});
    }
    for(const r of rows){
      if(!r.amount||balances.includes(r))continue;
      const key=norm(r.name), rule=byName.get(key);
      // The starting account balances already contain the previous pension.
      // Its offset is a bookkeeping entry, while the new pension arrives this month.
      if(rule?.kind==='offset')continue;
      entered.add(key);
      if(defer && rule?.kind==='manual' && ym>=from){debt+=cents(r.amount);continue}
      const plan=plans.get(norm(r.name.split('/')[0]));
      if(plan)plan.used+=cents(r.amount);
      const booked=Number(r.at.slice(8,10))||1;
      const day=Math.min(length,booked===1 && rule ? rule.day : booked);
      daily[day-1].push({title:rule?.title??r.name,value:-cents(r.amount),estimate:day!==booked});
    }
    for(const rule of rules){
      if(rule.kind==='monthly' && ym>rule.start_ym && !entered.has(norm(rule.name)))
        daily[rule.day-1].push({title:rule.title,value:-cents(rule.amount!),estimate:true});
    }
    // Forecast only the unused part of each envelope. Actual purchases keep their dates.
    const left=[...plans.values()].reduce((v,p)=>v+Math.max(0,p.limit-p.used),0);
    const first=ym===today.slice(0,7)?Number(today.slice(8)):1;
    const spread=ym<today.slice(0,7)?0:left;
    const share=(day:number)=>Math.round(spread*Math.max(0,day-first+1)/(length-first+1));
    const days=daily.map((items,i)=>{
      const day=i+1, previous=cash;
      const variable=share(day)-share(day-1);
      const change=items.reduce((v,item)=>v+item.value,0)-variable;
      cash+=change;
      return {ym,day,previous,items,variable,change,cash};
    });
    if(ym>=from)months.push({ym,opening,days,closing:cash,debt,spread,plans:[...plans.values()]});
  }
  return months;
}
