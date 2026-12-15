# RichNoob

Budget partagé entre deux personnes : un montant par mois, des dépenses ajoutées de part
et d'autre, et le reste à dépenser en temps réel. Web app (PWA) installable sur iPhone.

- **Stack** : Svelte 5 + TypeScript, build Vite, hébergement GitHub Pages.
- **Données** : Supabase (même projet que FitProX) — les comptes existants se reconnectent
  avec les mêmes identifiants.
- **Accès** : réservé aux personnes inscrites dans `richnoob_members` (cf. `richnoob_setup.sql`).

## Mise en route

1. Dans Supabase → SQL Editor, exécuter `richnoob_setup.sql` (y renseigner les deux emails).
   Base créée avant la V1.7 : exécuter aussi `richnoob_credits.sql`, qui autorise les
   montants négatifs, c'est-à-dire les rentrées d'argent.
2. `npm ci && npm run build` — le déploiement se fait tout seul via GitHub Actions sur `main`.
3. Activer GitHub Pages : Settings → Pages → Source « GitHub Actions ».

## Fonctionnement

- Le budget est mensuel : chaque mois a son montant, modifiable, avec reprise en un clic
  du montant du mois précédent.
- Une ligne peut être une rentrée d'argent plutôt qu'une dépense : le bouton « − » à gauche
  du montant la bascule en « + ». Elle s'affiche en vert et s'ajoute au budget du mois
  (en base, c'est un montant négatif : tous les totaux restent de simples additions).
- Les dépenses sont partagées : chacun voit celles de l'autre, avec son nom, et peut les
  corriger ou les supprimer.
- L'app se resynchronise toutes les 30 secondes et au retour sur l'écran.
