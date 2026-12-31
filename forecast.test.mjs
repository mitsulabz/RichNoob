import assert from 'node:assert/strict';
import {project,monthAt} from './src/lib/forecast.ts';
const ym='2030-12';
const rule=(name,kind,day,amount=null)=>({name,title:name,kind,day,amount,start_ym:ym});
const rules=[rule('comptes/Test','opening',1),rule('Retraite','monthly',28,-100),rule('Déjà reçu','offset',1),
  rule('Charges','monthly',6,60),rule('Facture','dated',20),rule('Manuel','manual',1),rule('Courses','envelope',1,31)];
const row=(name,amount,at=ym+'-01')=>({ym:at.slice(0,7),at,name,amount});
const rows=[row('comptes/Test',-500),row('Retraite',-100),row('Déjà reçu',100),row('Charges',70),row('Facture',450),row('Manuel',50),row('Courses/@budget 31.00 EUR',0)];
const run=(entries,defer=false,today='2030-11-30')=>project(entries,rules,ym,today,defer);
const [dec,jan,feb]=run(rows);
assert.equal(monthAt(ym,1),'2031-01');
assert.equal(dec.days[19].cash,-10100);
assert.equal(dec.closing,-100);
assert.equal(jan.opening,-100);
assert.equal(jan.closing,800);
assert.equal(feb.closing,1700);
assert.equal(feb.days.length,28);
const withDelay=run(rows,true);
assert.equal(withDelay[2].debt,5000);
assert.equal(withDelay[2].closing,6700);
assert.equal(run([...rows,row('Courses/Test',12)])[0].closing,-100);
assert.equal(run([...rows,row('Courses/Test',32)])[0].closing,-200);
assert.equal(run([...rows,row('Charges',65,'2031-01-06')])[1].closing,300);
assert.equal(run([...rows,row('comptes/Test',-10,'2031-01-01')])[1].opening,1000);
assert.equal(run(rows,false,'2030-12-10')[0].days[8].change,0);
assert.equal(run(rows,false,'2030-12-10')[0].closing,-100);
console.log('Chronologie sur trois mois validée');

const recurring={name:'Service',title:'Service',kind:'envelope',day:13,start_ym:'2027-01',interval_days:14,amount:20};
const entries=[row('Service/@budget 99.00 EUR',0,'2027-01-01'),row('Courses/@budget 50 EUR',0,'2027-01-01')];
const simulate=(r)=>project(r,[recurring],'2027-01','2026-12-31');
const schedule=simulate(entries);
assert.deepEqual(schedule.map(m=>m.days.filter(d=>d.change).map(d=>d.day)),[[6,13,27],[10,24],[10,24]]);
assert.equal(schedule[0].closing,-9000);
assert.equal(simulate([...entries,row('Service/Test',20,'2027-01-13')])[0].closing,-9000);
assert.equal(simulate([...entries,row('Courses/Test',60,'2027-01-10')])[0].closing,-10000);
assert.deepEqual(project([],[recurring],'2027-06','2027-06-01')[0].days.filter(d=>d.change).map(d=>d.day),[2,16,30]);
console.log('Échéances et mois à trois passages validés');

// Le report reste valable si la fenêtre de trois mois avance.
const shifted=project(rows,rules,'2031-01','2031-01-01',true);
assert.equal(shifted[0].opening,withDelay[0].closing);
assert.equal(shifted[0].debt,5000);

const annual=project(entries,[recurring],'2027-01','2026-12-31',true,12);
assert.equal(annual.length,12);
assert.equal(annual.at(-1).ym,'2027-12');
assert.equal(annual.flatMap(m=>m.days).length,365);
for(let i=1;i<12;i++) assert.equal(annual[i].opening,annual[i-1].closing);
const visits=annual.flatMap(m=>m.days.filter(d=>d.items.some(i=>i.title==='Service')));
assert.equal(visits.length,26);
for(const v of visits)assert.equal(new Date(v.ym+'-'+String(v.day).padStart(2,'0')+'T12:00:00').getDay(),3);
console.log('Douze mois et reports validés');

const old='Loggias 2e (dont 600 € de retard)', next='Loggias 2e';
const manual=[old,next].map(name=>({...rule(name,'manual',1),start_ym:'2027-01'}));
const flow=[row('comptes/Test',-1500,'2027-01-01'),row(old,1200,'2027-01-01'),
  row('Charge',800,'2027-03-06'),row('Revenu',-500,'2027-03-28'),
  row(next,600,'2027-04-01'),row('Revenu',-600,'2027-04-05')];
const auto=project(flow,manual,'2027-01','2026-12-31',true,12);
assert.deepEqual(auto.slice(0,4).map(m=>m.debt),[120000,120000,0,0]);
assert.deepEqual(auto.flatMap(m=>m.days.filter(d=>d.items.some(i=>i.loggias)).map(d=>[m.ym,d.day,d.cash])),
  [['2027-03',1,90000],['2027-03',28,0],['2027-04',5,0]]);
assert.equal(auto[2].days[0].items[0].title,next+' · retard avant janvier 2027');
assert.equal(auto[2].days[5].cash,10000);
assert.equal(project(flow,manual,'2027-04','2027-04-01',true)[0].opening,0);
assert.equal(project(flow,manual,'2027-01','2026-12-31',false)[0].closing,30000);
for(const m of auto)for(const d of m.days)assert.equal(d.previous+d.change,d.cash);
console.log('Rattrapage des Loggias validé');

const april=project([row(next,600,'2027-01-01'),row(next,600,'2027-04-01'),
  row('Revenu',-1200,'2027-04-05')],manual,'2027-01','2026-12-31',true,12)[3];
assert.deepEqual(april.days[4].items.filter(i=>i.loggias).map(i=>i.title),
  ['Loggias 2e · janvier 2027 (retard)','Loggias 2e · avril 2027 (échéance)']);
assert.equal(april.closing,0);
