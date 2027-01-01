import assert from 'node:assert/strict';
import { budgetLines } from './src/lib/budgetLines.ts';

const row = (name, amount = 1) => ({ name, amount });
const names = lines => lines.map(l => l.kind === 'cat' ? l.cat : l.p.name);
const initial = [row('prélèvements/Box'), row('revenus/Retraite', -100), row('comptes/CE')];
const correction = row('Revenus/Correction', 100);
const after = budgetLines([correction, ...initial]);
assert.deepEqual(names(after), ['prélèvements', 'revenus', 'comptes']);
assert.deepEqual(names(after), names(budgetLines(initial)));
assert.deepEqual(after[1].items, [correction, initial[1]]);
assert.equal(after[1].total, 0);
const holder = row('courses/', 0);
const mixed = budgetLines([row('courses/Pain'), row('Taxi'), holder, row('Cinéma')]);
assert.deepEqual(names(mixed), ['courses', 'Trucs en plus']);
assert.deepEqual(mixed[0].holders, [holder]);
assert.equal(mixed[0].items.length, 1);
assert.deepEqual(budgetLines([]), []);
console.log('Ordre des catégories et des opérations validé');

import { envelopes, monthlyReserves } from './src/lib/budgetLines.ts';
const limits = [row('Courses/@budget 1200.00 EUR',0), row('Bouffe dehors/@budget 300.00 EUR',0)];
function check(wallet, ...expenses) {
  const rows = [...expenses, ...limits];
  const {reserved, movements} = envelopes(rows);
  const gross = rows.reduce((a,r)=>a+Math.round(r.amount*100),0);
  assert.equal(625659-gross-Math.round(reserved*100), Math.round(wallet*100));
  assert.equal(475659-movements.reduce((a,r)=>a+Math.round(r.amount*100),0),Math.round(wallet*100));
}
check(4756.59);
check(4756.59,row('courses/Carrefour',1199.99),row('BouffeDehors/Midi',300));
check(4756.59,row('Courses',1200));
check(4756.58,row('courses/Fin',0.02),row('Courses/Début',1199.99));
check(4736.59,row('Bouffe dehors/Pizza',320),row('Courses/',12));
check(4706.59,row('BouffeDehors/Soir',330),row('Courses/Test',1220));
check(4756.59,row('Courses/Retour',-30),row('Courses/Test',1220));
check(4746.59,row('Taxi',10));
assert.deepEqual(budgetLines([row('BouffeDehors/Test',3),...limits]).map(l=>l.items.length),[0,1]);
assert.equal(monthlyReserves([...limits.map(p=>({...p,ym:'2027-01'})),{...row('Courses/test',20),ym:'2026-12'}]).get('2027-01'),1500);
console.log('Enveloppes validées');

const car = [row('Essence/@budget 100.00 EUR',0), row('Péages/@budget 50.00 EUR',0)];
assert.equal(envelopes([...car,...limits]).reserved,1650);
for (const label of ['Peages','peage','Péage','PÉAGES','Péages']) {
  const trips = [row(label+'/Autoroute',51), row('essence/Plein',80), ...car];
  const result = envelopes(trips);
  assert.equal(result.reserved,20);
  assert.deepEqual(result.movements.map(p=>p.amount),[1,0,0,0]);
  assert.equal(budgetLines(trips).length,2);
}
assert.equal(envelopes([row('Essence/Plein',105), ...car]).reserved,50);
console.log('Enveloppes voiture validées');

const monthly = [row('Ménage/@budget 200.00 EUR',0), row('Compète/@budget 400.00 EUR',0)];
const january = [...monthly, ...car, ...limits];
const order = ['Courses','Bouffe dehors','Essence','Péages','Compète','Ménage'];
for(const data of [january, [...january].reverse()]) {
  const plan = envelopes(data);
  assert.deepEqual(plan.cards.map(c=>c.cat),order);
  assert.equal(plan.reserved,2250);
}
const extra = envelopes([row('menage/Aide',80),row('compete/Train',405),...january]);
assert.deepEqual(extra.cards.map(c=>c.cat),order);
assert.deepEqual(extra.movements.slice(0,2).map(p=>p.amount),[0,5]);
assert.equal(envelopes(monthly).reserved,600);
assert.equal(envelopes([row('Loisirs/@budget 10 EUR',0), ...january]).cards.at(-1).cat,'Loisirs');
console.log('Ordre des six enveloppes validé');

assert.deepEqual(mixed[1].items.map(p=>p.name),['Taxi','Cinéma']);
const miscRows=[row('Taxi',8.4),row('Trucs en plus/Cadeau',12),row('Remboursement',-3),
  row('Essence',20),row('Courses/Pain',2),row('Vide',0),...car,...limits];
const misc=budgetLines(miscRows).find(l=>l.cat==='Trucs en plus');
assert.equal(misc.total,20.4);
assert.equal(misc.items.length,2);
assert.equal(envelopes(miscRows).reserved,1628);
assert.equal(envelopes(miscRows).movements[0].amount,8.4);
assert.equal(budgetLines([row('Taxi',42)])[0].total,42);
assert.equal(budgetLines([row('Courses/Taxi',42)])[0].cat,'Courses');
console.log('Trucs en plus validé');

const groups=budgetLines([row('enplus/Taxi',10),row('EnPlus/Livre',5),row('Trucs en plus/Café',2),
  row('Divers',3),row('voiture/BMW',25),row('clinique/Clinique',50)]);
assert.deepEqual(groups.map(l=>[l.cat,l.total]),[['Trucs en plus',20],['voiture',25],['clinique',50]]);

import {categoryLabel,newPurchaseName} from './src/lib/budgetLines.ts';
assert.equal(categoryLabel('épargne CE'),'Épargne CE');
assert.equal(categoryLabel('voiture'),'Voiture');
assert.equal(newPurchaseName(' Taxi '),'enplus/Taxi');
assert.equal(newPurchaseName('enplus/Café'),'enplus/Café');
assert.equal(newPurchaseName('voiture/BMW'),'voiture/BMW');
assert.equal(newPurchaseName('Courses/'),'Courses/');
assert.equal(newPurchaseName('Courses'),'enplus/Courses');
assert.equal(newPurchaseName('a'.repeat(120)).length,120);
const autoRows=[row(newPurchaseName('Taxi'),12),row(newPurchaseName('Remboursement'),-5)];
assert.equal(budgetLines(autoRows)[0].total,7);
assert.equal(envelopes(autoRows).reserved,0);
