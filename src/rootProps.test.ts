import { describe, it, expect, vi } from 'vitest'

// -- Unit Under Test --
import { composeHandlers, mergeRefs } from './rootProps'

describe('composeHandlers', () => {
   it('runs the consumer handler first, then the package handler', () => {
      const order: string[] = []
      const composed = composeHandlers<string>(() => order.push('consumer'), () => order.push('own'))
      composed?.('event')
      expect(order).toEqual(['consumer', 'own'])
   })

   it('passes the same event to both handlers', () => {
      const consumer = vi.fn()
      const own = vi.fn()
      composeHandlers<string>(consumer, own)?.('event')
      expect(consumer).toHaveBeenCalledWith('event')
      expect(own).toHaveBeenCalledWith('event')
   })

   it('passes the other side through when one is undefined', () => {
      const fn = vi.fn()
      expect(composeHandlers<string>(undefined, fn)).toBe(fn)
      expect(composeHandlers<string>(fn, undefined)).toBe(fn)
      expect(composeHandlers<string>(undefined, undefined)).toBeUndefined()
   })
})

describe('mergeRefs', () => {
   it('feeds object refs and callback refs', () => {
      const objectRef = { current: null as string | null }
      const callbackRef = vi.fn()
      mergeRefs<string>(objectRef, callbackRef, undefined)('node')
      expect(objectRef.current).toBe('node')
      expect(callbackRef).toHaveBeenCalledWith('node')
   })

   it('clears both on null', () => {
      const objectRef = { current: 'node' as string | null }
      const callbackRef = vi.fn()
      mergeRefs<string>(objectRef, callbackRef)(null)
      expect(objectRef.current).toBeNull()
      expect(callbackRef).toHaveBeenCalledWith(null)
   })
})
