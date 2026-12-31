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
assert.deepEqual(names(mixed), ['Taxi', 'courses', 'Cinéma']);
assert.deepEqual(mixed[1].holders, [holder]);
assert.equal(mixed[1].items.length, 1);
assert.deepEqual(budgetLines([]), []);
console.log('Ordre des catégories et des opérations validé');
