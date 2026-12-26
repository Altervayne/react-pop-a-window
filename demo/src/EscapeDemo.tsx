// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 300, height: 270 }

type Which = 'one' | 'two'

const TWO_MODES = [true, 'inside', 'always'] as const
type TwoMode = 0 | 1 | 2

/** Two windows: Escape closes the focused one. A button cycles window two through escapeCloses true, 'inside', and 'always'. */
export function EscapeDemo() {
   const [seeds, setSeeds] = useState<Partial<Record<Which, WindowPosition>>>({})
   const [twoMode, setTwoMode] = useState<TwoMode>(0)
   const [text, setText] = useState('Escape clears me first.')

   const open = (which: Which, event: ReactMouseEvent<HTMLElement>) => {
      const seed = anchoredFrom(event, SIZE)
      setSeeds(current => ({ ...current, [which]: seed }))
   }
   const close = (which: Which) => setSeeds(current => ({ ...current, [which]: undefined }))

   const twoCloses = TWO_MODES[twoMode]
   const label = typeof twoCloses === 'string' ? `'${twoCloses}'` : String(twoCloses)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Escape</h2>
         <p className="demo-lead">Open both, click into one, press Escape: only that window closes. Cycle window two: with 'inside' an Escape from outside never closes it, with 'always' any unhandled Escape does. The field in window one handles Escape itself (it clears first), so that press closes nothing.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={event => open('one', event)}>Open one</button>
            <button type="button" className="demo-open" onClick={event => open('two', event)}>Open two</button>
            <button type="button" className="demo-toggle" onClick={() => setTwoMode(v => ((v + 1) % TWO_MODES.length) as TwoMode)}>
               Window two: escapeCloses={label}
            </button>
         </div>
         {seeds.one && (
            <PopAWindow title="Window one" initialPosition={seeds.one} initialSize={SIZE} onClose={() => close('one')}>
               <div className="demo-pad">
                  <input
                     className="demo-input"
                     value={text}
                     onChange={event => setText(event.target.value)}
                     onKeyDown={event => {
                        if (event.key === 'Escape' && text !== '') {
                           setText('')
                           event.preventDefault()
                        }
                     }}
                  />
                  <label className="demo-caption">
                     Plain field for an IME check: compose text, then press Escape to cancel the composition. The window should stay open.
                     <input className="demo-input" defaultValue="" />
                  </label>
               </div>
            </PopAWindow>
         )}
         {seeds.two && (
            <PopAWindow
               title="Window two"
               initialPosition={seeds.two}
               initialSize={SIZE}
               escapeCloses={twoCloses}
               onClose={() => close('two')}
            >
               <p className="demo-pad">escapeCloses is {label}.</p>
            </PopAWindow>
         )}
      </section>
   )
}
