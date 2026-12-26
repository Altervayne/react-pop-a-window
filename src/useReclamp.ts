/*
 * Decides when a window is re-clamped; the caller supplies the re-clamp itself. The work runs in an
 * effect rather than in the resize listener: on the resize that crosses the sheet breakpoint, a
 * synchronous listener would still read the `disabled` value of the previous render.
 */

// -- React Imports --
import { useEffect, useRef, useState } from 'react'

/**
 * Runs `reclamp` after each window resize, each `boundsVersion` change, and when `disabled` turns
 * false. `reclamp` must be referentially stable. At mount it runs only when `boundsVersion` is set.
 */
export function useReclamp(reclamp: () => void, boundsVersion: number | undefined, disabled: boolean): void {
   const [resizeCount, setResizeCount] = useState(0)
   useEffect(() => {
      function handleResize() { setResizeCount(count => count + 1) }
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
   }, [])

   // Never keyed on position or size: a resize-drag streams size updates, and re-clamping on those
   // would jerk the window's top-left.
   useEffect(() => {
      if (resizeCount === 0 && boundsVersion === undefined) return
      reclamp()
   }, [resizeCount, boundsVersion, reclamp])

   // The size is not fitted while disabled, so catch up on the way out. The ref limits this to a real
   // transition; StrictMode's second effect run sees no change.
   const wasDisabled = useRef(disabled)
   useEffect(() => {
      const enabled = wasDisabled.current && !disabled
      wasDisabled.current = disabled
      if (enabled) reclamp()
   }, [disabled, reclamp])
}
