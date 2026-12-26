/* eslint-disable react-hooks/refs -- the latest-callbacks ref is assigned during render (the sanctioned
   pattern) so the registry and the activation listeners read current props without re-registering. */

/*
 * Binds a window root to the shared Escape registry and reports activation. Registration happens once per
 * mount, so a fresh inline `onClose` never reorders the registry. Activation uses native listeners on the
 * root: they follow the DOM tree, so a click in a portaled child window does not activate its React parent.
 */

// -- React Imports --
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

// -- Registry Imports --
import { markActive, registerWindow } from './windowRegistry'
import type { EscapeMode } from './windowRegistry'

interface WindowRegistrationOptions {
   escapeCloses: EscapeMode
   onClose: () => void
   onActivate?: () => void
   onDeactivate?: () => void
   /** Read live. A window that does not take focus on open still counts as activated by opening. */
   focusOnOpen: boolean
}

/**
 * Registers the window whose root `rootRef` holds, fires `onActivate` on every pointerdown or focusin inside
 * it, and `onDeactivate` when the registry sees the user leave it.
 */
export function useWindowRegistration(rootRef: RefObject<HTMLElement | null>, options: WindowRegistrationOptions): void {
   const latest = useRef(options)
   latest.current = options
   // Survives the StrictMode mount, cleanup, mount, so the open activation reports onActivate once.
   const reportedOpen = useRef(false)

   useEffect(() => {
      const root = rootRef.current
      if (!root) return
      const { unregister } = registerWindow({
         root,
         getMode: () => latest.current.escapeCloses,
         close: () => latest.current.onClose(),
         deactivate: () => latest.current.onDeactivate?.(),
      })

      const activate = (event: Event) => {
         // An event from a window nested in this root's container layer belongs to that window.
         if (event.target instanceof Element && event.target.closest('.paw-window') !== root) return
         markActive(root)
         latest.current.onActivate?.()
      }
      // Capture, so a child that stops pointerdown propagation still activates the window.
      root.addEventListener('pointerdown', activate, true)
      root.addEventListener('focusin', activate)

      // With focusOnOpen the opening focus runs `activate` itself; otherwise opening activates here.
      if (!latest.current.focusOnOpen) {
         markActive(root)
         if (!reportedOpen.current) {
            reportedOpen.current = true
            latest.current.onActivate?.()
         }
      }
      return () => {
         root.removeEventListener('pointerdown', activate, true)
         root.removeEventListener('focusin', activate)
         unregister()
      }
   }, [rootRef])
}
