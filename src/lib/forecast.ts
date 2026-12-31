// Cash flow uses integer cents. Stored purchases use positive amounts for outflows.
export type Row = {ym:string; at:string; name:string; amount:number};
export type Rule = {name:string; title:string; kind:'opening'|'offset'|'monthly'|'envelope'|'dated'|'manual'; day:number; interval_days?:number|null; amount:number|null; start_ym:string};
export type Item = {title:string; value:number; estimate:boolean};
const cents=(n:number)=>Math.round(n*100);
const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s-]/g,'').replace(/^peages?$/,'peages');
export function monthAt(ym:string,n:number){
  const [y,m]=ym.split('-').map(Number);
  const d=new Date(y,m-1+n,1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
}
export function project(history:Row[],rules:Rule[],from:string,_today:string,defer=false,horizon=3){
  const start=rules.map(r=>r.start_ym).sort()[0];
  if(!start || from<start)return [];
  const byName=new Map(rules.filter(r=>r.kind!=='envelope').map(r=>[norm(r.name),r]));
  let cash=0, debt=0;
  const months=[];
  for(let ym=start;ym<=monthAt(from,horizon-1);ym=monthAt(ym,1)){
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
      if(r.kind==='envelope' && !r.interval_days && ym>r.start_ym)
        plans.set(norm(r.name),{title:r.title,limit:cents(r.amount!),used:0});
    }
    for(const r of rows){
      const marker=/^([^/]+)\/@budget (\d+(?:\.\d+)?) EUR$/.exec(r.name);
      if(!r.amount && marker)plans.set(norm(marker[1]),{title:marker[1],limit:cents(Number(marker[2])),used:0});
    }
    // Les échéances espacées suivent le calendrier civil, même au changement d'heure.
    const periodic=new Set<string>();
    for(const rule of rules){
      if(rule.kind!=='envelope'||!rule.interval_days||ym<rule.start_ym)continue;
      const key=norm(rule.name);
      periodic.add(key);
      const [year,month]=rule.start_ym.split('-').map(Number);
      const origin=Date.UTC(year,month-1,rule.day);
      const cost=cents(rule.amount!);
      let limit=0;
      for(let d=1;d<=length;d++){
        const elapsed=(Date.UTC(y,m-1,d)-origin)/86400000;
        if(elapsed>=0 && elapsed%rule.interval_days===0){
          daily[d-1].push({title:rule.title,value:-cost,estimate:true});
          limit+=cost;
        }
      }
      plans.set(key,{title:rule.title,limit,used:0});
    }
    const total=[...plans].reduce((sum,[key,plan])=>sum+(periodic.has(key)?0:plan.limit),0);
    if(total)daily[5].push({title:'Budgets du mois',value:-total,estimate:true});
    // Le montant réservé couvre les achats. Seul le dépassement modifie le solde.
    for(const r of rows.slice().sort((a,b)=>a.at.localeCompare(b.at))){
      if(!r.amount||balances.includes(r))continue;
      const key=norm(r.name), rule=byName.get(key);
      // The starting account balances already contain the previous pension.
      // Its offset is a bookkeeping entry, while the new pension arrives this month.
      if(rule?.kind==='offset')continue;
      entered.add(key);
      if(defer && rule?.kind==='manual'){debt+=cents(r.amount);continue}
      const plan=plans.get(norm(r.name.split('/')[0]));
      let value=-cents(r.amount);
      if(plan){
        const excess=Math.max(0,plan.used-plan.limit);
        plan.used-=value;
        value=excess-Math.max(0,plan.used-plan.limit);
        if(!value)continue;
      }
      const booked=Number(r.at.slice(8,10))||1;
      const day=Math.min(length,booked===1 && rule ? rule.day : booked);
      daily[day-1].push({title:plan?'Dépassement · '+r.name:rule?.title??r.name,value,estimate:day!==booked});
    }
    for(const rule of rules){
      if(rule.kind==='monthly' && ym>rule.start_ym && !entered.has(norm(rule.name)))
        daily[rule.day-1].push({title:rule.title,value:-cents(rule.amount!),estimate:true});
    }
    const days=daily.map((items,i)=>{
      const day=i+1, previous=cash;
      const change=items.reduce((v,item)=>v+item.value,0);
      cash+=change;
      return {ym,day,previous,items,change,cash};
    });
    if(ym>=from)months.push({ym,opening,days,closing:cash,debt});
  }
  return months;
}
