// Cash flow uses integer cents. Stored purchases use positive amounts for outflows.
export type Row = {ym:string; at:string; name:string; amount:number};
export type Rule = {name:string; title:string; kind:'opening'|'offset'|'monthly'|'envelope'|'dated'|'manual'; day:number; interval_days?:number|null; amount:number|null; start_ym:string};
export type Item = {title:string; value:number; estimate:boolean; loggias?:boolean};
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
  const dues:{ym:string;day:number;title:string;amount:number;late:boolean}[]=[];
  const resets=new Set<string>();
  for(let ym=start;ym<=monthAt(from,horizon-1);ym=monthAt(ym,1)){
    const [y,m]=ym.split('-').map(Number);
    const length=new Date(y,m,0).getDate();
    const rows=history.filter(r=>r.ym===ym);
    const daily=Array.from({length},()=>[] as Item[]);
    const plans=new Map<string,{title:string; limit:number; used:number}>();
    const entered=new Set<string>();
    const balances=rows.filter(r=>byName.get(norm(r.name))?.kind==='opening'||norm(r.name.split('/')[0])==='comptes');
    if(balances.length)resets.add(ym);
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
      if(defer && rule?.kind==='manual'){
        const amount=cents(r.amount);
        debt+=amount;
        if(amount>0 && /loggias/i.test(rule.title)){
          const day=Number(r.at.slice(8,10))||rule.day;
          const title=rule.title.split(' (dont')[0].replace(/ – virement$/i,'');
          const overdue=Number(/dont (\d+) € de retard/.exec(rule.title)?.[1]??0)*100;
          const late=Math.min(amount,overdue);
          if(late)dues.push({ym,day,title,amount:late,late:true});
          if(amount>late)dues.push({ym,day,title,amount:amount-late,late:false});
        }
        continue;
      }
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
    months.push({ym,opening,days,closing:cash,debt});
  }
  if(dues.length){
    // Réserver toutes les sorties à venir jusqu’au prochain solde bancaire saisi.
    const days=months.flatMap(m=>m.days);
    const floor=days.map(d=>d.cash);
    for(let i=days.length-2;i>=0;i--){
      const next=days[i+1];
      if(next.day!==1 || !resets.has(next.ym))floor[i]=Math.min(floor[i],floor[i+1]);
    }
    dues.sort((a,b)=>a.ym.localeCompare(b.ym)||a.day-b.day||Number(b.late)-Number(a.late)||a.title.localeCompare(b.title));
    let paid=0, deduction=0, index=0, cursor=0;
    for(const month of months){
      if(resets.has(month.ym))deduction=0;
      month.opening-=deduction;
      for(const d of month.days){
        d.previous-=deduction;
        while(d.ym>='2027-03' && cursor<dues.length){
          const due=dues[cursor];
          if(due.ym>d.ym || (due.ym===d.ym && due.day>d.day) || due.amount>floor[index]-deduction)break;
          // Conserver l’échéance d’origine même si le virement est décalé.
          const period=new Date(due.ym+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
          const label=due.late ? 'retard avant '+period
            : due.ym<d.ym ? period+' (retard)' : period+' (échéance)';
          d.items.push({title:due.title+' · '+label,value:-due.amount,estimate:true,loggias:true});
          d.change-=due.amount;
          paid+=due.amount;
          deduction+=due.amount;
          cursor++;
        }
        d.cash-=deduction;
        index++;
      }
      month.debt-=paid;
      month.closing-=deduction;
    }
  }
  return months.filter(m=>m.ym>=from);
}
