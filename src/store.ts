/*
 * The framework-free open-window store behind the coordinator. It holds the front-to-back stack of open
 * ids, front-most last, plus an optional payload per open id, and can be driven from React or from plain
 * code. Every state is a fresh immutable snapshot, and every no-op keeps the current snapshot and notifies
 * no one, so a `useSyncExternalStore` binding re-renders only on a real change.
 *
 * Nothing runs at import: all state lives inside the store a factory call returns.
 */

// #########
// # TYPES #
// #########

type StoreMode = 'single' | 'multi'

export type PopAWindowStoreOptions<P = unknown> =
   | { mode: 'single' }
   | {
      mode: 'multi'
      /** Most windows open at once, at least 2. Opening past it evicts the least recently fronted one. */
      cap?: number
      /** Fires on eviction, after the new state is set and before subscribers are notified. */
      onEvict?: (id: string, payload: P | undefined) => void
   }

export interface PopAWindowStoreState<P = unknown> {
   /** Open ids, front-most last. */
   readonly openIds: readonly string[]
   /** The front-most open id, or undefined when none is open. */
   readonly topId: string | undefined
   /** Payloads by id. Only open ids carry one. */
   readonly payloads: ReadonlyMap<string, P>
}

export interface PopAWindowStore<P = unknown> {
   getState(): PopAWindowStoreState<P>
   /** Calls `listener` after every state change. Returns the unsubscribe. */
   subscribe(listener: () => void): () => void
   /** Single: replaces the open one. Multi: adds, or moves an open id to the front. A payload replaces the id's payload. */
   open(id: string, payload?: P): void
   /** With an id: closes that one. Without: closes the front-most. */
   close(id?: string): void
   /** Brings an open id to the front. No-op when the id is not open. */
   focus(id: string): void
   /** Closes every open id the predicate matches. */
   closeWhere(predicate: (id: string, payload: P | undefined) => boolean): void
   /** Closes the id only if it is open. */
   closeIfOpen(id: string): void
   /** Closes everything. */
   reset(): void
   getPayload(id: string): P | undefined
}

/**
 * A reset that defers its notification: `resetSilently` empties the state without calling subscribers,
 * and `flushSilent` notifies them later unless another change already has. It lets a render-time reset
 * stay free of side effects on React subscribers.
 */
export interface SilentReset {
   resetSilently(): void
   flushSilent(): void
}

// ########
// # CORE #
// ########

/** Payloads kept for `ids` only. Returns the same map when nothing is dropped. */
function prunePayloads<P>(payloads: ReadonlyMap<string, P>, ids: readonly string[]): ReadonlyMap<string, P> {
   const kept = [...payloads].filter(([id]) => ids.includes(id))
   return kept.length === payloads.size ? payloads : new Map(kept)
}

/** The store with a mode read on every `open`, so a caller can feed it a live value. */
export function createStoreCore<P = unknown>(
   getMode: () => StoreMode,
   cap?: number,
   onEvict?: (id: string, payload: P | undefined) => void,
): PopAWindowStore<P> & SilentReset {
   const listeners = new Set<() => void>()
   let state: PopAWindowStoreState<P> = { openIds: [], topId: undefined, payloads: new Map() }
   let unflushed = false

   function notify(): void {
      unflushed = false
      // A copy, so a listener that subscribes or unsubscribes mid-notify does not disturb this pass.
      for (const listener of [...listeners]) listener()
   }

   function commit(openIds: readonly string[], payloads: ReadonlyMap<string, P>): void {
      state = { openIds, topId: openIds[openIds.length - 1], payloads }
   }

   function removeWhere(test: (id: string) => boolean): void {
      const openIds = state.openIds.filter(id => !test(id))
      if (openIds.length === state.openIds.length) return
      commit(openIds, prunePayloads(state.payloads, openIds))
      notify()
   }

   function open(id: string, payload?: P): void {
      const current = state.openIds
      const payloadChanged = payload !== undefined && state.payloads.get(id) !== payload
      let openIds: readonly string[]
      let evicted: string | undefined
      if (getMode() === 'single') {
         openIds = current.length === 1 && current[0] === id ? current : [id]
      } else {
         openIds = current[current.length - 1] === id ? current : [...current.filter(x => x !== id), id]
         // Index 0 is the least recently fronted; with cap >= 2 it is never the new id nor the previous top.
         if (cap !== undefined && openIds.length > cap) {
            evicted = openIds[0]
            openIds = openIds.slice(1)
         }
      }
      if (openIds === current && !payloadChanged) return

      const evictedPayload = evicted === undefined ? undefined : state.payloads.get(evicted)
      let payloads = prunePayloads(state.payloads, openIds)
      if (payloadChanged) payloads = new Map(payloads).set(id, payload)
      commit(openIds, payloads)
      if (evicted !== undefined) onEvict?.(evicted, evictedPayload)
      notify()
   }

   return {
      getState: () => state,
      subscribe: listener => {
         listeners.add(listener)
         return () => { listeners.delete(listener) }
      },
      open,
      close: id => {
         const target = id ?? state.topId
         if (target !== undefined) removeWhere(x => x === target)
      },
      focus: id => {
         const current = state.openIds
         if (!current.includes(id) || current[current.length - 1] === id) return
         commit([...current.filter(x => x !== id), id], state.payloads)
         notify()
      },
      closeWhere: predicate => removeWhere(id => predicate(id, state.payloads.get(id))),
      closeIfOpen: id => removeWhere(x => x === id),
      reset: () => removeWhere(() => true),
      getPayload: id => state.payloads.get(id),
      resetSilently: () => {
         if (state.openIds.length === 0) return
         commit([], new Map())
         unflushed = true
      },
      flushSilent: () => {
         if (unflushed) notify()
      },
   }
}

/** The deferred-notification reset of a store built by this module; undefined on any other store. */
export function silentResetOf(store: PopAWindowStore<unknown>): SilentReset | undefined {
   const candidate = store as PopAWindowStore<unknown> & Partial<SilentReset>
   return candidate.resetSilently && candidate.flushSilent ? candidate as SilentReset : undefined
}

// ##############
// # PUBLIC API #
// ##############

/** Creates an open-window store. Throws a `RangeError` when a multi `cap` is below 2. */
export function createPopAWindowStore<P = unknown>(options: PopAWindowStoreOptions<P>): PopAWindowStore<P> {
   if (options.mode === 'single') return createStoreCore<P>(() => 'single')
   const { cap, onEvict } = options
   // A cap of 1 cannot keep both the previous top and the new id; that is single mode.
   if (cap !== undefined && !(cap >= 2)) throw new RangeError(`cap must be at least 2, got ${cap}`)
   return createStoreCore<P>(() => 'multi', cap, onEvict)
}
