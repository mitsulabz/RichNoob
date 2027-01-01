import type { Purchase } from './supabase';

/* Catégories : un nom saisi « prag/essence » range la dépense dans la catégorie
   « prag ». Rien à stocker de plus, la catégorie vit dans le nom — l'historique
   existant reste donc lisible tel quel. */
export const splitName = (n: string) => {
  const i = String(n ?? '').indexOf('/');
  if (i <= 0) return { cat: '', label: String(n ?? ''), hasLabel: true };
  const cat = n.slice(0, i).trim();
  const label = n.slice(i + 1).trim();
  return cat ? { cat, label: label || cat, hasLabel: !!label } : { cat: '', label: n, hasLabel: true };
};

// « prag/ » sans libellé ni montant : marque-place qui fait exister la catégorie vide
export const isHolder = (p: Purchase) => p.amount === 0 && (limitOf(p) > 0 || (splitName(p.name).cat !== '' && !splitName(p.name).hasLabel));
export const EXTRAS = 'Trucs en plus';
export const EXTRAS_PREFIX = 'enplus';

export const categoryLabel = (name:string) =>
  name.charAt(0).toLocaleUpperCase('fr-FR') + name.slice(1);

export function newPurchaseName(input:string) {
  const name = input.trim();
  if (!name) return '';
  return (splitName(name).cat ? name : EXTRAS_PREFIX + '/' + name).slice(0,120);
}
export type Line = { kind: 'one'; p: Purchase }
  | { kind: 'cat'; cat: string; items: Purchase[]; holders: Purchase[]; total: number };
// Les lignes arrivent par date de création décroissante. La première saisie
// du mois encore présente (y compris une catégorie vide) fixe la position.
export function budgetLines(purchases: Purchase[], env = envelopes(purchases)): Line[] {
  const out: Line[] = [];
  const seen = new Map<string, Line & { kind: 'cat' }>();
  for (let i = purchases.length - 1; i >= 0; i--) {
    const p = purchases[i];
    // Regroupement visuel uniquement, sans réservation ni écriture supplémentaire.
    const assigned = env.find(p)?.cat ?? splitName(p.name).cat;
    const cat = [EXTRAS_PREFIX, EXTRAS.toLowerCase()].includes(assigned.toLowerCase())
      ? EXTRAS : assigned || (p.amount > 0 ? EXTRAS : '');
    if (!cat) { out.push({ kind: 'one', p }); continue; }
    const holder = isHolder(p);
    const key = cat.toLowerCase();
    const hit = seen.get(key);
    if (hit) {
      if (holder) hit.holders.push(p);
      else { hit.items.push(p); hit.total += p.amount; }
      continue;
    }
    const line: Line & { kind: 'cat' } = { kind: 'cat', cat,
      items: holder ? [] : [p], holders: holder ? [p] : [], total: holder ? 0 : p.amount };
    seen.set(key, line);
    out.push(line);
  }
  // Afficher les catégories et leur contenu du plus récent au plus ancien.
  for (const line of out) {
    if (line.kind === 'cat') {
      line.items.reverse();
      line.holders.reverse();
    }
  }
  return out.reverse();
}

// Une enveloppe est un marque-place mensuel à zéro euro, jamais une dépense.
// Les achats restent enregistrés à leur montant réel.
type Row = Pick<Purchase, 'name' | 'amount'>;
export function limitOf(p: Row) {
  if (p.amount !== 0) return 0;
  const {cat,label} = splitName(p.name);
  const match = cat && /^@budget (\d{1,6}(?:\.\d{1,2})?) EUR$/.exec(label);
  return match ? Math.round(Number(match[1]) * 100) : 0;
}
function categoryKey(s: string) {
  const key = s.trim().toLowerCase().normalize('NFC');
  if (/^comp[eèé]te$/.test(key)) return 'compète';
  if (/^m[eé]nage$/.test(key)) return 'ménage';
  if (/^p[eé]ages?$/.test(key)) return 'péages';
  return /^bouffe[\s-]*dehors$/.test(key) ? 'bouffe dehors' : key;
}

// Ordre des cartes uniquement. L'historique conserve son tri par création.
const cardOrder = ['courses', 'bouffe dehors', 'essence', 'péages', 'compète', 'ménage'];
function cardRank(key: string) {
  const index = cardOrder.indexOf(key);
  return index < 0 ? cardOrder.length : index;
}

export function envelopes<T extends Row>(rows: T[]) {
  const plans = new Map<string, {cat:string; limit:number; used:number; marker:T}>();
  for (const marker of rows) {
    const limit = limitOf(marker);
    if (!limit) continue;
    const {cat} = splitName(marker.name);
    plans.set(categoryKey(cat), {cat,limit,used:0,marker});
  }
  const find = (p: Row) => plans.get(categoryKey(splitName(p.name).cat || p.name));
  // Rejouer du plus ancien au plus récent pour isoler la part qui touche le portefeuille.
  const movements = rows.slice().reverse().map(p => {
    const plan = find(p);
    if (!plan || !p.amount) return p;
    const before = Math.max(0,plan.used - plan.limit);
    plan.used += Math.round(p.amount * 100);
    return {...p,amount:(Math.max(0,plan.used - plan.limit) - before)/100};
  }).reverse();
  const reserved = [...plans.values()].reduce((sum,p) => sum + Math.max(0,p.limit-p.used),0);
  const cards = [...plans.entries()]
    .sort(([a],[b]) => cardRank(a) - cardRank(b))
    .map(([key,plan]) => ({...plan, rank:cardRank(key)}));
  return {cards,find,movements,reserved:reserved/100};
}

export function monthlyReserves(rows: (Row & {ym:string})[]) {
  const months = new Map<string, Row[]>();
  for (const row of rows) {
    if (!months.has(row.ym)) months.set(row.ym, []);
    months.get(row.ym)!.push(row);
  }
  return new Map([...months].map(([ym,items]) => [ym,envelopes(items).reserved]));
}
