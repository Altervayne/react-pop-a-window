// -- Library Imports --
import { useDraggableWindow } from 'react-pop-a-window'

// -- Type Imports --
import type { Bounds } from 'react-pop-a-window'

// The clamp box does not start at 0,0 of the stage: its origin is 60 / 40. A module-level reader keeps
// the reference stable, as the engine requires.
const BOX: Bounds = { top: 40, left: 60, width: 360, height: 200 }
const getBox = (): Bounds => BOX
const MARGIN = 8
const CHIP = { width: 140, height: 70 }

/** A bare engine chip dragged inside a box whose top/left origin is nonzero: it stops at origin + margin. */
export function OriginClampDemo() {
   const drag = useDraggableWindow({
      initialPosition: { top: BOX.top + 60, left: BOX.left + 80 },
      initialSize: CHIP,
      minSize: CHIP,
      maxSize: CHIP,
      disabled: false,
      margin: MARGIN,
      getBounds: getBox,
   })

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Clamp with a bounds origin</h2>
         <p className="demo-lead">The dashed box starts at left 60, top 40 in the stage. Drag the chip against its edges: the clamp honors that origin, so the chip stops at {BOX.left + MARGIN}, {BOX.top + MARGIN} and not at {MARGIN}, {MARGIN}.</p>
         <div className="demo-origin-stage">
            <div className="demo-origin-box" style={{ top: BOX.top, left: BOX.left, width: BOX.width, height: BOX.height }} />
            <div className="demo-origin-chip" style={{ top: drag.position.top, left: drag.position.left, width: CHIP.width, height: CHIP.height }}>
               <div className="demo-origin-grab" {...drag.titleBarProps}>Drag me</div>
               <div className="demo-origin-pos">left {Math.round(drag.position.left)}, top {Math.round(drag.position.top)}</div>
            </div>
         </div>
      </section>
   )
}
