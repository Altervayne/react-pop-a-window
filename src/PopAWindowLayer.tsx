/*
 * The boundary / portal context a window reads to learn where it clamps and where it portals into.
 * A window with no surrounding provider falls back to the viewport: clamped to window inner size,
 * portaled into <body>, positioned fixed.
 *
 * `PopAWindowLayer` overrides that boundary. In viewport mode (the default) it is a no-op passthrough
 * - identical to no provider at all. In container mode (EXPERIMENTAL) it renders a relative-positioned
 * stage, portals windows into it absolutely-positioned, clamps them to the stage's padding box, and
 * re-clamps them when the stage resizes (a ResizeObserver bumps a bounds-version the engine watches).
 * v1 limit: the stage must NOT scroll internally - a nonzero scrollTop drifts the absolute origin
 * the reported bounds are measured from.
 */

// -- React Imports --
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type React from 'react'

// -- Hook Imports --
import { readViewportBounds } from './useDraggableWindow'

// -- Type Imports --
import type { Bounds, PopAWindowLayerContext } from './types'

// #########
// # CONTEXT #
// #########

// Null until a provider supplies a value; the hook substitutes the viewport default in that case.
const LayerContext = createContext<PopAWindowLayerContext | null>(null)

// ########
// # HOOK #
// ########

/**
 * Resolves the boundary a window clamps to and the node it portals into. Returns the surrounding
 * provider's value, or a viewport default (the stable `readViewportBounds` singleton, <body>, fixed)
 * when none is present. `document.body` is read at call time, not at module load, so a head-time or
 * SSR import does not touch it.
 */
export function usePopAWindowLayer(): PopAWindowLayerContext {
   const value = useContext(LayerContext)
   if (value) return value
   return { getBounds: readViewportBounds, portalTarget: document.body, positionStrategy: 'fixed' }
}

/**
 * The box the surrounding layer clamps to right now: the viewport inner size (no provider) or the
 * container stage's client box. A render-time snapshot - the box a consumer maximizes to. Mode-agnostic,
 * so a container Maximize reads the same box the engine clamps against without touching the layer internals.
 */
export function usePopAWindowBounds(): Bounds {
   return usePopAWindowLayer().getBounds()
}

// #############
// # COMPONENT #
// #############

export interface PopAWindowLayerProps {
   /** Where the windows inside clamp and portal: the viewport (default) or this component's own stage. */
   boundary?: 'viewport' | 'container'
   /** Class on the container-mode stage (sizes / positions it). Ignored in viewport mode. */
   className?: string
   /** Inline style on the container-mode stage. Cannot drop its `position: relative`. Ignored in viewport mode. */
   style?: React.CSSProperties
   children: React.ReactNode
}

/**
 * Boundary provider for the windows it wraps. Viewport mode is a transparent passthrough (windows
 * fall through to the viewport default). Container mode (EXPERIMENTAL) confines them to a
 * relative-positioned stage, absolutely-positioned and re-clamped on stage resize.
 */
export function PopAWindowLayer({ boundary = 'viewport', className, style, children }: PopAWindowLayerProps) {
   // The stage node lives in state (via a callback ref) so the context can portal into a non-null
   // node after mount, and the getBounds reader re-forms once the node exists.
   const [stage, setStage] = useState<HTMLDivElement | null>(null)

   // Bumped by the stage's ResizeObserver so a self-shrinking / reflowing container re-clamps its
   // windows instead of stranding them.
   const [boundsVersion, setBoundsVersion] = useState(0)

   // Zero-origin padding box: clientWidth/clientHeight is the absolute-positioning origin (NOT the RO
   // contentRect, which is the content box). Stable per stage node so it can sit in the engine's deps.
   const getBounds = useCallback((): Bounds => {
      const el = stage
      return el
         ? { top: 0, left: 0, width: el.clientWidth, height: el.clientHeight }
         : { top: 0, left: 0, width: 0, height: 0 }
   }, [stage])

   useEffect(() => {
      if (!stage || typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(() => setBoundsVersion(v => v + 1))
      observer.observe(stage)
      return () => observer.disconnect()
   }, [stage])

   // Viewport mode: no wrapper, no provider - byte-for-byte the standalone default.
   if (boundary === 'viewport') return <>{children}</>

   const value: PopAWindowLayerContext = { getBounds, portalTarget: stage as HTMLElement, positionStrategy: 'absolute', boundsVersion }

   return (
      // `position: relative` last so the consumer's style cannot drop the positioning the stage needs.
      <div ref={setStage} className={className} style={{ ...style, position: 'relative' }}>
         {stage && <LayerContext.Provider value={value}>{children}</LayerContext.Provider>}
      </div>
   )
}
