import { writable } from 'svelte/store';
import type { Session } from './supabase';

/* Thèmes : chaque clé correspond à un bloc [data-theme='…'] dans app.css.
   dots = aperçu montré dans le sélecteur : trois couleurs représentatives du thème. */
export const THEMES = [
  { key: 'light',    label: 'Clair',      dots: ['#f5f5f3', '#ffffff', '#1f9d55'] },
  { key: 'dark',     label: 'Sombre',     dots: ['#0d0d0d', '#1a1a1a', '#d4f53c'] },
  { key: 'pastel',   label: 'Pastel',     dots: ['#fdf6f7', '#ffffff', '#e58fb0'] },
  { key: 'reve',     label: 'Rêve pastel',    dots: ['#fbf5fd', '#d0f4de', '#d94e96'] },
  { key: 'vif',      label: 'Couleurs vives', dots: ['#0f0a1e', '#7209b7', '#f72585'] },
  { key: 'eclair',   label: 'Ombres vives',   dots: ['#15042f', '#440381', '#51e5ff'] },
  { key: 'pluie',    label: 'Pluie violette', dots: ['#0d0630', '#560bad', '#4895ef'] },
  { key: 'rose',     label: 'Rose tendre',    dots: ['#fff5f8', '#ffc2d1', '#e04b74'] },
  { key: 'cote',     label: 'Côte fraîche',   dots: ['#edf2f4', '#8d99ae', '#d90429'] },
] as const;

export type Theme = (typeof THEMES)[number]['key'];

const stored = localStorage.getItem('richnoob_theme') as Theme | null;
const savedTheme: Theme = THEMES.some((t) => t.key === stored) ? (stored as Theme) : 'dark';
export const theme = writable<Theme>(savedTheme);
theme.subscribe((t) => {
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('richnoob_theme', t);
});

export const session = writable<Session | null>(null);
export const authLoading = writable(true);

export function persistSession(s: Session | null) {
  if (s) localStorage.setItem('richnoob_session', JSON.stringify(s));
  else localStorage.removeItem('richnoob_session');
  session.set(s);
}

export function restoreSession(): Session | null {
  try {
    const raw = localStorage.getItem('richnoob_session');
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch { return null; }
}
