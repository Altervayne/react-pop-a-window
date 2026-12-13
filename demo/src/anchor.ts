// -- Library Imports --
import { computeAnchoredPosition } from 'react-pop-a-window'

// -- Type Imports --
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

/** Seed position for a viewport window opened from a button: beside the button, clamped to the viewport. */
export function anchoredFrom(event: ReactMouseEvent<HTMLElement>, size: WindowSize): WindowPosition {
   const rect = event.currentTarget.getBoundingClientRect()
   return computeAnchoredPosition(rect, size, { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight })
}
