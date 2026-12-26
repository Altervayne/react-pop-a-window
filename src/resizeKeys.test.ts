import { describe, it, expect } from 'vitest'
import { resizeKeyDelta } from './resizeKeys'

describe('resizeKeyDelta', () => {
   it('grows on Right and Down, shrinks on Left and Up, by 10', () => {
      expect(resizeKeyDelta('ArrowRight', false)).toEqual({ width: 10, height: 0 })
      expect(resizeKeyDelta('ArrowLeft', false)).toEqual({ width: -10, height: 0 })
      expect(resizeKeyDelta('ArrowDown', false)).toEqual({ width: 0, height: 10 })
      expect(resizeKeyDelta('ArrowUp', false)).toEqual({ width: 0, height: -10 })
   })

   it('steps by 50 with Shift', () => {
      expect(resizeKeyDelta('ArrowRight', true)).toEqual({ width: 50, height: 0 })
      expect(resizeKeyDelta('ArrowUp', true)).toEqual({ width: 0, height: -50 })
   })

   it('returns null for any other key', () => {
      expect(resizeKeyDelta('a', false)).toBeNull()
      expect(resizeKeyDelta('Enter', true)).toBeNull()
   })
})
