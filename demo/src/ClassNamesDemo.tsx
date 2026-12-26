// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { PopAWindowClassNames, WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 320, height: 200 }

const SKIN: PopAWindowClassNames = {
   titleBar: 'demo-skin-bar',
   title: 'demo-skin-title',
   closeButton: 'demo-skin-close',
   resizeGrip: 'demo-skin-grip',
}

/** A window restyled through classNames: title bar, title, close button, and grip, styled in demo.css. */
export function ClassNamesDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">classNames</h2>
         <p className="demo-lead">Each part takes an extra class beside its paw-* class: a dark title bar, an accent close button, and a wider grip, with no override of the package selectors.</p>
         <button type="button" className="demo-open" onClick={event => setSeed(anchoredFrom(event, SIZE))}>
            Open styled window
         </button>
         {seed && (
            <PopAWindow title="Restyled" initialPosition={seed} initialSize={SIZE} classNames={SKIN} onClose={() => setSeed(null)}>
               <p className="demo-pad">Look at the title bar, the close button, and the corner grip.</p>
            </PopAWindow>
         )}
      </section>
   )
}
