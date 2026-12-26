// -- Type Imports --
import type { WindowPosition, WindowSize, Bounds } from './types'

// ############
// # PURE MATH #
// ############
// These are extracted as pure functions (no DOM, no React) so the clamp logic is unit-testable
// in isolation. The window drag/resize interaction is just the first two applied to pointer state.

// Two-sided clamp: never past the far edge (Math.min) and never before the near edge (Math.max).
// The near-edge floor matters because a Math.min-only clamp lets `viewportSize - size - margin` go
// negative and push the box off-screen. `origin` is the box's near edge in the window's coordinate
// space, so both edges shift with it; a zero origin reduces to the plain extent math.
function clampAxis(desired: number, size: number, origin: number, extent: number, margin: number): number {
   return Math.max(origin + margin, Math.min(desired, origin + extent - size - margin))
}

/**
 * Clamp a desired top/left so the window of `size` stays fully inside `bounds` (both axes, honoring
 * the box's top/left origin), reusing the exact two-sided `clampAxis` rule.
 */
export function clampWindowPosition(
   position: WindowPosition,
   size:     WindowSize,
   bounds:   Bounds,
   margin:   number,
): WindowPosition {
   return {
      left: clampAxis(position.left, size.width,  bounds.left, bounds.width,  margin),
      top:  clampAxis(position.top,  size.height, bounds.top,  bounds.height, margin),
   }
}

/**
 * Clamp a desired width/height to [minSize, maxSize], further capped so the window's far edge
 * (at `position`) never crosses the bounds' far edge minus the margin. The lower bound wins if the two collide, so
 * the window never inverts.
 */
export function clampWindowSize(
   desired:  WindowSize,
   position: WindowPosition,
   minSize:  WindowSize,
   maxSize:  WindowSize,
   bounds:   Bounds,
   margin:   number,
): WindowSize {
   const availableWidth  = bounds.left + bounds.width  - position.left - margin
   const availableHeight = bounds.top  + bounds.height - position.top  - margin
   const width  = Math.max(minSize.width,  Math.min(desired.width,  maxSize.width,  availableWidth))
   const height = Math.max(minSize.height, Math.min(desired.height, maxSize.height, availableHeight))
   return { width, height }
}

// Shrink-only, so a size already below the floor stays as given. A box with no extent (a hidden or
// unmeasured container) is not a limit; fitting to it would collapse the window for good.
function fitAxis(size: number, minSize: number, extent: number, margin: number): number {
   return extent > 0 ? Math.min(size, Math.max(minSize, extent - 2 * margin)) : size
}

/**
 * Shrink a size to the whole box minus a margin on each side, down to `minSize`. Never grows it.
 * Below `minSize` plus margins the floor wins and the window overflows the far edge.
 */
export function fitWindowSize(size: WindowSize, minSize: WindowSize, bounds: Bounds, margin: number): WindowSize {
   return {
      width:  fitAxis(size.width,  minSize.width,  bounds.width,  margin),
      height: fitAxis(size.height, minSize.height, bounds.height, margin),
   }
}

/** Fit an opening window to `bounds`. The position is clamped only when the size had to shrink. */
export function fitInitialGeometry(
   position: WindowPosition,
   size:     WindowSize,
   minSize:  WindowSize,
   bounds:   Bounds,
   margin:   number,
): { position: WindowPosition; size: WindowSize } {
   const fitted = fitWindowSize(size, minSize, bounds, margin)
   if (fitted.width === size.width && fitted.height === size.height) return { position, size }
   return { position: clampWindowPosition(position, fitted, bounds, margin), size: fitted }
}
