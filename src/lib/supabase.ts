/* Accès Supabase — même projet que FitProX : les comptes existants se reconnectent ici.
   La clé « anon » est publique par conception ; ce sont les règles d'accès (RLS) côté
   base qui protègent les données, et seules les personnes inscrites dans richnoob_members
   voient le budget. */
const SUPABASE_URL = 'https://arydsxswhbgpfayjgtak.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFyeWRzeHN3aGJncGZheWpndGFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEzODU1NzcsImV4cCI6MjA5Njk2MTU3N30.JwhGPqopTzi74jv-1zM5JSOAZ0O78p1Q667pB4ZMcH8';

const headers = (token?: string) => ({
  'Content-Type': 'application/json',
  'apikey': SUPABASE_ANON,
  ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
});

export interface Session {
  access_token: string;
  refresh_token: string;
  user: { id: string; email: string };
}

export interface Purchase {
  id: string;
  ym: string;
  name: string;
  amount: number;
  at: string;
  user_id: string | null;
  author?: string;
}

export async function signIn(email: string, password: string): Promise<Session> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ email, password }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.msg || 'Connexion impossible');
  return d as Session;
}

export async function refreshToken(refresh_token: string): Promise<Session> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST', headers: headers(), body: JSON.stringify({ refresh_token }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error('Session expirée');
  return d as Session;
}

async function req(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init, headers: { ...headers(token), ...(init.headers ?? {}) },
  });
  if (!r.ok) {
    const txt = await r.text();
    if (r.status === 404) throw new Error('Tables absentes : exécute richnoob_setup.sql');
    // la base refuse encore les montants négatifs (version d'avant les rentrées d'argent)
    if (txt.includes('amount_check')) throw new Error('Rentrées non autorisées par la base : exécute richnoob_credits.sql dans Supabase.');
    throw new Error(txt || `Erreur ${r.status}`);
  }
  /* Réponse sans contenu (Prefer: return=minimal renvoie un corps vide avec un 201) :
     la lire comme du JSON échoue — « The string did not match the expected pattern »
     sur Safari. On ne tente la conversion que s'il y a vraiment quelque chose. */
  const txt = await r.text();
  if (!txt) return null;
  try { return JSON.parse(txt); } catch { return null; }
}

// Suis-je autorisé ? (table richnoob_members, remplie dans Supabase)
export async function isMember(token: string): Promise<boolean> {
  try {
    const rows = await req(token, 'richnoob_members?select=user_id&limit=1');
    return Array.isArray(rows) && rows.length > 0;
  } catch { return false; }
}

export async function loadMonth(token: string, ym: string): Promise<{ budget: number | null }> {
  const rows = await req(token, `richnoob_months?select=budget&ym=eq.${ym}&limit=1`);
  return { budget: rows?.[0] ? +rows[0].budget : null };
}

// Budget d'un mois, du plus récent au plus ancien (pour l'historique et la reprise du mois précédent)
export async function loadMonths(token: string): Promise<{ ym: string; budget: number }[]> {
  const rows = await req(token, 'richnoob_months?select=ym,budget&order=ym.desc');
  return (rows ?? []).map((r: any) => ({ ym: r.ym, budget: +r.budget }));
}

export async function setBudget(token: string, ym: string, budget: number) {
  await req(token, 'richnoob_months?on_conflict=ym', {
    method: 'POST',
    headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ ym, budget, updated_at: new Date().toISOString() }),
  });
}

export async function loadPurchases(token: string, ym: string): Promise<Purchase[]> {
  // tri par date d'ajout réelle : deux dépenses du même jour gardent leur ordre de saisie,
  // la plus récente en tête (l'identifiant est aléatoire, il ne dit rien de l'ancienneté)
  const rows = await req(token, `richnoob_purchases?select=id,ym,name,amount,at,user_id,created_at&ym=eq.${ym}&order=created_at.desc`);
  return (rows ?? []).map((r: any) => ({ ...r, amount: +r.amount }));
}

// Historique minimal, paginé dans l’ordre réel des opérations.
export async function loadRecentPurchases(token:string,fromYm:string) {
  const history: {ym:string;name:string;amount:number;at:string}[]=[];
  for(;;){
    const rows=await req(token,`richnoob_purchases?select=ym,name,amount,at&ym=gte.${fromYm}&order=created_at.asc,id.asc&limit=500&offset=${history.length}`);
    for(const row of rows)history.push({ym:row.ym,name:row.name,at:row.at,amount:+row.amount});
    if(rows.length<500)return history;
  }
}

export async function addPurchase(token: string, p: { ym: string; name: string; amount: number; at: string }) {
  await req(token, 'richnoob_purchases', {
    method: 'POST', headers: { 'Prefer': 'return=minimal' }, body: JSON.stringify(p),
  });
}

export async function updatePurchase(token: string, id: string, patch: Record<string, unknown>) {
  await req(token, `richnoob_purchases?id=eq.${id}`, {
    method: 'PATCH', headers: { 'Prefer': 'return=minimal' }, body: JSON.stringify(patch),
  });
}

export async function deletePurchase(token: string, id: string) {
  await req(token, `richnoob_purchases?id=eq.${id}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
}

// Qui est qui : table profiles, déjà remplie par FitProX (email par utilisateur)
export async function loadProfiles(token: string): Promise<Record<string, string>> {
  try {
    const rows = await req(token, 'profiles?select=user_id,email');
    const out: Record<string, string> = {};
    for (const r of rows ?? []) out[r.user_id] = r.email;
    return out;
  } catch { return {}; }
}

export type KinderRow = {code:string; owned:boolean};
export async function loadKinder(token:string):Promise<KinderRow[]> {
  const rows = await req(token,'richnoob_kinder?select=code,owned');
  if (!Array.isArray(rows) || !rows.length) throw new Error('Collection indisponible');
  return rows;
}
export async function setKinder(token:string,code:string,owned:boolean) {
  const rows = await req(token,'richnoob_kinder?code=eq.'+encodeURIComponent(code),{
    method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({owned})
  });
  if (rows?.length!==1 || rows[0].owned!==owned) throw new Error('Modification non enregistrée');
}

export type Sale={id:string; name:string; price:number; sold:boolean};
export async function listSales(token:string):Promise<Sale[]> {
  const data=await req(token,'richnoob_sales?select=id,name,price,sold&order=sold.asc,created_at.desc');
  if(!Array.isArray(data))throw Error();
  return data.map(row=>({...row,price:Number(row.price)}));
}
export async function saveSale(token:string,id:string|null,patch:{name:string;price:number}|{sold:boolean}|null){
  const path='richnoob_sales'+(id?'?id=eq.'+encodeURIComponent(id):'');
  const data=await req(token,path,{method:!patch?'DELETE':id?'PATCH':'POST',
    headers:{Prefer:'return=representation'},body:patch?JSON.stringify(patch):undefined});
  if(data?.length!==1)throw Error();
}
export async function loadRules(token:string):Promise<import('./forecast').Rule[]> {
  const data=await req(token,'richnoob_forecast_rules?select=name,title,kind,day,amount,start_ym,interval_days');
  if(!Array.isArray(data)||!data.length)throw Error();
  return data.map(r=>({...r,amount:r.amount==null?null:Number(r.amount)}));
}
