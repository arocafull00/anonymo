import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Category, ListTerm, ProfileId } from '@/core/types'
import { PROFILES } from '@/core/profiles'
import { idbStorage } from './storage'

interface SettingsState {
  profileId: ProfileId
  /** IA local activada o no por perfil (si no se ha tocado, se usa el valor por defecto del perfil) */
  aiByProfile: Partial<Record<ProfileId, boolean>>
  /** Categorías activadas o desactivadas a mano por perfil */
  categoryOverrides: Partial<Record<ProfileId, Partial<Record<Category, boolean>>>>
  /** Términos que siempre se anonimizan */
  always: ListTerm[]
  /** Términos que nunca se anonimizan */
  never: string[]
  /** El usuario ya aceptó descargar el modelo de IA */
  aiConsent: boolean
  setProfile: (p: ProfileId) => void
  setAi: (p: ProfileId, on: boolean) => void
  setCategory: (p: ProfileId, c: Category, on: boolean) => void
  resetCategories: (p: ProfileId) => void
  setAlways: (terms: ListTerm[]) => void
  setNever: (terms: string[]) => void
  setAiConsent: (v: boolean) => void
  resetAll: () => void
}

const initial = {
  profileId: 'general' as ProfileId,
  aiByProfile: {},
  categoryOverrides: {},
  always: [],
  never: [],
  aiConsent: false,
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...initial,
      setProfile: (profileId) => set({ profileId }),
      setAi: (p, on) => set((s) => ({ aiByProfile: { ...s.aiByProfile, [p]: on } })),
      setCategory: (p, c, on) => set((s) => ({ categoryOverrides: { ...s.categoryOverrides, [p]: { ...s.categoryOverrides[p], [c]: on } } })),
      resetCategories: (p) => set((s) => ({ categoryOverrides: { ...s.categoryOverrides, [p]: {} } })),
      setAlways: (always) => set({ always }),
      setNever: (never) => set({ never }),
      setAiConsent: (aiConsent) => set({ aiConsent }),
      resetAll: () => set(initial),
    }),
    { name: 'anonymo-settings', storage: idbStorage, version: 1 },
  ),
)

export function aiEnabled(s: Pick<SettingsState, 'aiByProfile'>, p: ProfileId): boolean {
  return s.aiByProfile[p] ?? PROFILES[p].aiDefault
}

export function isCategoryOn(s: Pick<SettingsState, 'categoryOverrides'>, p: ProfileId, c: Category): boolean {
  return s.categoryOverrides[p]?.[c] ?? PROFILES[p].categories.includes(c)
}

export function categoriesFor(s: Pick<SettingsState, 'categoryOverrides'>, p: ProfileId): Category[] {
  const base = new Set(PROFILES[p].categories)
  for (const [c, on] of Object.entries(s.categoryOverrides[p] ?? {})) {
    if (on) base.add(c as Category)
    else base.delete(c as Category)
  }
  return [...base]
}
