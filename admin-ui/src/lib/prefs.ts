/**
 * Studio preferences — localStorage-backed stores with live subscribers.
 * Implements OpenAI DESIGN.md adaptive light/dark theme (light default; dark variant supported)
 * and left sidebar layout mode.
 *
 * @module
 */
import { useSyncExternalStore } from 'react'

function createPref<T extends string>(key: string, fallback: T, valid: readonly T[]) {
  let value: T = (() => {
    const v = localStorage.getItem(key)
    return valid.includes(v as T) ? (v as T) : fallback
  })()
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (v: T) => {
      value = v
      localStorage.setItem(key, v)
      listeners.forEach((l) => l())
    },
    subscribe: (l: () => void) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}

/* ── adaptive light/dark theme (OpenAI DESIGN.md: light default, dark variant present) ── */

export type ThemePref = 'light' | 'dark' | 'system'
export const THEME_PREFS: readonly ThemePref[] = ['light', 'dark', 'system']

const themePref = createPref<ThemePref>('pwb_theme', 'light', THEME_PREFS)
const mql = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const resolvedListeners = new Set<() => void>()

function computeResolved(): 'light' | 'dark' {
  const pref = themePref.get()
  if (pref === 'dark') return 'dark'
  if (pref === 'light') return 'light'
  return mql?.matches ? 'dark' : 'light'
}

let resolved: 'light' | 'dark' = computeResolved()

function applyTheme() {
  resolved = computeResolved()
  const isDark = resolved === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.setAttribute('data-theme', resolved)
  resolvedListeners.forEach((l) => l())
}

applyTheme()
themePref.subscribe(applyTheme)
mql?.addEventListener('change', () => {
  if (themePref.get() === 'system') applyTheme()
})

/** The stored adaptive theme preference + setter. */
export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const pref = useSyncExternalStore(themePref.subscribe, themePref.get)
  return [pref, themePref.set]
}

/** Resolved active theme ('light' | 'dark') for Ace editor and icons. */
export function useResolvedTheme(): 'dark' | 'light' {
  return useSyncExternalStore(
    (l) => {
      resolvedListeners.add(l)
      return () => resolvedListeners.delete(l)
    },
    () => resolved
  )
}

/* ── sidebar mode ── */

export type SidebarMode = 'expanded' | 'collapsed' | 'hover'
export const SIDEBAR_MODES: readonly SidebarMode[] = ['expanded', 'collapsed', 'hover']

const sidebarMode = createPref<SidebarMode>('pwb_sidebar', 'expanded', SIDEBAR_MODES)

/** Sidebar behavior preference + setter (live across the app). */
export function useSidebarMode(): [SidebarMode, (m: SidebarMode) => void] {
  const mode = useSyncExternalStore(sidebarMode.subscribe, sidebarMode.get)
  return [mode, sidebarMode.set]
}
