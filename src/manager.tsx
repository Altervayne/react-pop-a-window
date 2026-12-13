/* eslint-disable react-hooks/refs -- the latest-mode ref is assigned during render (the sanctioned pattern)
   so the owned store reads the current `mode` on every open; the reset flag is a render-to-layout handoff. */

/*
 * The optional open-window coordinator. It tracks ONLY which window ids are open, never renders a
 * window, and the shell never imports it. Single mode enforces one open window at a time; multi mode
 * keeps a front-to-back stack, front-most last, whose order the consumer reads to assign z-index.
 *
 * The provider is a thin binding over a framework-free store, its own or one passed in, subscribed to
 * `openIds` only so a payload change re-renders no consumer.
 *
 * z-order lives in the consumer, not here: derive a per-id z from `openIds.indexOf(id)` (or use
 * `topId`) and feed it to the window via its `style` prop. The coordinator computes no z-index.
 */

// -- Framework Imports --
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

// -- Store Imports --
import { createStoreCore, silentResetOf } from './store'
import type { PopAWindowStore } from './store'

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
   /** An external store to bind to. Its own mode wins and `mode` is ignored. */
   store?: PopAWindowStore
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

// The layout-effect form warns during React 18 server rendering, where no layout exists.
const useIsomorphicLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

export function PopAWindowProvider({ mode = 'single', resetKey, store: storeProp, children }: PopAWindowProviderProps) {
   const latestMode = useRef(mode)
   latestMode.current = mode
   const [ownStore] = useState(() => createStoreCore(() => latestMode.current))
   const store = storeProp ?? ownStore

   // Close everything whenever the reset signal changes, detected in render with a previous-value state.
   // The store empties silently here and notifies after commit, so the reset lands in this same commit
   // and a child that opens from its own layout effect, which runs before ours, is not wiped.
   const resetPending = useRef(false)
   const [previousResetKey, setPreviousResetKey] = useState(resetKey)
   if (resetKey !== previousResetKey) {
      setPreviousResetKey(resetKey)
      silentResetOf(store)?.resetSilently()
      resetPending.current = true
   }
   useIsomorphicLayoutEffect(() => {
      if (!resetPending.current) return
      resetPending.current = false
      const silent = silentResetOf(store)
      // A store built elsewhere has no silent path, so it resets here, after the children's layout effects.
      if (silent) silent.flushSilent()
      else store.reset()
   })

   const getOpenIds = () => store.getState().openIds
   const openIds = useSyncExternalStore(store.subscribe, getOpenIds, getOpenIds)

   const value = useMemo<UsePopAWindow>(() => ({
      // The context type predates the store; the array is never mutated in place.
      openIds:     openIds as string[],
      isOpen:      id => openIds.includes(id),
      open:        id => store.open(id),
      close:       id => store.close(id),
      closeIfOpen: id => store.closeIfOpen(id),
      focus:       id => store.focus(id),
      topId:       openIds[openIds.length - 1],
   }), [openIds, store])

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
