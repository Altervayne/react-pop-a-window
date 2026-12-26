// -- Test Imports --
import { describe, it, expect } from 'vitest'

// -- Unit Under Test --
import { fitInitialGeometry, fitWindowSize } from './clamp'

// -- Type Imports --
import type { Bounds } from './types'

const MIN = { width: 200, height: 150 }
const MARGIN = 10
const box = (width: number, height: number, left = 0, top = 0): Bounds => ({ top, left, width, height })

describe('fitWindowSize', () => {
   it('leaves a size that fits, up to the exact box minus both margins', () => {
      expect(fitWindowSize({ width: 400, height: 300 }, MIN, box(1000, 800), MARGIN)).toEqual({ width: 400, height: 300 })
      expect(fitWindowSize({ width: 980, height: 780 }, MIN, box(1000, 800), MARGIN)).toEqual({ width: 980, height: 780 })
   })

   it('shrinks only the axis that does not fit', () => {
      expect(fitWindowSize({ width: 900, height: 300 }, MIN, box(700, 800), MARGIN)).toEqual({ width: 680, height: 300 })
      expect(fitWindowSize({ width: 400, height: 900 }, MIN, box(1000, 600), MARGIN)).toEqual({ width: 400, height: 580 })
   })

   it('stops at minSize when the box is smaller', () => {
      expect(fitWindowSize({ width: 400, height: 300 }, MIN, box(100, 90), MARGIN)).toEqual(MIN)
   })

   it('leaves a size already below minSize', () => {
      expect(fitWindowSize({ width: 120, height: 80 }, MIN, box(1000, 800), MARGIN)).toEqual({ width: 120, height: 80 })
      expect(fitWindowSize({ width: 120, height: 80 }, MIN, box(100, 60), MARGIN)).toEqual({ width: 120, height: 80 })
   })

   it('ignores an axis whose extent is zero or negative', () => {
      expect(fitWindowSize({ width: 400, height: 300 }, MIN, box(0, 0), MARGIN)).toEqual({ width: 400, height: 300 })
      expect(fitWindowSize({ width: 400, height: 300 }, MIN, box(-5, 200), MARGIN)).toEqual({ width: 400, height: 180 })
   })

   it('depends on the extent, not the origin', () => {
      expect(fitWindowSize({ width: 900, height: 700 }, MIN, box(600, 500, 300, 200), MARGIN)).toEqual({ width: 580, height: 480 })
   })
})

describe('fitInitialGeometry', () => {
   it('leaves the position alone when the size fits, even out of bounds', () => {
      const position = { top: -40, left: 950 }
      const size = { width: 400, height: 300 }
      expect(fitInitialGeometry(position, size, MIN, box(1000, 800), MARGIN)).toEqual({ position, size })
   })

   it('clamps the position against the fitted size when the size shrank', () => {
      expect(fitInitialGeometry({ top: 50, left: 90 }, { width: 900, height: 300 }, MIN, box(700, 800), MARGIN))
         .toEqual({ position: { top: 50, left: 10 }, size: { width: 680, height: 300 } })
   })

   it('honors a nonzero origin', () => {
      expect(fitInitialGeometry({ top: 0, left: 0 }, { width: 900, height: 700 }, MIN, box(600, 500, 300, 200), MARGIN))
         .toEqual({ position: { top: 210, left: 310 }, size: { width: 580, height: 480 } })
   })
})
