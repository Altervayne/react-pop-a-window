// -- React Imports --
import type React from 'react'
import type { ReactNode } from 'react'

// -- Root Prop Imports --
import type { PopAWindowRootProps } from './rootProps'

// -- Type Imports --
import type { WindowPosition, WindowSize, WindowGeometry, WindowCorners } from './types'

/** Consumer classes added to each part of the window, beside the part's own `paw-*` class. */
export interface PopAWindowClassNames {
   titleBar?: string
   icon?: string
   title?: string
   closeButton?: string
   /** Added to the body's class, whether that is the default or a `bodyClassName`. */
   body?: string
   resizeGrip?: string
}

export interface PopAWindowProps {
   /** Title-bar label + the accessible name of the window. */
   title: string
   /** Optional leading icon in the title bar. */
   icon?: ReactNode
   /** Initial top/left, already clamped by the caller (it owns anchor / stored-placement logic). Clamped
    *  again only when `initialSize` had to shrink to fit. */
   initialPosition: WindowPosition
   /** Initial width/height. A window larger than the viewport or container shrinks to fit, on open and
    *  whenever that box changes, down to `minSize`. It does not grow back. */
   initialSize?: WindowSize
   /** Controlled top/left, mirroring `initialPosition`. When set, the prop drives placement (e.g. maximize). */
   position?: WindowPosition
   /** Controlled width/height, mirroring `initialSize`. When set, the prop drives sizing (e.g. maximize).
    *  Never altered: when the box shrinks, `onGeometryChange` reports the size that would fit. */
   size?: WindowSize
   /** Fires live during a move / resize gesture (and on each re-clamp), with the current geometry + corners. */
   onGeometryChange?: (geometry: WindowGeometry, corners: WindowCorners) => void
   /** Resize floor / ceiling. The floor also wins over a smaller viewport or container, where the window
    *  overflows the far edge. */
   minSize?: WindowSize
   maxSize?: WindowSize
   /** Edge margin the window is kept inside of. */
   margin?: number
   /** Whether the window can be resized. When false the grip is not rendered and the size stays at
    *  `initialSize` (or the controlled `size`), unclamped: it does not shrink to fit. */
   resizable?: boolean
   /** Whether the resize grip is a tab stop that the arrow keys resize: 10px a press, 50px with Shift, the
    *  top-left corner fixed, within `minSize`, `maxSize`, and the bounds. A held key is one gesture, so
    *  `onGeometryCommit` fires once on release. On by default; false renders the grip as a pointer-only handle. */
   keyboardResize?: boolean
   /** Extra title-bar controls, rendered between the title and the close button. An action element owns
    *  its own pointer handlers (a non-interactive drag handle should stopPropagation so it never starts a
    *  title-bar drag; a button already bails out of the drag on its own). */
   headerActions?: ReactNode
   /** Class for the body wrapper. Replaces the base `paw-window-body` class (padded / scrolling); content
    *  that owns its own scroll passes a bare variant. `classNames.body` is added on top of it. */
   bodyClassName?: string
   /** Extra classes for the window's parts. Each one is added to the part's `paw-*` class. */
   classNames?: PopAWindowClassNames
   /** Move focus into the window on open, restoring the previously-focused element on close. Off for a
    *  window that must leave an underlying field focused. */
   focusOnOpen?: boolean
   /** Whether the Escape key closes the window. An Escape whose default is already prevented closes nothing.
    *  - `true`: closes when the key lands inside it, or when it is the last-activated window and the key
    *    lands outside every window.
    *  - `false`: never closes on Escape.
    *  - `'always'`: closes on any Escape.
    *  - `'inside'`: closes only when the key lands inside it, never on an Escape from outside. */
   escapeCloses?: boolean | 'always' | 'inside'
   /** Fires once when the window opens, and on every pointerdown or focus inside it (not inside a child window). */
   onActivate?: () => void
   /** Fires once when a pointerdown or focus lands outside the window after it was activated. The old window
    *  reports before the new one's `onActivate`. Closing or unmounting does not fire it, a click in a
    *  cross-origin iframe is not seen, and a popover portaled out of the window counts as leaving. */
   onDeactivate?: () => void
   /** Adds the `paw-window-active` class to the root. */
   active?: boolean
   /** Whether to degrade to a near-full-screen sheet (drag / resize off) below `sheetBreakpoint`. */
   sheetFallback?: boolean
   /** Viewport width below which the sheet fallback kicks in. */
   sheetBreakpoint?: number
   /** Called once on mount, with the geometry after the shrink-to-fit (so do not blindly overwrite a saved size with it), and when a move / resize gesture ends with a geometry different from the last settled one; carries the geometry + corners, for callers that persist it. */
   onGeometryCommit?: (geometry: WindowGeometry, corners: WindowCorners) => void
   /** Overrides the close glyph. Defaults to a built-in inline X. */
   closeIcon?: ReactNode
   /** Overrides the close button's title / aria-label. */
   closeLabel?: string
   /** Overrides the resize grip's aria-label. */
   resizeLabel?: string
   /** Play the pop-in animation on mount. Off for a window whose opacity is externally controlled (see
    *  `dimmed`): the mount animation forwards-fills opacity:1 and would outrank the dim. */
   animateIn?: boolean
   /** Dim the window as "in transit". */
   dimmed?: boolean
   /** Extra class on the window root. */
   className?: string
   /** Merged into the window's inline style, consumer values winning (e.g. a coordinator-fed zIndex). */
   style?: React.CSSProperties
   /** Stop a right-click from bubbling past the window root through the React tree. A portaled window
    *  bubbles synthetic events up the React tree, not the DOM tree, so a consumer that portals over its
    *  own right-click surface opts in to keep its context menu from firing on top. */
   stopContextMenuPropagation?: boolean
   /** Stop a press on the window (`pointerdown`, `mousedown`, `click`, `dblclick`) from bubbling past the
    *  window root through the React tree, so the component the window portals from does not react to it.
    *  `pointermove`, `pointerup`, and wheel still pass, so a host drag that crosses the window can finish.
    *  Limit: React's stop also stops the native event at the portal container, so a bubble-phase `document`
    *  listener (an outside-click helper) no longer sees these events; capture-phase handlers still run.
    *  Opt-in, off by default. */
   stopPointerPropagation?: boolean
   /** Extra attributes and handlers for the window root (`id`, `data-*`, `aria-describedby`, `onKeyDown`...).
    *  The package wins on `role`, `aria-modal`, `aria-label`, `tabIndex`, `ref`, `className`, and `style`.
    *  A colliding event handler runs first, then the package's own. */
   rootProps?: PopAWindowRootProps
   /** Close the window (close button / Escape). */
   onClose: () => void
   /** The window body. */
   children: ReactNode
}
