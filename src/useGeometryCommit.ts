/* eslint-disable react-hooks/refs -- the latest-callback ref is assigned during render (the sanctioned
   pattern) so a gesture end reads the current `onGeometryCommit` without re-firing on identity change. */

/*
 * Reports the window's geometry once on mount and again each time a gesture ends somewhere new. The
 * baseline is the last settled geometry; a settle that equals it is not reported, so a plain title-bar
 * click or a drag that returns to its start stays silent.
 */

// -- React Imports --
import { useEffect, useRef } from 'react'

// -- Local Imports --
import { cornersOf } from './corners'
import type { WindowGeometry, WindowCorners } from './types'

/** Calls `onGeometryCommit` on mount and when a gesture ends with a geometry that differs from the last settled one. */
export function useGeometryCommit(
   geometry: WindowGeometry,
   isInteracting: boolean,
   onGeometryCommit?: (geometry: WindowGeometry, corners: WindowCorners) => void,
): void {
   const latestCallback = useRef(onGeometryCommit)
   latestCallback.current = onGeometryCommit
   // Null until the first settle, so the mount call always fires. Updated at every settle, callback or not.
   const baseline = useRef<WindowGeometry | null>(null)

   // Depending only on `isInteracting` keeps this to settle transitions; the fresh geometry is read then.
   useEffect(() => {
      if (isInteracting) return
      const last = baseline.current
      if (last && last.top === geometry.top && last.left === geometry.left && last.width === geometry.width && last.height === geometry.height) return
      baseline.current = { ...geometry }
      latestCallback.current?.(geometry, cornersOf(geometry))
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [isInteracting])
}
