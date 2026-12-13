// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

// Smaller than the default minSize on purpose: a locked window keeps its exact size, unclamped.
const FIXED_SIZE: WindowSize = { width: 260, height: 160 }

/** A window with `resizable={false}`: no grip, and the size stays at `initialSize`. */
export function FixedWindowDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Non-resizable window</h2>
         <p className="demo-lead">With resizable=false the grip is gone and the size stays at initialSize (260 x 160, below the default minimum). The title bar still drags.</p>
         <button type="button" className="demo-open" onClick={event => setSeed(anchoredFrom(event, FIXED_SIZE))}>
            Open fixed window
         </button>
         {seed && (
            <PopAWindow
               title="Fixed size"
               initialPosition={seed}
               initialSize={FIXED_SIZE}
               resizable={false}
               onClose={() => setSeed(null)}
            >
               <p className="demo-pad">No resize grip here.</p>
            </PopAWindow>
         )}
      </section>
   )
}
