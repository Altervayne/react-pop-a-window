// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 280, height: 170 }

/** A card that owns a window through the React tree: a press in the window reaches the card unless stopped. */
export function PropagationDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)
   const [stop, setStop] = useState(false)
   const [hits, setHits] = useState(0)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Pointer propagation</h2>
         <p className="demo-lead">Press the dashed card, then the window, and watch the hit count. By default a press in the window also counts for the card. Turn stopPointerPropagation on and the window's presses stop counting.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={event => setSeed(anchoredFrom(event, SIZE))}>Open window</button>
            <button type="button" className="demo-toggle" onClick={() => setStop(v => !v)}>stopPointerPropagation={String(stop)}</button>
            <button type="button" className="demo-toggle" onClick={() => setHits(0)}>Reset</button>
         </div>
         <div className="demo-hit-card" onPointerDown={() => setHits(count => count + 1)}>
            Card presses: {hits}
            {seed && (
               <PopAWindow
                  title="Owned by the card"
                  initialPosition={seed}
                  initialSize={SIZE}
                  stopPointerPropagation={stop}
                  onClose={() => setSeed(null)}
               >
                  <p className="demo-pad">Press anywhere in this window.</p>
               </PopAWindow>
            )}
         </div>
      </section>
   )
}
