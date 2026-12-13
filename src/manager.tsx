/*
 * The optional open-window coordinator. It tracks ONLY which window ids are open, never renders a
 * window, and the shell never imports it. Single mode enforces one open window at a time; multi mode
 * keeps a front-to-back stack, front-most last, whose order the consumer reads to assign z-index.
 *
 * z-order lives in the consumer, not here: derive a per-id z from `openIds.indexOf(id)` (or use
 * `topId`) and feed it to the window via its `style` prop. The coordinator computes no z-index.
 */

// -- Framework Imports --
import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

// -- Types --

/** The coordinator surface: the open set plus the operations that mutate it. */
export interface UsePopAWindow {
   /** Open ids, front-most last. Empty or single in single mode; N entries in multi. */
   openIds: string[]
   isOpen: (id: string) => boolean
   /** Single: replaces the open one. Multi: adds, or moves an already-open id to the front. */
   open: (id: string) => void
   /** With an id: closes that one. Without: closes the front-most. */
   close: (id?: string) => void
   /** Remove an id only if it is open, the unmount safety a window calls on teardown. */
   closeIfOpen: (id: string) => void
   /** Bring an already-open id to the front. No-op when the id is not open. */
   focus?: (id: string) => void
   /** The front-most open id, or undefined when none is open. */
   topId?: string
}

export interface PopAWindowProviderProps {
   /** 'single' keeps one window open at a time; 'multi' keeps a stack. Defaults to 'single'. */
   mode?: 'single' | 'multi'
   /** Changing this closes the open window(s), the reset signal (a route or view key). */
   resetKey?: string | number
   children: ReactNode
}

// -- Context --

// A no-op default so a stray usePopAWindow() outside the provider is inert, not a crash.
const PopAWindowContext = createContext<UsePopAWindow>({
   openIds:     [],
   isOpen:      () => false,
   open:        () => {},
   close:       () => {},
   closeIfOpen: () => {},
   focus:       () => {},
   topId:       undefined,
})

// -- Provider --

export function PopAWindowProvider({ mode = 'single', resetKey, children }: PopAWindowProviderProps) {
   // A single ordered array is the whole model: front-most is the last element. `mode` governs only
   // `open`; every other operation is identical across modes.
   const [openIds, setOpenIds] = useState<string[]>([])

   // Close everything whenever the reset signal changes, the "adjust state during render when a prop
   // changes" pattern (a previous-value state paired with a render-time set), which resets in the
   // same commit with no extra effect / cascading render.
   const [previousResetKey, setPreviousResetKey] = useState(resetKey)
   if (resetKey !== previousResetKey) {
      setPreviousResetKey(resetKey)
      setOpenIds([])
   }

   const value: UsePopAWindow = {
      openIds,
      isOpen: id => openIds.includes(id),
      open: id => setOpenIds(
         mode === 'single'
            ? [id]
            : current => [...current.filter(x => x !== id), id],
      ),
      close: id => setOpenIds(current =>
         id === undefined ? current.slice(0, -1) : current.filter(x => x !== id),
      ),
      // Functional update so the compare reads the live value, never a stale closure, safe to call
      // from an unmount cleanup that captured an older render. Returns the same reference when the id
      // is absent, so an unmount of an already-closed window forces no re-render.
      closeIfOpen: id => setOpenIds(current =>
         current.includes(id) ? current.filter(x => x !== id) : current,
      ),
      focus: id => setOpenIds(current =>
         current.includes(id) ? [...current.filter(x => x !== id), id] : current,
      ),
      topId: openIds[openIds.length - 1],
   }

   return (
      <PopAWindowContext.Provider value={value}>
         {children}
      </PopAWindowContext.Provider>
   )
}

// -- Hook --

/** Reads the open-window coordinator. Inert outside a provider. */
export function usePopAWindow(): UsePopAWindow {
   return useContext(PopAWindowContext)
}

/**
 * Binds a window's `active` / `onActivate` props to the coordinator: active while it is the front-most id,
 * and fronted on activation. Single mode holds at most one id, so there `active` matches `isOpen` and
 * fronting changes nothing. Inert outside a provider.
 */
export function usePopAWindowActivation(id: string): { active: boolean; onActivate: () => void } {
   const { topId, focus } = useContext(PopAWindowContext)
   return {
      active:     topId === id,
      onActivate: () => focus?.(id),
   }
}
