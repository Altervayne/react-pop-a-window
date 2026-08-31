/*
 * The boundary / portal context a window reads to learn where it clamps and where it portals into.
 * A window with no surrounding provider falls back to the viewport: clamped to window inner size,
 * portaled into <body>, positioned fixed. The container provider that overrides this is not here yet.
 */

// -- React Imports --
import { createContext, useContext } from 'react'

// -- Hook Imports --
import { readViewportBounds } from './useDraggableWindow'

// -- Type Imports --
import type { PopAWindowLayerContext } from './types'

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
