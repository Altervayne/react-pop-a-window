import type { PointerEvent } from 'react'
import { describe, it, expect, vi } from 'vitest'

// -- Unit Under Test --
import { composeHandlers, guardRootHandlers, mergeRefs } from './rootProps'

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

describe('guardRootHandlers', () => {
   const off = { stopContextMenuPropagation: false, stopPointerPropagation: false }
   const event = () => ({ stopPropagation: vi.fn() }) as unknown as PointerEvent<HTMLDivElement> & { stopPropagation: ReturnType<typeof vi.fn> }
   const POINTER_KEYS = ['onPointerDown', 'onMouseDown', 'onClick', 'onDoubleClick'] as const

   it('passes the consumer handlers through with both flags off', () => {
      const onClick = vi.fn()
      const onContextMenu = vi.fn()
      const guarded = guardRootHandlers({ onClick, onContextMenu }, off)
      expect(guarded.onClick).toBe(onClick)
      expect(guarded.onContextMenu).toBe(onContextMenu)
      expect(guarded.onPointerDown).toBeUndefined()
   })

   it('guards only the context menu with stopContextMenuPropagation', () => {
      const guarded = guardRootHandlers(undefined, { ...off, stopContextMenuPropagation: true })
      const e = event()
      guarded.onContextMenu?.(e)
      expect(e.stopPropagation).toHaveBeenCalledTimes(1)
      for (const key of POINTER_KEYS) expect(guarded[key]).toBeUndefined()
   })

   it('guards only the four press events with stopPointerPropagation', () => {
      const guarded = guardRootHandlers(undefined, { ...off, stopPointerPropagation: true })
      expect(guarded.onContextMenu).toBeUndefined()
      for (const key of POINTER_KEYS) {
         const e = event()
         guarded[key]?.(e)
         expect(e.stopPropagation).toHaveBeenCalledTimes(1)
      }
   })

   it('runs the consumer handler before the stop', () => {
      const order: string[] = []
      const guarded = guardRootHandlers({ onClick: () => order.push('consumer') }, { ...off, stopPointerPropagation: true })
      guarded.onClick?.({ stopPropagation: () => order.push('stop') } as never)
      expect(order).toEqual(['consumer', 'stop'])
   })
})
