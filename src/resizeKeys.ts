/*
 * Maps an arrow key on the resize grip to a size delta. Pure, so the step sizes and directions are
 * unit-tested without a DOM.
 */

// -- Local Imports --
import type { WindowSize } from './types'

const STEP = 10
const STEP_SHIFT = 50

/** The width/height change for an arrow key (Right and Down grow, Left and Up shrink), or null for any other key. */
export function resizeKeyDelta(key: string, shift: boolean): WindowSize | null {
   const step = shift ? STEP_SHIFT : STEP
   switch (key) {
      case 'ArrowRight': return { width:  step, height: 0 }
      case 'ArrowLeft':  return { width: -step, height: 0 }
      case 'ArrowDown':  return { width: 0, height:  step }
      case 'ArrowUp':    return { width: 0, height: -step }
      default:           return null
   }
}
