// -- Test Imports --
import { describe, it, expect, vi } from 'vitest'

// -- Unit Under Test --
import { createPopAWindowStore, createStoreCore } from './store'
import type { PopAWindowStore } from './store'

/** A store with a spy subscribed, so each case can assert whether a change notified. */
function watched<P = unknown>(store: PopAWindowStore<P>) {
   const listener = vi.fn()
   store.subscribe(listener)
   return listener
}

function multi(...ids: string[]) {
   const store = createPopAWindowStore<string>({ mode: 'multi' })
   for (const id of ids) store.open(id)
   return store
}

describe('createPopAWindowStore single mode', () => {
   it('open replaces the open id', () => {
      const store = createPopAWindowStore({ mode: 'single' })
      store.open('a')
      store.open('b')
      expect(store.getState().openIds).toEqual(['b'])
      expect(store.getState().topId).toBe('b')
   })

   it('re-opening the open id is a no-op', () => {
      const store = createPopAWindowStore({ mode: 'single' })
      store.open('a')
      const before = store.getState()
      const listener = watched(store)
      store.open('a')
      expect(store.getState()).toBe(before)
      expect(listener).not.toHaveBeenCalled()
   })

   it('drops the replaced id payload', () => {
      const store = createPopAWindowStore<string>({ mode: 'single' })
      store.open('a', 'pa')
      store.open('b')
      expect(store.getPayload('a')).toBeUndefined()
      expect(store.getState().payloads.size).toBe(0)
   })
})

describe('createPopAWindowStore multi mode', () => {
   it('open appends and moves an open id to the front', () => {
      const store = multi('a', 'b', 'c')
      expect(store.getState().openIds).toEqual(['a', 'b', 'c'])
      store.open('a')
      expect(store.getState().openIds).toEqual(['b', 'c', 'a'])
      expect(store.getState().topId).toBe('a')
   })

   it('close by id removes it; close without an id pops the top', () => {
      const store = multi('a', 'b', 'c')
      store.close('b')
      expect(store.getState().openIds).toEqual(['a', 'c'])
      store.close()
      expect(store.getState().openIds).toEqual(['a'])
   })

   it('focus fronts an open id', () => {
      const store = multi('a', 'b', 'c')
      store.focus('a')
      expect(store.getState().openIds).toEqual(['b', 'c', 'a'])
   })

   it('closeIfOpen removes an open id', () => {
      const store = multi('a', 'b')
      store.closeIfOpen('a')
      expect(store.getState().openIds).toEqual(['b'])
   })

   it('reset closes everything', () => {
      const store = multi('a', 'b')
      store.open('b', 'pb')
      store.reset()
      expect(store.getState().openIds).toEqual([])
      expect(store.getState().topId).toBeUndefined()
      expect(store.getState().payloads.size).toBe(0)
   })

   it('a change leaves the previous snapshot untouched', () => {
      const store = multi('a')
      const before = store.getState()
      store.open('b')
      expect(store.getState()).not.toBe(before)
      expect(before.openIds).toEqual(['a'])
   })
})

describe('createPopAWindowStore no-ops', () => {
   const cases: [string, (store: PopAWindowStore<string>) => void][] = [
      ['open of the top id with no payload', store => store.open('b')],
      ['open of the top id with its current payload', store => store.open('b', 'pb')],
      ['focus of the top id', store => store.focus('b')],
      ['focus of an absent id', store => store.focus('missing')],
      ['close of an absent id', store => store.close('missing')],
      ['closeIfOpen of an absent id', store => store.closeIfOpen('missing')],
      ['closeWhere with no match', store => store.closeWhere(() => false)],
   ]
   for (const [label, act] of cases) {
      it(`${label} keeps the state reference and notifies no one`, () => {
         const store = multi('a')
         store.open('b', 'pb')
         const before = store.getState()
         const listener = watched(store)
         act(store)
         expect(store.getState()).toBe(before)
         expect(listener).not.toHaveBeenCalled()
      })
   }

   it('close and reset on an empty store keep the state reference', () => {
      const store = multi()
      const before = store.getState()
      const listener = watched(store)
      store.close()
      store.reset()
      expect(store.getState()).toBe(before)
      expect(listener).not.toHaveBeenCalled()
   })
})

describe('createPopAWindowStore payloads', () => {
   it('open sets and replaces a payload, keeping openIds when only the payload changes', () => {
      const store = multi()
      store.open('a', 'one')
      expect(store.getPayload('a')).toBe('one')
      const ids = store.getState().openIds
      const listener = watched(store)
      store.open('a', 'two')
      expect(store.getPayload('a')).toBe('two')
      expect(store.getState().openIds).toBe(ids)
      expect(listener).toHaveBeenCalledTimes(1)
   })

   it('open without a payload keeps the existing one', () => {
      const store = multi()
      store.open('a', 'one')
      store.open('b')
      store.open('a')
      expect(store.getPayload('a')).toBe('one')
   })

   it('close drops the payload', () => {
      const store = multi()
      store.open('a', 'one')
      store.close('a')
      expect(store.getPayload('a')).toBeUndefined()
      expect(store.getState().payloads.has('a')).toBe(false)
   })

   it('closeWhere sees each payload and closes the matches', () => {
      const store = multi()
      store.open('a', 'keep')
      store.open('b', 'drop')
      store.open('c')
      const seen: [string, string | undefined][] = []
      store.closeWhere((id, payload) => {
         seen.push([id, payload])
         return payload === 'drop'
      })
      expect(seen).toEqual([['a', 'keep'], ['b', 'drop'], ['c', undefined]])
      expect(store.getState().openIds).toEqual(['a', 'c'])
      expect(store.getPayload('b')).toBeUndefined()
   })
})

describe('createPopAWindowStore subscribe', () => {
   it('notifies on change and stops after unsubscribe', () => {
      const store = multi()
      const listener = vi.fn()
      const unsubscribe = store.subscribe(listener)
      store.open('a')
      expect(listener).toHaveBeenCalledTimes(1)
      unsubscribe()
      store.open('b')
      expect(listener).toHaveBeenCalledTimes(1)
   })
})

describe('createPopAWindowStore cap', () => {
   it('evicts the stack bottom, never the new id, with onEvict before subscribers', () => {
      const order: string[] = []
      const store = createPopAWindowStore<string>({
         mode: 'multi',
         cap: 2,
         onEvict: (id, payload) => {
            order.push(`evict:${id}:${payload}`)
            expect(store.getState().openIds).toEqual(['b', 'c'])
         },
      })
      store.open('a', 'pa')
      store.open('b')
      store.subscribe(() => order.push('notify'))
      store.open('c')
      expect(store.getState().openIds).toEqual(['b', 'c'])
      expect(store.getPayload('a')).toBeUndefined()
      expect(order).toEqual(['evict:a:pa', 'notify'])
   })

   it('re-opening an open id at the cap evicts nothing', () => {
      const onEvict = vi.fn()
      const store = createPopAWindowStore({ mode: 'multi', cap: 2, onEvict })
      store.open('a')
      store.open('b')
      store.open('a')
      expect(store.getState().openIds).toEqual(['b', 'a'])
      expect(onEvict).not.toHaveBeenCalled()
   })

   it('a cap below 2 throws a RangeError', () => {
      expect(() => createPopAWindowStore({ mode: 'multi', cap: 1 })).toThrow(RangeError)
      expect(() => createPopAWindowStore({ mode: 'multi', cap: 0 })).toThrow(RangeError)
      expect(() => createPopAWindowStore({ mode: 'multi', cap: Number.NaN })).toThrow(RangeError)
      expect(() => createPopAWindowStore({ mode: 'multi', cap: 2 })).not.toThrow()
   })
})

describe('createStoreCore', () => {
   it('reads the mode on every open', () => {
      let mode: 'single' | 'multi' = 'multi'
      const store = createStoreCore(() => mode)
      store.open('a')
      store.open('b')
      mode = 'single'
      store.open('c')
      expect(store.getState().openIds).toEqual(['c'])
   })

   it('resetSilently empties the state and notifies only on flush', () => {
      const store = createStoreCore(() => 'multi')
      store.open('a')
      const listener = watched(store)
      store.resetSilently()
      expect(store.getState().openIds).toEqual([])
      expect(listener).not.toHaveBeenCalled()
      store.flushSilent()
      expect(listener).toHaveBeenCalledTimes(1)
      store.flushSilent()
      expect(listener).toHaveBeenCalledTimes(1)
   })

   it('a change after a silent reset notifies once and leaves nothing to flush', () => {
      const store = createStoreCore(() => 'multi')
      store.open('a')
      const listener = watched(store)
      store.resetSilently()
      store.open('b')
      store.flushSilent()
      expect(store.getState().openIds).toEqual(['b'])
      expect(listener).toHaveBeenCalledTimes(1)
   })
})
