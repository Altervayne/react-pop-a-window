/*
 * Shared geometry and layer types for the floating-window primitive. The engine, shell, placement
 * helper, and boundary layer all speak these shapes, so they live in one place with no imports.
 */

/** A window's top-left corner, in the coordinate origin of its bounds. */
export interface WindowPosition {
   top:  number
   left: number
}

/** A window's body dimensions. */
export interface WindowSize {
   width:  number
   height: number
}

/** A full placed rectangle: top-left plus dimensions, in the bounds' coordinate origin. */
export interface WindowGeometry {
   top:    number
   left:   number
   width:  number
   height: number
}

/** One corner point, in the geometry's own coordinate space. */
export interface WindowCorner {
   x: number
   y: number
}

/** The four corners of a placed rectangle, each in the geometry's own coordinate space. */
export interface WindowCorners {
   topLeft:     WindowCorner
   topRight:    WindowCorner
   bottomLeft:  WindowCorner
   bottomRight: WindowCorner
}

/**
 * The box a window is kept inside of. top/left is the coordinate origin the window is placed
 * within: 0/0 for the viewport, and 0/0 for a container's own absolute box. The clamp math reads
 * width/height only, so the origin stays zero.
 */
export interface Bounds {
   top:    number
   left:   number
   width:  number
   height: number
}

/**
 * What a window reads from its surrounding layer. `getBounds` must be referentially stable so the
 * engine's resize listener is not re-subscribed every render. `portalTarget` is the DOM node
 * windows portal into; `positionStrategy` is the CSS positioning they use inside it.
 */
export interface PopAWindowLayerContext {
   getBounds:        () => Bounds
   portalTarget:     HTMLElement
   positionStrategy: 'fixed' | 'absolute'
   /**
    * The container re-clamp signal: a container layer bumps it (via a ResizeObserver) so a window
    * pulls back inside the resized box. A viewport layer omits it - those windows re-clamp on
    * window.resize instead.
    */
   boundsVersion?: number
}
