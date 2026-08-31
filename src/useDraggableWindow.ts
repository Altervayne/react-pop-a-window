// -- React Imports --
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

// -- Type Imports --
import type { WindowPosition, WindowSize, Bounds } from './types'

// #########
// # TYPES #
// #########

interface UseDraggableWindowOptions {
   /** Initial top/left, already clamped by the caller (from an anchor rect, a stored placement, etc.). */
   initialPosition: WindowPosition
   /** Initial width/height of the window body. */
   initialSize: WindowSize
   /** Smallest the window may be resized to. */
   minSize: WindowSize
   /** Largest the window may be resized to (also capped by the remaining bounds). */
   maxSize: WindowSize
   /**
    * When true, drag + resize are inert (the narrow-viewport sheet fallback disables both). The
    * hook still tracks position/size so re-enabling keeps the last values.
    */
   disabled: boolean
   /** Edge margin the window is kept inside of; shared with the clamp math. */
   margin: number
   /**
    * Reads the box the window is clamped inside of. Must be referentially stable (the default
    * singleton and the layer's memoized reader both are) so the resize listener is not
    * re-subscribed every render. Defaults to the viewport.
    */
   getBounds?: () => Bounds
   /**
    * The container re-clamp signal: when it changes, the stored position is re-clamped against the
    * current bounds. Omit for viewport use, where window.resize drives the re-clamp.
    */
   boundsVersion?: number
}

interface UseDraggableWindowResult {
   position: WindowPosition
   size:     WindowSize
   /** Programmatic placement (e.g. re-centering when the anchor changes). */
   setPosition: (position: WindowPosition) => void
   /** Spread onto the title bar; starts a move-drag on pointer-down. */
   titleBarProps: {
      onPointerDown:   (event: ReactPointerEvent) => void
      onPointerMove:   (event: ReactPointerEvent) => void
      onPointerUp:     (event: ReactPointerEvent) => void
      onPointerCancel: (event: ReactPointerEvent) => void
   }
   /** Spread onto the bottom-right resize grip; starts a resize-drag on pointer-down. */
   resizeHandleProps: {
      onPointerDown:   (event: ReactPointerEvent) => void
      onPointerMove:   (event: ReactPointerEvent) => void
      onPointerUp:     (event: ReactPointerEvent) => void
      onPointerCancel: (event: ReactPointerEvent) => void
   }
   /** True while a move or resize drag is in progress (drives the user-select guard). */
   isInteracting: boolean
}

// ############
// # PURE MATH #
// ############
// These are extracted as pure functions (no DOM, no React) so the clamp logic is unit-testable
// in isolation. The window drag/resize interaction is just these two applied to pointer state.

// Two-sided clamp: never past the far edge (Math.min) and never before the near edge (Math.max).
// The near-edge floor matters because a Math.min-only clamp lets `viewportSize - size - margin` go
// negative and push the box off-screen.
function clampAxis(desired: number, size: number, viewportSize: number, margin: number): number {
   return Math.max(margin, Math.min(desired, viewportSize - size - margin))
}

/**
 * Clamp a desired top/left so the window of `size` stays fully inside `bounds` (both axes),
 * reusing the exact two-sided `clampAxis` rule.
 */
export function clampWindowPosition(
   position: WindowPosition,
   size:     WindowSize,
   bounds:   Bounds,
   margin:   number,
): WindowPosition {
   return {
      left: clampAxis(position.left, size.width,  bounds.width,  margin),
      top:  clampAxis(position.top,  size.height, bounds.height, margin),
   }
}

/**
 * Clamp a desired width/height to [minSize, maxSize], further capped so the window's far edge
 * (at `position`) never crosses the bounds margin. The lower bound wins if the two collide, so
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
   const availableWidth  = bounds.width  - position.left - margin
   const availableHeight = bounds.height - position.top  - margin
   const width  = Math.max(minSize.width,  Math.min(desired.width,  maxSize.width,  availableWidth))
   const height = Math.max(minSize.height, Math.min(desired.height, maxSize.height, availableHeight))
   return { width, height }
}

// ########
// # HOOK #
// ########

// Stable module-level default so the reference passed as `getBounds` does not change per render.
export const readViewportBounds = (): Bounds => ({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight })

/**
 * Pointer-Events drag + resize for a floating window, no dependency. A move-drag records the
 * pointer's offset within the window on pointer-down, captures the pointer, and on every move
 * re-derives top/left through the shared bounds clamp. A resize-drag records the start pointer
 * and size, then grows width/height clamped to min/max and the remaining bounds. Pointer
 * capture (not global document listeners) keeps tracking when the pointer leaves the handle and
 * auto-cleans on pointer-up/cancel. A resize listener re-clamps the stored position so a
 * shrinking box can never strand the window off-screen.
 */
export function useDraggableWindow(options: UseDraggableWindowOptions): UseDraggableWindowResult {
   const { initialPosition, initialSize, minSize, maxSize, disabled, margin, getBounds = readViewportBounds, boundsVersion } = options

   const [position, setPosition] = useState<WindowPosition>(initialPosition)
   const [size,     setSize]     = useState<WindowSize>(initialSize)
   const [isInteracting, setIsInteracting] = useState(false)

   // Live drag state kept in refs (mutating it must not trigger a re-render).
   const moveOffset   = useRef<{ x: number; y: number } | null>(null)
   const resizeStart  = useRef<{ x: number; y: number; width: number; height: number } | null>(null)

   // Re-clamp on resize so the window can't be left stranded off-screen. `size` is a dep so the
   // listener always clamps against the current box; the functional updater reads the latest
   // position, and fresh bounds are measured each time. `getBounds` must be referentially stable
   // or this listener re-subscribes every render.
   useEffect(() => {
      function handleResize() {
         setPosition(current => clampWindowPosition(current, size, getBounds(), margin))
      }
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
   }, [margin, size, getBounds])

   // Container re-clamp: when the surrounding container resizes it bumps `boundsVersion`, and the stored
   // position is pulled back inside the (possibly smaller) box. Keyed on boundsVersion ONLY on purpose:
   // size / margin / getBounds are read fresh here but are deliberately NOT deps, so a resize-drag (which
   // streams size updates) never triggers this and jerks the window's top-left. window.resize is handled
   // by the effect above; this covers a container that shrinks without a window resize.
   useEffect(() => {
      if (boundsVersion === undefined) return
      // Synchronizing to an external size signal is the point here, so the set-state-in-effect guard
      // does not apply; the guarded early-return keeps viewport-mode windows out of this entirely.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPosition(current => clampWindowPosition(current, size, getBounds(), margin))
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [boundsVersion])

   // ============
   //  Move drag
   // ============
   function onMovePointerDown(event: ReactPointerEvent) {
      if (disabled) return
      // Don't start a drag when the press lands on an interactive control inside the title bar
      // (e.g. the close button). Otherwise setPointerCapture below redirects the pointer to the
      // title bar and the control's click never fires, the window becomes impossible to close.
      if ((event.target as Element).closest('button, input, select, textarea, a, [role="button"]')) return
      moveOffset.current = { x: event.clientX - position.left, y: event.clientY - position.top }
      event.currentTarget.setPointerCapture(event.pointerId)
      setIsInteracting(true)
   }
   function onMovePointerMove(event: ReactPointerEvent) {
      const offset = moveOffset.current
      if (!offset) return
      const desired: WindowPosition = { left: event.clientX - offset.x, top: event.clientY - offset.y }
      setPosition(clampWindowPosition(desired, size, getBounds(), margin))
   }
   function endMove(event: ReactPointerEvent) {
      if (!moveOffset.current) return
      moveOffset.current = null
      if (event.currentTarget.hasPointerCapture?.(event.pointerId))
         event.currentTarget.releasePointerCapture(event.pointerId)
      setIsInteracting(false)
   }

   // ============
   //  Resize drag
   // ============
   function onResizePointerDown(event: ReactPointerEvent) {
      if (disabled) return
      // The grip lives on the title-bar's sibling; stop the event so it does not also start a move.
      event.stopPropagation()
      resizeStart.current = { x: event.clientX, y: event.clientY, width: size.width, height: size.height }
      event.currentTarget.setPointerCapture(event.pointerId)
      setIsInteracting(true)
   }
   function onResizePointerMove(event: ReactPointerEvent) {
      const start = resizeStart.current
      if (!start) return
      const desired: WindowSize = {
         width:  start.width  + (event.clientX - start.x),
         height: start.height + (event.clientY - start.y),
      }
      setSize(clampWindowSize(desired, position, minSize, maxSize, getBounds(), margin))
   }
   function endResize(event: ReactPointerEvent) {
      if (!resizeStart.current) return
      resizeStart.current = null
      if (event.currentTarget.hasPointerCapture?.(event.pointerId))
         event.currentTarget.releasePointerCapture(event.pointerId)
      setIsInteracting(false)
   }

   return {
      position,
      size,
      setPosition,
      titleBarProps: {
         onPointerDown:   onMovePointerDown,
         onPointerMove:   onMovePointerMove,
         onPointerUp:     endMove,
         onPointerCancel: endMove,
      },
      resizeHandleProps: {
         onPointerDown:   onResizePointerDown,
         onPointerMove:   onResizePointerMove,
         onPointerUp:     endResize,
         onPointerCancel: endResize,
      },
      isInteracting,
   }
}
