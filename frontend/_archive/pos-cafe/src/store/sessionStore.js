import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useSessionStore = create(
  persist(
    (set) => ({
      session: null,
      setSession: (session) => set({ session }),
      clearSession: ()      => set({ session: null }),
    }),
    { name: 'pos-session' }
  )
)
