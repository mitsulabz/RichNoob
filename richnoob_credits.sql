-- ============================================================
--  RichNoob — autoriser les rentrées d'argent (V1.7)
--  Dashboard Supabase -> SQL Editor -> coller -> Run
--  À exécuter une seule fois. Ré-exécutable sans risque.
--
--  Une rentrée d'argent est enregistrée comme un montant négatif : tous les
--  totaux (reste du mois, total d'une catégorie, mois précédents) restent de
--  simples additions. La contrainte d'origine n'acceptait que des montants
--  positifs : on l'élargit, en gardant la limite de 1 000 000 € des deux côtés.
-- ============================================================

alter table public.richnoob_purchases
  drop constraint if exists richnoob_purchases_amount_check;

alter table public.richnoob_purchases
  add constraint richnoob_purchases_amount_check
  check (amount > -1000000 and amount < 1000000);

-- Vérification : doit afficher la nouvelle contrainte.
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.richnoob_purchases'::regclass and contype = 'c';
