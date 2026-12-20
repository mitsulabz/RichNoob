// Ordre des espèces, du pigeon au paon.
  export const stages = [
    ['Pigeon', '65758d aab5c5 505c75 47b8a5 ea9277'],
    ['Moineau', '985832 ffe0ac 75402c cf8749 f8ae43'],
    ['Poussin', 'ffcf27 fff09c e99523 fff8cb ff8423'],
    ['Rouge-gorge', '97644b ff6231 633d35 ff9a44 342438'],
    ['Hirondelle', '203457 fff5dd 10162e ff524c 252539'],
    ['Mésange', '2289d9 ffdc56 185795 65d4e5 31344f'],
    ['Canard colvert', '008776 aa673c 154956 ffeec7 ffd036'],
    ['Pic épeiche', '242438 fff5e7 13152b ef3449 45445c'],
    ['Grand-duc', '925737 ffc478 482943 f4ab51 ff9e23'],
    ['Macareux', '263043 ffffff 101827 ff732a ffaa22'],
    ['Martin-pêcheur', '059dc9 ff922a 0c447d 62faff 182545'],
    ['Cardinal', 'e82643 ff6550 831d39 2a1c30 ff9539'],
    ['Huppe fasciée', 'ed9952 ffd29c 302532 fff2dc 3b2232'],
    ['Cacatoès', 'fff7e6 ffeacf 97869e ffd337 494157'],
    ['Toucan', '202039 fff7c4 111127 ffc71e ff9036'],
    ['Perroquet', 'f54348 ffb332 186cc5 ffe13e ffad25'],
    ['Quetzal', '00ad82 f6334d 005474 62ffbe ffc931'],
    ['Paradisier', 'ffca3c a61c76 6e1248 ff7762 43e6a4'],
    ['Phénix', 'ff541e ffbe20 b21d43 fff584 ffd858'],
    ['Paon royal', '1664ed 192599 063993 13e4cf ffba36']
  ] as const;

export const neutral=9; // Macareux, niveau 10 sur 20
export const step=5; // points de budget par niveau

export function pace(date:Date,budget:number|null,left:number,closed=false){
  const days=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
  const remaining=closed?0:days-date.getDate()+1;
  const base=Math.round((budget??0)*100), cash=Math.round(left*100);
  const daily=remaining?Math.floor(Math.max(0,cash)/remaining)/100:0;
  // Comparer au solde prévu au début de la journée, sans arrondis intermédiaires.
  const gap=base>0 ? (cash*days-base*remaining)/(base*days) : 0;
  const offset=Math.sign(gap)*Math.round(Math.abs(gap)*100/step+1e-10);
  const level=cash<0?0:Math.min(stages.length-1,Math.max(0,neutral+offset));
  const mood=cash<0||gap<-.2?-2:gap<-.06?-1:gap>.24?2:gap>.06?1:0;
  return {remaining,daily,mood,level,gap};
}

export type Movement={id:string;amount:number};
export function transitions(date:Date,budget:number|null,left:number,added:Movement[],random= Math.random){
  // Supabase renvoie les opérations les plus récentes en premier.
  const changes:{level:number;shiny:boolean}[]=[];
  let cash=Math.round(left*100);
  for(const entry of added)cash+=Math.round(entry.amount*100);
  let before=pace(date,budget,cash/100).level;
  for(const entry of [...added].reverse()){
    cash-=Math.round(entry.amount*100);
    const after=pace(date,budget,cash/100).level;
    if(after!==before)changes.push({level:after,shiny:random()<.01});
    before=after;
  }
  return changes;
}

export type Entry={ym:string;amount:number;at:string};
export type Month={ym:string;budget:number};
export function records(months:Month[],rows:Entry[],today:string){
  const current=today.slice(0,7);
  const closed=months.filter(m=>m.ym<current&&m.budget>0).sort((a,b)=>a.ym.localeCompare(b.ym));
  const totals=new Map<string,number>();
  for(const r of rows){
    if(r.at<=today)totals.set(r.ym,(totals.get(r.ym)??0)-Math.round(r.amount*100));
  }
  return closed.reverse().map(({ym,budget})=>({
    ym,budget,left:(Math.round(budget*100)+(totals.get(ym)??0))/100
  }));
}
