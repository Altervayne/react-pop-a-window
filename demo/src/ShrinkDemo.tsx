// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const WIDE: WindowSize = { width: 900, height: 220 }

type Which = 'shrinks' | 'fixed'

/** A 900px window that shrinks with the viewport, beside a 900px resizable={false} window that does not. */
export function ShrinkDemo() {
   const [seeds, setSeeds] = useState<Partial<Record<Which, WindowPosition>>>({})

   const open = (which: Which, event: ReactMouseEvent<HTMLElement>) => {
      // Read the button's rect now: the updater runs later, when currentTarget is already cleared.
      const seed = anchoredFrom(event, WIDE)
      setSeeds(current => ({ ...current, [which]: seed }))
   }
   const close = (which: Which) => setSeeds(current => ({ ...current, [which]: undefined }))

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Shrink to the viewport</h2>
         <p className="demo-lead">Open both, then narrow the browser below 900px. The first window shrinks with it, down to its minSize (320 wide), and does not grow back when you widen. The second keeps 900px and overflows.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={event => open('shrinks', event)}>Open shrinking</button>
            <button type="button" className="demo-open" onClick={event => open('fixed', event)}>Open fixed</button>
         </div>
         {seeds.shrinks && (
            <PopAWindow
               title="Shrinks (initialSize 900)"
               initialPosition={seeds.shrinks}
               initialSize={WIDE}
               sheetFallback={false}
               onClose={() => close('shrinks')}
            >
               <p className="demo-pad">sheetFallback is off, so narrowing the browser resizes this window instead of turning it into a sheet.</p>
            </PopAWindow>
         )}
         {seeds.fixed && (
            <PopAWindow
               title="Fixed (resizable false)"
               initialPosition={seeds.fixed}
               initialSize={WIDE}
               resizable={false}
               sheetFallback={false}
               onClose={() => close('fixed')}
            >
               <p className="demo-pad">resizable=false: this window keeps 900px whatever the viewport does.</p>
            </PopAWindow>
         )}
      </section>
   )
}
