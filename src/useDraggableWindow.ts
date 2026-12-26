/* eslint-disable react-hooks/refs -- sticky latest-state ref is assigned during render (the
   sanctioned pattern) so the re-clamp and the emit path read current effective values
   without stale closures or extra effect deps. */

// -- React Imports --
import { useCallback, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

// -- Corner Imports --
import { cornersOf } from './corners'

// -- Clamp Imports --
import { clampWindowPosition, clampWindowSize, fitWindowSize } from './clamp'
export { clampWindowPosition, clampWindowSize }

// -- Hook Imports --
import { useReclamp } from './useReclamp'
import { useResizeKeys } from './useResizeKeys'
import type { ResizeKeyProps } from './useResizeKeys'

// -- Type Imports --
import type { WindowPosition, WindowSize, WindowGeometry, WindowCorners, Bounds } from './types'

// #########
// # TYPES #
// #########

interface UseDraggableWindowOptions {
   /** Initial top/left, already clamped by the caller (from an anchor rect, a stored placement, etc.). */
   initialPosition: WindowPosition
   /** Initial width/height of the window, used as given; the first re-clamp fits it to the bounds. */
   initialSize: WindowSize
   /** Controlled top/left. When set, the prop is the source of truth and drags emit instead of setting state. */
   position?: WindowPosition
   /** Controlled width/height. When set, the prop is the source of truth and resizes emit instead of setting state.
    *  Never altered here: a re-clamp emits the fitted size for the consumer to apply. */
   size?: WindowSize
   /** Fires live on every move / resize tick, on setPosition, and on each re-clamp, with the new geometry + corners. */
   onGeometryChange?: (geometry: WindowGeometry, corners: WindowCorners) => void
   /** Smallest the window may be resized to, by a drag or by a re-clamp. */
   minSize: WindowSize
   /** Largest the window may be resized to (also capped by the remaining bounds). */
   maxSize: WindowSize
   /**
    * When true, drag + resize are inert (the narrow-viewport sheet fallback disables both). The
    * hook still tracks position/size, and leaves the size unfitted until it is re-enabled.
    */
   disabled: boolean
   /** Edge margin the window is kept inside of; shared with the clamp math. */
   margin: number
   /**
    * Reads the box the window is clamped inside of. Must be referentially stable (the default
    * singleton and the layer's memoized reader both are). Read only from handlers and effects,
    * never during render. Defaults to the viewport.
    */
   getBounds?: () => Bounds
   /**
    * The container re-clamp signal: when it changes, the window is re-clamped against the current
    * bounds. Omit for viewport use, where window.resize drives the re-clamp.
    */
   boundsVersion?: number
   /**
    * Whether a re-clamp shrinks a window larger than the bounds, down to `minSize`. When false only
    * the position is re-clamped. Defaults to true.
    */
   shrinkToBounds?: boolean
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
   /** Spread onto the grip with `resizeHandleProps` when keyboard resize is on; arrow keys resize, a hold is one gesture. */
   resizeKeyProps: ResizeKeyProps
   /** True while a move or resize drag is in progress (drives the user-select guard). */
   isInteracting: boolean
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
 * auto-cleans on pointer-up/cancel. When the box changes, a window larger than it shrinks to fit and
 * the position is pulled back inside, so a shrinking box cannot strand the window off-screen.
 */
export function useDraggableWindow(options: UseDraggableWindowOptions): UseDraggableWindowResult {
   const { initialPosition, initialSize, minSize, maxSize, disabled, margin, getBounds = readViewportBounds, boundsVersion, shrinkToBounds = true, position, size, onGeometryChange } = options

   // Internal state drives an uncontrolled axis and mirrors the prop of a controlled one (the sync
   // below), so dropping the prop resumes from the last controlled value.
   const [internalPosition, setInternalPosition] = useState<WindowPosition>(initialPosition)
   const [internalSize,     setInternalSize]     = useState<WindowSize>(initialSize)
   const [isInteracting, setIsInteracting] = useState(false)

   // Per-axis source of truth: the prop when present, else internal state. Every read below - the
   // pointer handlers, the clamp inputs, the returned surface, the re-clamp - uses the
   // effective value, so controlled and uncontrolled share one code path.
   const positionControlled = position !== undefined
   const sizeControlled     = size     !== undefined
   const effectivePosition  = positionControlled ? position : internalPosition
   const effectiveSize      = sizeControlled     ? size     : internalSize

   // Last geometry handed to onGeometryChange, seeded to the mount geometry so an in-bounds re-clamp
   // on mount is a no-op (never a phantom mount tick). The shallow-equal guard in `emit` reads it.
   const lastEmitted = useRef<WindowGeometry>({ top: initialPosition.top, left: initialPosition.left, width: initialSize.width, height: initialSize.height })

   // Mirror each controlled axis into internal state during render, so a released axis never paints
   // a stale value. Compared by value: an inline object with equal numbers writes nothing, and
   // Object.is keeps a NaN from re-rendering forever. lastEmitted follows, so after the consumer moves
   // the window itself, a tick that lands on the previously emitted geometry still reports.
   if (positionControlled && !(Object.is(position.top, internalPosition.top) && Object.is(position.left, internalPosition.left))) {
      setInternalPosition(position)
      lastEmitted.current = { ...lastEmitted.current, top: position.top, left: position.left }
   }
   if (sizeControlled && !(Object.is(size.width, internalSize.width) && Object.is(size.height, internalSize.height))) {
      setInternalSize(size)
      lastEmitted.current = { ...lastEmitted.current, width: size.width, height: size.height }
   }

   // Live drag state kept in refs (mutating it must not trigger a re-render).
   const moveOffset   = useRef<{ x: number; y: number } | null>(null)
   const resizeStart  = useRef<{ x: number; y: number; width: number; height: number } | null>(null)

   // The spine: a snapshot of the current effective values + config, assigned every render. The
   // re-clamp and the emit path read from it instead of a captured closure, which kills the
   // stale-closure class and keeps both callbacks stable.
   const snapshot = { effectivePosition, effectiveSize, positionControlled, sizeControlled, minSize, margin, disabled, shrinkToBounds, getBounds, onGeometryChange }
   const latest = useRef(snapshot)
   latest.current = snapshot

   // Imperative emit - the whole echo-loop defense. Called only from the pointer handlers, setPosition,
   // and the re-clamp (never from an effect keyed on position/size, which would fire on a
   // consumer's feedback re-render and spin). Stable (reads refs only) so effects can depend on it. The
   // shallow-equal guard drops a no-op tick (dragging into a wall) so it cannot bounce back as an
   // identical controlled prop.
   const emit = useCallback((geometry: WindowGeometry) => {
      const prev = lastEmitted.current
      if (prev.top === geometry.top && prev.left === geometry.left && prev.width === geometry.width && prev.height === geometry.height) return
      lastEmitted.current = geometry
      latest.current.onGeometryChange?.(geometry, cornersOf(geometry))
   }, [])

   // Fit the size to the whole box first, then the position against the fitted size, so the window slides
   // to the margin before it loses size. A disabled window keeps its size: the sheet does not use it.
   const reclamp = useCallback(() => {
      const { effectivePosition, effectiveSize, positionControlled, sizeControlled, minSize, margin, disabled, shrinkToBounds, getBounds } = latest.current
      const bounds = getBounds()
      const nextSize = shrinkToBounds && !disabled ? fitWindowSize(effectiveSize, minSize, bounds, margin) : effectiveSize
      const nextPosition = clampWindowPosition(effectivePosition, nextSize, bounds, margin)
      if (!sizeControlled) setInternalSize(nextSize)
      if (!positionControlled) setInternalPosition(nextPosition)
      emit({ top: nextPosition.top, left: nextPosition.left, width: nextSize.width, height: nextSize.height })
   }, [emit])
   useReclamp(reclamp, boundsVersion, disabled)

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
   // The shared resize step for the pointer and the keys: clamp, apply when uncontrolled, emit. The top-left corner stays fixed.
   function resizeTo(desired: WindowSize) {
      const next = clampWindowSize(desired, effectivePosition, minSize, maxSize, getBounds(), margin)
      if (!sizeControlled) setInternalSize(next)
      emit({ top: effectivePosition.top, left: effectivePosition.left, width: next.width, height: next.height })
   }
   const resizeKeyProps = useResizeKeys(
      (dw, dh) => resizeTo({ width: effectiveSize.width + dw, height: effectiveSize.height + dh }),
      disabled,
      setIsInteracting,
   )
   function onResizePointerMove(event: ReactPointerEvent) {
      const start = resizeStart.current
      if (!start) return
      resizeTo({
         width:  start.width  + (event.clientX - start.x),
         height: start.height + (event.clientY - start.y),
      })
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
      resizeKeyProps,
      isInteracting,
   }
}
