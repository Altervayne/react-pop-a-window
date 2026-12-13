// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 300, height: 190 }

type Which = 'one' | 'two'

/** Two windows: Escape closes the focused one. Window two can be switched to escapeCloses="always". */
export function EscapeDemo() {
   const [seeds, setSeeds] = useState<Partial<Record<Which, WindowPosition>>>({})
   const [twoAlways, setTwoAlways] = useState(false)
   const [text, setText] = useState('Escape clears me first.')

   const open = (which: Which, event: ReactMouseEvent<HTMLElement>) => {
      const seed = anchoredFrom(event, SIZE)
      setSeeds(current => ({ ...current, [which]: seed }))
   }
   const close = (which: Which) => setSeeds(current => ({ ...current, [which]: undefined }))

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Escape</h2>
         <p className="demo-lead">Open both, click into one, press Escape: only that window closes. Switch window two to always and any unhandled Escape closes it too. The field in window one handles Escape itself (it clears first), so that press closes nothing.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={event => open('one', event)}>Open one</button>
            <button type="button" className="demo-open" onClick={event => open('two', event)}>Open two</button>
            <button type="button" className="demo-toggle" onClick={() => setTwoAlways(v => !v)}>
               Window two: escapeCloses={twoAlways ? "'always'" : 'true'}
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
               </div>
            </PopAWindow>
         )}
         {seeds.two && (
            <PopAWindow
               title="Window two"
               initialPosition={seeds.two}
               initialSize={SIZE}
               escapeCloses={twoAlways ? 'always' : true}
               onClose={() => close('two')}
            >
               <p className="demo-pad">escapeCloses is {twoAlways ? "'always'" : 'true'}.</p>
            </PopAWindow>
         )}
      </section>
   )
}
