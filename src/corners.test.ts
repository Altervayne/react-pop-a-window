// -- Test Imports --
import { describe, it, expect } from 'vitest'

// -- Unit Under Test --
import { cornersOf } from './corners'
import type { WindowGeometry } from './types'

// cornersOf reads left/top/width/height only and never touches the DOM, so the same rectangle in
// two coordinate spaces (a viewport-origin geometry and a container-local one) exercises identical
// math on different numbers - proving it is coordinate-space-agnostic.
describe('cornersOf', () => {
   for (const [label, g] of [
      ['viewport-origin', { top: 120, left: 100, width: 460, height: 540 }],
      ['container-local', { top: 8,   left: 12,  width: 200, height: 150 }],
   ] as const satisfies readonly (readonly [string, WindowGeometry])[]) {
      it(`derives all four corners from the rect (${label})`, () => {
         expect(cornersOf(g)).toEqual({
            topLeft:     { x: g.left,           y: g.top },
            topRight:    { x: g.left + g.width, y: g.top },
            bottomLeft:  { x: g.left,           y: g.top + g.height },
            bottomRight: { x: g.left + g.width, y: g.top + g.height },
         })
      })
   }
})
