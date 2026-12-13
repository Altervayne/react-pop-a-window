/* eslint-disable react-hooks/refs -- sticky latest-state ref is assigned during render (the
   sanctioned pattern) so the resize listeners and the emit path read current effective values
   without stale closures or extra effect deps. */

// -- React Imports --
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

// -- Corner Imports --
import { cornersOf } from './corners'

// -- Type Imports --
import type { WindowPosition, WindowSize, WindowGeometry, WindowCorners, Bounds } from './types'

// #########
// # TYPES #
// #########

interface UseDraggableWindowOptions {
   /** Initial top/left, already clamped by the caller (from an anchor rect, a stored placement, etc.). */
   initialPosition: WindowPosition
   /** Initial width/height of the window body. */
   initialSize: WindowSize
   /** Controlled top/left. When set, the prop is the source of truth and drags emit instead of setting state. */
   position?: WindowPosition
   /** Controlled width/height. When set, the prop is the source of truth and resizes emit instead of setting state. */
   size?: WindowSize
   /** Fires live on every move / resize tick, on setPosition, and on each re-clamp, with the new geometry + corners. */
   onGeometryChange?: (geometry: WindowGeometry, corners: WindowCorners) => void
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
   const { initialPosition, initialSize, minSize, maxSize, disabled, margin, getBounds = readViewportBounds, boundsVersion, position, size, onGeometryChange } = options

   // Internal state seeds the uncontrolled path and stays live even when a prop drives rendering,
   // so re-enabling (or dropping the prop) resumes from the last known value.
   const [internalPosition, setInternalPosition] = useState<WindowPosition>(initialPosition)
   const [internalSize,     setInternalSize]     = useState<WindowSize>(initialSize)
   const [isInteracting, setIsInteracting] = useState(false)

   // Per-axis source of truth: the prop when present, else internal state. Every read below - the
   // pointer handlers, the clamp inputs, the returned surface, both re-clamp effects - uses the
   // effective value, so controlled and uncontrolled share one code path.
   const positionControlled = position !== undefined
   const sizeControlled     = size     !== undefined
   const effectivePosition  = positionControlled ? position : internalPosition
   const effectiveSize      = sizeControlled     ? size     : internalSize

   // Live drag state kept in refs (mutating it must not trigger a re-render).
   const moveOffset   = useRef<{ x: number; y: number } | null>(null)
   const resizeStart  = useRef<{ x: number; y: number; width: number; height: number } | null>(null)

   // The spine: a snapshot of the current effective values + config, assigned every render. The
   // re-clamp effects and the emit path read from it instead of a captured closure, which kills the
   // stale-closure class and lets the effects keep tiny, stable dep lists.
   const snapshot = { effectivePosition, effectiveSize, positionControlled, sizeControlled, minSize, maxSize, margin, getBounds, onGeometryChange }
   const latest = useRef(snapshot)
   latest.current = snapshot

   // Last geometry handed to onGeometryChange, seeded to the mount geometry so an in-bounds re-clamp
   // on mount is a no-op (never a phantom mount tick). The shallow-equal guard below reads it.
   const lastEmitted = useRef<WindowGeometry>({ top: initialPosition.top, left: initialPosition.left, width: initialSize.width, height: initialSize.height })

   // Imperative emit - the whole echo-loop defense. Called only from the pointer handlers, setPosition,
   // and the two re-clamp listeners (never from an effect keyed on position/size, which would fire on a
   // consumer's feedback re-render and spin). Stable (reads refs only) so effects can depend on it. The
   // shallow-equal guard drops a no-op tick (dragging into a wall) so it cannot bounce back as an
   // identical controlled prop.
   const emit = useCallback((geometry: WindowGeometry) => {
      const prev = lastEmitted.current
      if (prev.top === geometry.top && prev.left === geometry.left && prev.width === geometry.width && prev.height === geometry.height) return
      lastEmitted.current = geometry
      latest.current.onGeometryChange?.(geometry, cornersOf(geometry))
   }, [])

   // Re-clamp on resize so the window can't be left stranded off-screen. Reads the effective values
   // from `latest`, so `size` is no longer a dep and the listener subscribes once. Uncontrolled ->
   // pull internal state back inside; both modes -> emit the re-clamped geometry.
   useEffect(() => {
      function handleResize() {
         const { effectivePosition, effectiveSize, positionControlled, margin, getBounds } = latest.current
         const next = clampWindowPosition(effectivePosition, effectiveSize, getBounds(), margin)
         if (!positionControlled) setInternalPosition(next)
         emit({ top: next.top, left: next.left, width: effectiveSize.width, height: effectiveSize.height })
      }
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
   }, [emit])

   // Container re-clamp: when the surrounding container resizes it bumps `boundsVersion`, and the stored
   // position is pulled back inside the (possibly smaller) box. Keyed on boundsVersion ONLY on purpose:
   // effective size / margin / getBounds are read fresh from `latest` but are deliberately NOT deps, so a
   // resize-drag (which streams size updates) never triggers this and jerks the window's top-left.
   // window.resize is handled by the effect above; this covers a container that shrinks without one.
   useEffect(() => {
      if (boundsVersion === undefined) return
      const { effectivePosition, effectiveSize, positionControlled, margin, getBounds } = latest.current
      const next = clampWindowPosition(effectivePosition, effectiveSize, getBounds(), margin)
      // Synchronizing to an external size signal is the point here; the guarded early-return keeps
      // viewport-mode windows out of this entirely.
      if (!positionControlled) setInternalPosition(next)
      emit({ top: next.top, left: next.left, width: effectiveSize.width, height: effectiveSize.height })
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
      moveOffset.current = { x: event.clientX - effectivePosition.left, y: event.clientY - effectivePosition.top }
      event.currentTarget.setPointerCapture(event.pointerId)
      setIsInteracting(true)
   }
   function onMovePointerMove(event: ReactPointerEvent) {
      const offset = moveOffset.current
      if (!offset) return
      const desired: WindowPosition = { left: event.clientX - offset.x, top: event.clientY - offset.y }
      const next = clampWindowPosition(desired, effectiveSize, getBounds(), margin)
      if (!positionControlled) setInternalPosition(next)
      emit({ top: next.top, left: next.left, width: effectiveSize.width, height: effectiveSize.height })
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
      resizeStart.current = { x: event.clientX, y: event.clientY, width: effectiveSize.width, height: effectiveSize.height }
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
      const next = clampWindowSize(desired, effectivePosition, minSize, maxSize, getBounds(), margin)
      if (!sizeControlled) setInternalSize(next)
      emit({ top: effectivePosition.top, left: effectivePosition.left, width: next.width, height: next.height })
   }
   function endResize(event: ReactPointerEvent) {
      if (!resizeStart.current) return
      resizeStart.current = null
      if (event.currentTarget.hasPointerCapture?.(event.pointerId))
         event.currentTarget.releasePointerCapture(event.pointerId)
      setIsInteracting(false)
   }

   // Programmatic placement through the shared commit path: clamp the argument against current
   // bounds (so it can never strand off-screen), then uncontrolled -> set internal state + emit;
   // controlled -> emit only (advisory - it asks the consumer to move via onGeometryChange).
   function commitPosition(next: WindowPosition) {
      const clamped = clampWindowPosition(next, effectiveSize, getBounds(), margin)
      if (!positionControlled) setInternalPosition(clamped)
      emit({ top: clamped.top, left: clamped.left, width: effectiveSize.width, height: effectiveSize.height })
   }

   return {
      position: effectivePosition,
      size:     effectiveSize,
      setPosition: commitPosition,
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
