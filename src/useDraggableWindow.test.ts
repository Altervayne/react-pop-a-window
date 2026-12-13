// -- Test Imports --
import { describe, it, expect } from 'vitest'

// -- Unit Imports --
import { clampWindowPosition, clampWindowSize } from './useDraggableWindow'
import type { Bounds } from './types'

// The clamp functions read the box's origin and extent, so the same assertions must hold for any
// box. Run every case against a viewport-shaped box and a smaller container-shaped box (both zero
// origin) to prove they are boundary-agnostic, then against an offset box for the origin math.
const viewport: Bounds  = { top: 0, left: 0, width: 1280, height: 800 }
const container: Bounds = { top: 0, left: 0, width: 400,  height: 300 }
const offset: Bounds    = { top: 100, left: 200, width: 400, height: 300 }
const margin = 12

describe('clampWindowPosition', () => {
   for (const bounds of [viewport, container]) {
      const label = `box ${bounds.width}x${bounds.height}`

      it(`leaves a fully-inside position unchanged (${label})`, () => {
         const size = { width: 100, height: 80 }
         const position = { top: 50, left: 60 }
         expect(clampWindowPosition(position, size, bounds, margin)).toEqual(position)
      })

      it(`clamps a past-far-edge position to width/height - size - margin (${label})`, () => {
         const size = { width: 100, height: 80 }
         const desired = { top: 100000, left: 100000 }
         expect(clampWindowPosition(desired, size, bounds, margin)).toEqual({
            left: bounds.width  - size.width  - margin,
            top:  bounds.height - size.height - margin,
         })
      })

      it(`clamps a before-near-edge position up to the margin (${label})`, () => {
         const size = { width: 100, height: 80 }
         const desired = { top: -500, left: -500 }
         expect(clampWindowPosition(desired, size, bounds, margin)).toEqual({ left: margin, top: margin })
      })

      it(`clamps each axis independently (${label})`, () => {
         const size = { width: 100, height: 80 }
         // Left inside, top past the far edge: only top moves.
         const desired = { top: 100000, left: 40 }
         expect(clampWindowPosition(desired, size, bounds, margin)).toEqual({
            left: 40,
            top:  bounds.height - size.height - margin,
         })
      })
   }

   it('falls to the near-edge floor when the window is larger than the box', () => {
      // A window wider/taller than the box drives width - size - margin negative; the Math.max
      // floor (margin) wins, so the window never lands before the near edge.
      const oversized = { width: 5000, height: 5000 }
      const desired = { top: 200, left: 200 }
      expect(clampWindowPosition(desired, oversized, container, margin)).toEqual({ left: margin, top: margin })
   })

   describe('offset box (nonzero origin)', () => {
      const size = { width: 100, height: 80 }

      it('leaves a fully-inside position unchanged', () => {
         const position = { top: 150, left: 260 }
         expect(clampWindowPosition(position, size, offset, margin)).toEqual(position)
      })

      it('clamps a past-far-edge position to origin + extent - size - margin', () => {
         expect(clampWindowPosition({ top: 100000, left: 100000 }, size, offset, margin)).toEqual({
            left: offset.left + offset.width  - size.width  - margin,
            top:  offset.top  + offset.height - size.height - margin,
         })
      })

      it('floors a before-near-edge position at origin + margin', () => {
         expect(clampWindowPosition({ top: -500, left: -500 }, size, offset, margin)).toEqual({
            left: offset.left + margin,
            top:  offset.top  + margin,
         })
      })

      it('floors an oversized window at origin + margin', () => {
         const oversized = { width: 5000, height: 5000 }
         expect(clampWindowPosition({ top: 300, left: 300 }, oversized, offset, margin)).toEqual({
            left: offset.left + margin,
            top:  offset.top  + margin,
         })
      })
   })
})

describe('clampWindowSize', () => {
   const minSize = { width: 120, height: 100 }
   const maxSize = { width: 900, height: 700 }

   for (const bounds of [viewport, container]) {
      const label = `box ${bounds.width}x${bounds.height}`
      // Anchor near the near edge so the far-edge cap does not interfere with the min/max cases.
      const position = { top: margin, left: margin }

      it(`leaves a within-range size unchanged (${label})`, () => {
         const desired = { width: 200, height: 150 }
         expect(clampWindowSize(desired, position, minSize, maxSize, bounds, margin)).toEqual(desired)
      })

      it(`clamps a below-min size up to min (${label})`, () => {
         const desired = { width: 10, height: 10 }
         expect(clampWindowSize(desired, position, minSize, maxSize, bounds, margin)).toEqual(minSize)
      })
   }

   it('clamps an above-max size down to max (box large enough to isolate the max cap)', () => {
      const desired = { width: 100000, height: 100000 }
      const position = { top: margin, left: margin }
      expect(clampWindowSize(desired, position, minSize, maxSize, viewport, margin)).toEqual(maxSize)
   })

   it('caps the size at the far edge when the window sits near the far edge', () => {
      // Available room is bounds.width/height - position - margin; a huge desired size shrinks to
      // it. Position so the cap lands above min, isolating the far-edge behavior from the min floor.
      const position = { top: 158, left: 238 }
      const desired = { width: 100000, height: 100000 }
      const result = clampWindowSize(desired, position, minSize, maxSize, container, margin)
      expect(result).toEqual({
         width:  container.width  - position.left - margin,
         height: container.height - position.top  - margin,
      })
   })

   it('lets min win when available space is smaller than min (never inverts)', () => {
      // Position so close to the far edge that the far-edge cap falls below min; the Math.max floor
      // keeps the size at min rather than producing a smaller or negative box.
      const position = { top: container.height - 20, left: container.width - 20 }
      const desired = { width: 500, height: 500 }
      expect(clampWindowSize(desired, position, minSize, maxSize, container, margin)).toEqual(minSize)
   })

   it('caps the size at the offset box far edge (origin + extent - position - margin)', () => {
      // Position so the cap lands above min, isolating the far-edge behavior from the min floor.
      const position = { top: 258, left: 438 }
      const desired = { width: 100000, height: 100000 }
      expect(clampWindowSize(desired, position, minSize, maxSize, offset, margin)).toEqual({
         width:  offset.left + offset.width  - position.left - margin,
         height: offset.top  + offset.height - position.top  - margin,
      })
   })
})
