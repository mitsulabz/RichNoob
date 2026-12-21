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

## V2.2 — Mon nid sur mobile

La démo HTML utilise un budget fictif et trois mois précédents. Les transactions de démonstration sont en mémoire et se réinitialisent au rechargement. La version connectée utilise les tables existantes, sans migration.

- Le solde de référence est le budget initial multiplié par le nombre de jours restants (aujourd’hui inclus) et divisé par la durée du mois. La démo et la version connectée utilisent la date locale réelle.
- Le macareux est le niveau 10. Chaque tranche de 5 % du budget d’écart, arrondie au plus proche, déplace l’oiseau d’un niveau entre 1 et 20. Un découvert impose le pigeon. Sans budget positif, l’oiseau reste neutre sauf à découvert. Les bilans utilisent une référence de zéro à la clôture du mois.
- Le bouton Mon nid ouvre la collection sur toute la surface du téléphone. Les bilans des mois clos avec budget positif se consultent dans le second onglet. Le solde tient compte des rentrées et des dépenses du mois.
- Les oiseaux découverts et les variantes Shiny sont conservés par compte dans le stockage local du navigateur. La collection ne se synchronise pas entre appareils. Effacer les données du site efface la progression locale.
- Une nouvelle opération du mois courant qui change l’espèce donne un seul tirage Shiny à 1 %, quel que soit le nombre de niveaux franchis. Les nouvelles opérations synchronisées pendant la consultation du mois courant sont évaluées chronologiquement. Aucun tirage au chargement, en consultant les archives, en corrigeant une écriture, en modifiant le budget ou lors du passage des jours. Une variante trouvée reste dans la collection.
- Les dessins SVG et les effets Shiny sont dans `src/lib/Noob.svelte` (classe .rare). Les palettes de base se trouvent dans `src/lib/game.ts`.
- Tests avec Node 22.16 ou ultérieur via `node --experimental-strip-types game.test.mjs`, puis `npm run check` et `npm run build`.

## V2.3 — Disney Playmobil

Le bouton œuf ouvre les deux collections Kinder Surprise. Les références sont indépendantes par format. Stockage local par utilisateur et par appareil, sans modification de Supabase.

Les visuels de l’œuf et des 18 figurines classiques proviennent de [Kinder France](https://www.kinder.com/fr/fr/xp/kinder-digital-catalogue/playmobil-disney). Les 4 visuels Maxi proviennent de [ColleX](https://www.collexstash.com/en/collections/kinder/kinder-maxi-disney-playmobil). Les fichiers sont dans src/lib/kinder avec leur référence de collection.
