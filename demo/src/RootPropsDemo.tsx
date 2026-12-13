// -- Framework Imports --
import { useRef, useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 320, height: 190 }

/** A window with rootProps (id, a data attribute, a colliding aria-label) and a forwarded ref read back on demand. */
export function RootPropsDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)
   const [readout, setReadout] = useState('No window open.')
   const rootRef = useRef<HTMLDivElement>(null)

   const readRoot = () => {
      const root = rootRef.current
      setReadout(root
         ? `${root.tagName.toLowerCase()}#${root.id}, data-demo=${root.dataset.demo}, aria-label=${root.getAttribute('aria-label')}`
         : 'The ref is empty: no window is open.')
   }

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Root props and ref</h2>
         <p className="demo-lead">The window gets an id and a data attribute through rootProps, and tries to set aria-label there. The package keeps aria-label from the title. The forwarded ref reaches the root element.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={event => setSeed(anchoredFrom(event, SIZE))}>Open window</button>
            <button type="button" className="demo-toggle" onClick={readRoot}>Read the ref</button>
         </div>
         <p className="demo-readout-line">{readout}</p>
         {seed && (
            <PopAWindow
               ref={rootRef}
               title="Root props"
               initialPosition={seed}
               initialSize={SIZE}
               rootProps={{ id: 'demo-root', 'data-demo': 'root-props', 'aria-label': 'ignored' }}
               onClose={() => { setSeed(null); setReadout('No window open.') }}
            >
               <p className="demo-pad">Inspect the root element: id, data-demo, role, aria-label.</p>
            </PopAWindow>
         )}
      </section>
   )
}
