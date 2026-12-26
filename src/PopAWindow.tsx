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
import { useGeometryCommit } from './useGeometryCommit'

// -- Clamp Imports --
import { fitInitialGeometry } from './clamp'

// -- Root Prop Imports --
import { guardRootHandlers, mergeRefs } from './rootProps'

// -- Props Imports --
import type { PopAWindowProps, PopAWindowClassNames } from './PopAWindowProps'
export type { PopAWindowProps, PopAWindowClassNames }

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

// Joins the truthy class strings with a space.
function cx(...parts: Array<string | false | null | undefined>): string {
   return parts.filter(Boolean).join(' ')
}

// #############
// # COMPONENT #
// #############

function PopAWindowImpl({
   title, icon, initialPosition, position, size, onGeometryChange,
   initialSize = { width: 460, height: 540 },
   minSize = { width: 320, height: 240 },
   maxSize = { width: 920, height: 860 },
   margin = 12, resizable = true, keyboardResize = true,
   headerActions, bodyClassName = 'paw-window-body', classNames,
   focusOnOpen = true, escapeCloses = true,
   sheetFallback = true, sheetBreakpoint = 640,
   onGeometryCommit, closeIcon = DEFAULT_CLOSE_ICON,
   closeLabel = 'Close', resizeLabel = 'Resize',
   animateIn = true, dimmed = false,
   className, style, stopContextMenuPropagation = false, stopPointerPropagation = false,
   rootProps, onActivate, onDeactivate, active = false, onClose, children,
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

   // Fitted once, before the first paint, so the mount commit already reports the fitted geometry.
   const [initial] = useState(() => (size !== undefined || !resizable || isSheet)
      ? { position: initialPosition, size: initialSize }
      : fitInitialGeometry(initialPosition, initialSize, minSize, getBounds(), margin))

   const drag = useDraggableWindow({
      initialPosition: initial.position,
      initialSize: initial.size,
      position,
      size,
      onGeometryChange,
      minSize,
      maxSize,
      disabled: isSheet,
      margin,
      getBounds,
      boundsVersion,
      shrinkToBounds: resizable,
   })

   const windowRef = useRef<HTMLDivElement>(null)
   const mergedRef = useMemo(() => mergeRefs(windowRef, forwardedRef), [forwardedRef])

   // Registered before the focus effect so the focus-on-open counts as an activation; without it, opening
   // activates inside the hook.
   useWindowRegistration(windowRef, { escapeCloses, onClose, onActivate, onDeactivate, focusOnOpen })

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

   // Persist geometry once on mount and when a move / resize gesture ends somewhere new.
   useGeometryCommit(
      { top: drag.position.top, left: drag.position.left, width: drag.size.width, height: drag.size.height },
      drag.isInteracting,
      onGeometryCommit,
   )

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
         className={cx(
            'paw-window',
            isSheet && 'paw-window-sheet',
            !animateIn && 'paw-window-no-anim',
            dimmed && 'paw-window-dimmed',
            active && 'paw-window-active',
            className,
         )}
         style={windowStyle}
         {...guardRootHandlers(rootProps, { stopContextMenuPropagation, stopPointerPropagation })}
      >
         {/* Title bar = the drag handle (inert in sheet mode). */}
         <div className={cx('paw-window-titlebar', classNames?.titleBar)} {...(isSheet ? {} : drag.titleBarProps)}>
            {icon && <span className={cx('paw-window-icon', classNames?.icon)}>{icon}</span>}
            <span className={cx('paw-window-title', classNames?.title)}>{title}</span>
            {headerActions}
            <button
               type="button"
               className={cx('paw-window-close', classNames?.closeButton)}
               aria-label={closeLabel}
               title={closeLabel}
               onClick={onClose}
            >
               {closeIcon}
            </button>
         </div>

         {/* Body: the consumer's content; scrolls or not per bodyClassName. */}
         <div className={cx(bodyClassName, classNames?.body)}>
            {children}
         </div>

         {/* Bottom-right resize grip (hidden in sheet mode and when not resizable). */}
         {!isSheet && resizable && (
            <div
               className={cx('paw-window-resize', classNames?.resizeGrip)}
               role="separator"
               aria-label={resizeLabel}
               {...drag.resizeHandleProps}
               {...(keyboardResize && {
                  tabIndex: 0,
                  'aria-valuenow': drag.size.width,
                  'aria-valuemin': minSize.width,
                  'aria-valuemax': maxSize.width,
                  'aria-valuetext': `${drag.size.width} x ${drag.size.height}`,
                  ...drag.resizeKeyProps,
               })}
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
