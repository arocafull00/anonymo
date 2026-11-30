import { createJSONStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'

const memory = new Map<string, string>()

/**
 * Almacenamiento en IndexedDB (dentro del navegador, nunca sale del equipo).
 * Si el navegador lo bloquea (modo privado estricto), se usa memoria y se pierde al cerrar.
 */
export const idbStorage = createJSONStorage(() => ({
  getItem: async (name: string) => {
    try {
      return ((await get(name)) as string | undefined) ?? null
    } catch {
      return memory.get(name) ?? null
    }
  },
  setItem: async (name: string, value: string) => {
    try {
      await set(name, value)
    } catch {
      memory.set(name, value)
    }
  },
  removeItem: async (name: string) => {
    try {
      await del(name)
    } catch {
      memory.delete(name)
    }
  },
}))
