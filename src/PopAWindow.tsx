/*
 * The floating-window shell: a portaled, non-modal, draggable + resizable window with a drag title bar
 * (icon + title + optional actions + close) and a bottom-right resize grip, built on the
 * `useDraggableWindow` engine. Non-modal by design - no backdrop, no outside-click close. The consumer
 * supplies the body and the behavior flags; the surrounding layer supplies the bounds and portal target.
 */

// -- React Imports --
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react'
import type React from 'react'
import type { ForwardedRef, ReactNode } from 'react'
import { createPortal } from 'react-dom'

// -- Hook Imports --
import { useDraggableWindow } from './useDraggableWindow'
import { usePopAWindowLayer } from './PopAWindowLayer'
import { useWindowRegistration } from './useWindowRegistration'

// -- Corner Imports --
import { cornersOf } from './corners'

// -- Root Prop Imports --
import { composeHandlers, mergeRefs } from './rootProps'
import type { PopAWindowRootProps } from './rootProps'

// -- Type Imports --
import type { WindowPosition, WindowSize, WindowGeometry, WindowCorners } from './types'

// #########
// # TYPES #
// #########

export interface PopAWindowProps {
   /** Title-bar label + the accessible name of the window. */
   title: string
   /** Optional leading icon in the title bar. */
   icon?: ReactNode
   /** Initial top/left, already clamped by the caller (it owns anchor / stored-placement logic). */
   initialPosition: WindowPosition
   /** Initial width/height. */
   initialSize?: WindowSize
   /** Controlled top/left, mirroring `initialPosition`. When set, the prop drives placement (e.g. maximize). */
   position?: WindowPosition
   /** Controlled width/height, mirroring `initialSize`. When set, the prop drives sizing (e.g. maximize). */
   size?: WindowSize
   /** Fires live during a move / resize gesture (and on each re-clamp), with the current geometry + corners. */
   onGeometryChange?: (geometry: WindowGeometry, corners: WindowCorners) => void
   /** Resize floor / ceiling. */
   minSize?: WindowSize
   maxSize?: WindowSize
   /** Edge margin the window is kept inside of. */
   margin?: number
   /** Whether the window can be resized. When false the grip is not rendered and the size stays at
    *  `initialSize` (or the controlled `size`), unclamped. */
   resizable?: boolean
   /** Extra title-bar controls, rendered between the title and the close button. An action element owns
    *  its own pointer handlers (a non-interactive drag handle should stopPropagation so it never starts a
    *  title-bar drag; a button already bails out of the drag on its own). */
   headerActions?: ReactNode
   /** Class for the body wrapper. Defaults to the padded / scrolling body; content that owns its own
    *  scroll passes a bare variant. */
   bodyClassName?: string
   /** Move focus into the window on open, restoring the previously-focused element on close. Off for a
    *  window that must leave an underlying field focused. */
   focusOnOpen?: boolean
   /** Whether the Escape key closes the window. `true` closes it when the key lands inside it, or when it
    *  is the last-activated window and the key lands outside every window. `'always'` closes it on any
    *  Escape. An Escape whose default is already prevented closes nothing. */
   escapeCloses?: boolean | 'always'
   /** Fires on every pointerdown or focus inside the window (not inside a child window). */
   onActivate?: () => void
   /** Adds the `paw-window-active` class to the root. */
   active?: boolean
   /** Whether to degrade to a near-full-screen sheet (drag / resize off) below `sheetBreakpoint`. */
   sheetFallback?: boolean
   /** Viewport width below which the sheet fallback kicks in. */
   sheetBreakpoint?: number
   /** Called when a move / resize gesture ends, with the committed geometry + corners, for callers that persist it. */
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
   /** Extra attributes and handlers for the window root (`id`, `data-*`, `aria-describedby`, `onKeyDown`...).
    *  The package wins on `role`, `aria-modal`, `aria-label`, `tabIndex`, `ref`, `className`, and `style`.
    *  A colliding event handler runs first, then the package's own. */
   rootProps?: PopAWindowRootProps
   /** Close the window (close button / Escape). */
   onClose: () => void
   /** The window body. */
   children: ReactNode
}

// #############
// # CONSTANTS #
// #############

// A plain X glyph, sized to match the close button.
const DEFAULT_CLOSE_ICON: ReactNode = (
   <svg
      width="15" height="15" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
   >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
   </svg>
)

// #############
// # COMPONENT #
// #############

function PopAWindowImpl({
   title, icon, initialPosition, position, size, onGeometryChange,
   initialSize = { width: 460, height: 540 },
   minSize = { width: 320, height: 240 },
   maxSize = { width: 920, height: 860 },
   margin = 12, resizable = true,
   headerActions, bodyClassName = 'paw-window-body',
   focusOnOpen = true, escapeCloses = true,
   sheetFallback = true, sheetBreakpoint = 640,
   onGeometryCommit, closeIcon = DEFAULT_CLOSE_ICON,
   closeLabel = 'Close', resizeLabel = 'Resize',
   animateIn = true, dimmed = false,
   className, style, stopContextMenuPropagation = false,
   rootProps, onActivate, active = false, onClose, children,
}: PopAWindowProps, forwardedRef: ForwardedRef<HTMLDivElement>) {
   const { getBounds, portalTarget, positionStrategy, boundsVersion } = usePopAWindowLayer()

   // Narrow-viewport sheet fallback, tracked live so a resize across the breakpoint re-renders.
   const [isNarrow, setIsNarrow] = useState(() => window.innerWidth < sheetBreakpoint)
   useEffect(() => {
      if (!sheetFallback) return
      function handleResize() { setIsNarrow(window.innerWidth < sheetBreakpoint) }
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
   }, [sheetFallback, sheetBreakpoint])
   // No sheet in container mode: the near-full-screen degrade only makes sense against the viewport.
   const isSheet = sheetFallback && isNarrow && positionStrategy === 'fixed'

   const drag = useDraggableWindow({
      initialPosition,
      initialSize,
      position,
      size,
      onGeometryChange,
      minSize,
      maxSize,
      disabled: isSheet,
      margin,
      getBounds,
      boundsVersion,
   })

   const windowRef = useRef<HTMLDivElement>(null)
   const mergedRef = useMemo(() => mergeRefs(windowRef, forwardedRef), [forwardedRef])

   // Registered before the focus effect so the focus-on-open counts as an activation.
   useWindowRegistration(windowRef, { escapeCloses, onClose, onActivate })

   // Focus moves into the window on open; the previously-focused element is restored on close.
   // Non-modal, so no focus trap. Skipped entirely when focusOnOpen is false.
   useEffect(() => {
      if (!focusOnOpen) return
      const previouslyFocused = document.activeElement as HTMLElement | null
      windowRef.current?.focus()
      return () => {
         if (previouslyFocused && previouslyFocused.isConnected) previouslyFocused.focus()
      }
   }, [focusOnOpen])

   // Persist geometry when a move / resize gesture ends (and once on mount). Depending only on
   // `isInteracting` keeps this to gesture-end transitions; the fresh position / size are read then.
   useEffect(() => {
      if (!onGeometryCommit || drag.isInteracting) return
      const geometry: WindowGeometry = { top: drag.position.top, left: drag.position.left, width: drag.size.width, height: drag.size.height }
      onGeometryCommit(geometry, cornersOf(geometry))
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [drag.isInteracting])

   const windowStyle: React.CSSProperties = isSheet
      ? { userSelect: drag.isInteracting ? 'none' : undefined, ...style }
      : {
         position:   positionStrategy,
         top:        drag.position.top,
         left:       drag.position.left,
         width:      drag.size.width,
         height:     drag.size.height,
         userSelect: drag.isInteracting ? 'none' : undefined,
         ...style,
      }

   return createPortal(
      <div
         {...rootProps}
         ref={mergedRef}
         tabIndex={-1}
         role="dialog"
         aria-modal="false"
         aria-label={title}
         className={[
            'paw-window',
            isSheet ? 'paw-window-sheet' : '',
            animateIn ? '' : 'paw-window-no-anim',
            dimmed ? 'paw-window-dimmed' : '',
            active ? 'paw-window-active' : '',
            className ?? '',
         ].filter(Boolean).join(' ')}
         style={windowStyle}
         onContextMenu={composeHandlers(
            rootProps?.onContextMenu,
            stopContextMenuPropagation ? (event: React.MouseEvent<HTMLDivElement>) => event.stopPropagation() : undefined,
         )}
      >
         {/* Title bar = the drag handle (inert in sheet mode). */}
         <div className="paw-window-titlebar" {...(isSheet ? {} : drag.titleBarProps)}>
            {icon && <span className="paw-window-icon">{icon}</span>}
            <span className="paw-window-title">{title}</span>
            {headerActions}
            <button
               type="button"
               className="paw-window-close"
               aria-label={closeLabel}
               title={closeLabel}
               onClick={onClose}
            >
               {closeIcon}
            </button>
         </div>

         {/* Body: the consumer's content; scrolls or not per bodyClassName. */}
         <div className={bodyClassName}>
            {children}
         </div>

         {/* Bottom-right resize grip (hidden in sheet mode and when not resizable). */}
         {!isSheet && resizable && (
            <div
               className="paw-window-resize"
               role="separator"
               aria-label={resizeLabel}
               {...drag.resizeHandleProps}
            />
         )}
      </div>,
      portalTarget,
   )
}

/**
 * The floating-window shell. Reads the surrounding layer for its bounds + portal target, drives the
 * drag / resize engine, and renders the title bar, body, and resize grip. Non-modal: no focus trap.
 * The ref reaches the window root element.
 */
export const PopAWindow = forwardRef<HTMLDivElement, PopAWindowProps>(PopAWindowImpl)
PopAWindow.displayName = 'PopAWindow'
