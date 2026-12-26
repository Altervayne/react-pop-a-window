// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 320, height: 220 }

/** A window whose resize grip takes the arrow keys, with a live size readout and the keyboardResize opt-out. */
export function KeyboardResizeDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)
   const [keyboard, setKeyboard] = useState(true)
   const [size, setSize] = useState<WindowSize>(SIZE)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Keyboard resize</h2>
         <p className="demo-lead">Tab to the corner grip, then use the arrow keys (10px a press) or Shift plus an arrow (50px). The top-left corner stays put. Turn keyboardResize off and the grip is a pointer-only handle.</p>
         <div className="demo-controls">
            <button
               type="button"
               className="demo-open"
               onClick={event => {
                  setSize(SIZE)
                  setSeed(anchoredFrom(event, SIZE))
               }}
            >
               Open window
            </button>
            <button type="button" className="demo-toggle" onClick={() => setKeyboard(v => !v)}>keyboardResize={String(keyboard)}</button>
         </div>
         <p className="demo-readout-line">size: {size.width} x {size.height}</p>
         {seed && (
            <PopAWindow
               title="Resize with the keys"
               initialPosition={seed}
               initialSize={SIZE}
               keyboardResize={keyboard}
               onGeometryChange={geometry => setSize({ width: geometry.width, height: geometry.height })}
               onClose={() => setSeed(null)}
            >
               <p className="demo-pad">Focus the grip in the bottom-right corner.</p>
            </PopAWindow>
         )}
      </section>
   )
}
