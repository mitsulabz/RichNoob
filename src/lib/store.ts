import { writable } from 'svelte/store';
import type { Session } from './supabase';

export type Theme = 'light' | 'dark';

const savedTheme = (localStorage.getItem('richnoob_theme') as Theme) || 'dark';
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
