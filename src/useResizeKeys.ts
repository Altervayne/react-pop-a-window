/* eslint-disable react-hooks/refs -- the latest-callback ref is assigned during render (the sanctioned
   pattern) so a keyup or blur reads the current resize function without a stale closure. */

/*
 * Keyboard handlers for the resize grip. A held arrow is one gesture: the first keydown raises the
 * interaction flag, auto-repeat keydowns only resize, and keyup or blur lowers it, so the geometry
 * commit fires once per hold.
 */

// -- React Imports --
import { useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, FocusEvent as ReactFocusEvent } from 'react'

// -- Local Imports --
import { resizeKeyDelta } from './resizeKeys'

export interface ResizeKeyProps {
   onKeyDown: (event: ReactKeyboardEvent) => void
   onKeyUp:   (event: ReactKeyboardEvent) => void
   onBlur:    (event: ReactFocusEvent) => void
}

/** Builds the key handlers. `resizeBy` applies a delta through the engine's shared resize path. */
export function useResizeKeys(
   resizeBy: (deltaWidth: number, deltaHeight: number) => void,
   disabled: boolean,
   setIsInteracting: (value: boolean) => void,
): ResizeKeyProps {
   const latest = useRef({ resizeBy, disabled })
   latest.current = { resizeBy, disabled }
   const holding = useRef(false)

   function end() {
      if (!holding.current) return
      holding.current = false
      setIsInteracting(false)
   }

   function onKeyDown(event: ReactKeyboardEvent) {
      if (event.target !== event.currentTarget || latest.current.disabled) return
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const delta = resizeKeyDelta(event.key, event.shiftKey)
      if (!delta) return
      event.preventDefault()
      event.stopPropagation()
      if (!holding.current) {
         holding.current = true
         setIsInteracting(true)
      }
      latest.current.resizeBy(delta.width, delta.height)
   }

   function onKeyUp(event: ReactKeyboardEvent) {
      if (event.target !== event.currentTarget) return
      if (resizeKeyDelta(event.key, false)) end()
   }

   function onBlur(event: ReactFocusEvent) {
      if (event.target !== event.currentTarget) return
      end()
   }

   return { onKeyDown, onKeyUp, onBlur }
}
