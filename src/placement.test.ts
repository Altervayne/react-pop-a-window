// -- Test Imports --
import { describe, it, expect } from 'vitest'

// -- Unit Under Test --
import { computeAnchoredPosition } from './placement'
import type { Bounds, WindowSize } from './types'

// A plain rect with the five values the helper reads (node has no DOMRect global); right is derived
// to stay self-consistent.
function rect(left: number, top: number, width: number, height: number) {
   return { left, top, width, height, right: left + width }
}

const SIZE: WindowSize = { width: 460, height: 540 }
const VIEWPORT: Bounds = { top: 0, left: 0, width: 1280, height: 800 }
// A smaller container box proves the helper is bounds-driven, not viewport-hardwired.
const CONTAINER: Bounds = { top: 0, left: 0, width: 700, height: 620 }

describe('computeAnchoredPosition', () => {
   it('opens to the right of the anchor when the window fits there', () => {
      const anchor = rect(100, 120, 40, 40)
      const pos = computeAnchoredPosition(anchor, SIZE, VIEWPORT)
      // right edge (140) + gap (16) leaves 460 of room before 1280 - 12, so it opens right.
      expect(pos.left).toBe(140 + 16)
      expect(pos.top).toBe(120)
   })

   it('flips to the left when the right side is cramped', () => {
      // Anchor near the right edge: right + gap + width would cross the far margin, so flip left.
      const anchor = rect(1100, 200, 40, 40)
      const pos = computeAnchoredPosition(anchor, SIZE, VIEWPORT)
      expect(pos.left).toBe(1100 - 16 - 460)
      expect(pos.top).toBe(200)
   })

   it('centers a degenerate (zero-size) anchor', () => {
      const anchor = rect(0, 0, 0, 0)
      const pos = computeAnchoredPosition(anchor, SIZE, VIEWPORT)
      expect(pos.left).toBe((1280 - 460) / 2)
      expect(pos.top).toBe((800 - 540) / 2)
   })

   it('clamps the opened position fully inside the bounds', () => {
      // Anchor high enough that top would sit above the near margin after opening; clamp to margin.
      const anchor = rect(300, -50, 40, 40)
      const pos = computeAnchoredPosition(anchor, SIZE, VIEWPORT, { margin: 12 })
      // top desired -50 clamps up to the near-edge margin.
      expect(pos.top).toBe(12)
   })

   it('is bounds-driven: the same anchor opens right in the viewport but flips left in a smaller container', () => {
      // Anchor at left 500: in the 1280 viewport the window fits to its right; in the 700 container the
      // right side is cramped, so it flips left, and the flipped left (24) still clears the margin.
      const anchor = rect(500, 100, 40, 40)
      const inViewport = computeAnchoredPosition(anchor, SIZE, VIEWPORT)
      const inContainer = computeAnchoredPosition(anchor, SIZE, CONTAINER)
      expect(inViewport.left).toBe(540 + 16)          // fits right in the wide viewport
      expect(inContainer.left).toBe(500 - 16 - 460)   // flips left in the narrow container, un-clamped
   })

   it('honors a nonzero bounds origin when centering a degenerate anchor', () => {
      const offset: Bounds = { top: 100, left: 200, width: 1000, height: 700 }
      const pos = computeAnchoredPosition(rect(0, 0, 0, 0), SIZE, offset)
      expect(pos.left).toBe(200 + (1000 - 460) / 2)
      expect(pos.top).toBe(100 + (700 - 540) / 2)
   })

   it('compares fits-right against the offset far edge', () => {
      // Far edge is 200 + 700 = 900. Anchor right 380 + gap 16 + width 460 = 856 <= 888: opens right.
      // Anchor right 420 gives 896 > 888: flips left to 380 - 16 - 460 = -96, clamped up to 212.
      const offset: Bounds = { top: 0, left: 200, width: 700, height: 800 }
      expect(computeAnchoredPosition(rect(340, 300, 40, 40), SIZE, offset).left).toBe(380 + 16)
      expect(computeAnchoredPosition(rect(380, 300, 40, 40), SIZE, offset).left).toBe(212)
   })

   it('honors a custom gap', () => {
      const anchor = rect(100, 120, 40, 40)
      const pos = computeAnchoredPosition(anchor, SIZE, VIEWPORT, { gap: 40 })
      expect(pos.left).toBe(140 + 40)
   })

   it('accepts a DOMRect-typed anchor', () => {
      // Typed as DOMRect so the typecheck proves a real DOMRect is assignable.
      const anchor = { ...rect(100, 120, 40, 40), bottom: 160, x: 100, y: 120, toJSON: () => ({}) } as DOMRect
      expect(computeAnchoredPosition(anchor, SIZE, VIEWPORT).left).toBe(140 + 16)
   })
})
