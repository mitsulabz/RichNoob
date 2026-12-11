import { writable } from 'svelte/store';
import type { Session } from './supabase';

/* Thèmes : chaque clé correspond à un bloc [data-theme='…'] dans app.css.
   dots = aperçu montré dans le sélecteur (fond, surface, accent). */
export const THEMES = [
  { key: 'light',    label: 'Clair',      dots: ['#f5f5f3', '#ffffff', '#1f9d55'] },
  { key: 'dark',     label: 'Sombre',     dots: ['#0d0d0d', '#1a1a1a', '#d4f53c'] },
  { key: 'pastel',   label: 'Pastel',     dots: ['#fdf6f7', '#ffffff', '#e58fb0'] },
  { key: 'ocean',    label: 'Océan',      dots: ['#071a26', '#0e2b3c', '#35c7d6'] },
  { key: 'foret',    label: 'Forêt',      dots: ['#0d1711', '#16251c', '#7ddb8f'] },
  { key: 'papier',   label: 'Papier',     dots: ['#f6efe2', '#fffaf0', '#a9712f'] },
  { key: 'neon',     label: 'Néon',       dots: ['#0b0714', '#150e24', '#ff4ecd'] },
  { key: 'contraste', label: 'Contraste', dots: ['#000000', '#141414', '#ffd400'] },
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
