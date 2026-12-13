/*
 * Anchor placement: derive a window's initial top/left from an anchor rectangle. Open beside the
 * anchor on the side with room, flip to the other side when the preferred one is cramped, center a
 * degenerate anchor, then clamp fully inside the bounds. The anchor and the bounds must share a
 * coordinate space: in the viewport both are viewport coordinates; in a container both are the
 * container's own box (translate the anchor into that box first). The bounds' top/left origin is
 * honored in the center, fits-right, and clamp math.
 */

// -- Engine Imports --
import { clampWindowPosition } from './useDraggableWindow'

// -- Type Imports --
import type { WindowPosition, WindowSize, Bounds } from './types'

// #############
// # CONSTANTS #
// #############

// Gap between the anchor and the window's opened edge.
const DEFAULT_GAP = 16
// Edge margin the window is kept inside of.
const DEFAULT_MARGIN = 12

// #########
// # TYPES #
// #########

interface AnchoredPositionOptions {
   /** Gap between the anchor and the window; defaults to 16. */
   gap?: number
   /** Edge margin the window is kept inside of; defaults to 12. */
   margin?: number
}

// ###########
// # HELPER  #
// ###########

/**
 * Place a window beside `anchor`: to the anchor's right when the window fits there, else to its left.
 * A degenerate anchor (a zero-size rect, e.g. a ref that never measured) falls back to centered. The
 * result is clamped fully inside `bounds`.
 */
export function computeAnchoredPosition(
   anchor: DOMRect,
   size:   WindowSize,
   bounds: Bounds,
   opts:   AnchoredPositionOptions = {},
): WindowPosition {
   const gap    = opts.gap    ?? DEFAULT_GAP
   const margin = opts.margin ?? DEFAULT_MARGIN

   const isDegenerate = anchor.width === 0 && anchor.height === 0
   if (isDegenerate) {
      const centered: WindowPosition = {
         left: bounds.left + (bounds.width  - size.width)  / 2,
         top:  bounds.top  + (bounds.height - size.height) / 2,
      }
      return clampWindowPosition(centered, size, bounds, margin)
   }

   const fitsRight = anchor.right + gap + size.width <= bounds.left + bounds.width - margin
   const desiredLeft = fitsRight
      ? anchor.right + gap
      : anchor.left - gap - size.width
   const desired: WindowPosition = { left: desiredLeft, top: anchor.top }
   return clampWindowPosition(desired, size, bounds, margin)
}
