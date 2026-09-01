/*
 * Corner derivation for a placed rectangle. Pure math, no DOM and no React, so it reads and
 * unit-tests in isolation. The corners come out in the geometry's own coordinate space - viewport
 * coordinates for a viewport window, the container's zero-origin box for a container window.
 */

// -- Type Imports --
import type { WindowGeometry, WindowCorners } from './types'

// ###########
// # HELPER  #
// ###########

/** The four corner points of `g`, in the geometry's own coordinate space. */
export function cornersOf(g: WindowGeometry): WindowCorners {
   return {
      topLeft:     { x: g.left,           y: g.top },
      topRight:    { x: g.left + g.width, y: g.top },
      bottomLeft:  { x: g.left,           y: g.top + g.height },
      bottomRight: { x: g.left + g.width, y: g.top + g.height },
   }
}
