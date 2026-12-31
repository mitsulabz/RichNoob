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
export const isHolder = (p: Purchase) => splitName(p.name).cat !== '' && !splitName(p.name).hasLabel && p.amount === 0;
export type Line = { kind: 'one'; p: Purchase }
  | { kind: 'cat'; cat: string; items: Purchase[]; holders: Purchase[]; total: number };
// Les lignes arrivent par date de création décroissante. La première saisie
// du mois encore présente (y compris une catégorie vide) fixe la position.
export function budgetLines(purchases: Purchase[]): Line[] {
  const out: Line[] = [];
  const seen = new Map<string, Line & { kind: 'cat' }>();
  for (let i = purchases.length - 1; i >= 0; i--) {
    const p = purchases[i];
    const { cat } = splitName(p.name);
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
