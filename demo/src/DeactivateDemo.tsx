// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 280, height: 180 }
const IDS = ['A', 'B'] as const
const LOG_LIMIT = 14

type Id = (typeof IDS)[number]

/** Two windows that log onActivate ("A+") and onDeactivate ("A-"), newest last. */
export function DeactivateDemo() {
   const [seeds, setSeeds] = useState<Partial<Record<Id, WindowPosition>>>({})
   const [log, setLog] = useState<string[]>([])

   const record = (entry: string) => setLog(current => [...current, entry].slice(-LOG_LIMIT))
   const close = (id: Id) => setSeeds(current => ({ ...current, [id]: undefined }))

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Deactivate</h2>
         <p className="demo-lead">Open both, then click between them and the page. Moving from A to B logs A- before B+. onActivate repeats on every press inside a window; onDeactivate fires once per departure.</p>
         <div className="demo-controls">
            {IDS.map(id => (
               <button
                  key={id}
                  type="button"
                  className="demo-open"
                  onClick={event => {
                     // Read the button's rect now: the updater runs later, when currentTarget is already cleared.
                     const seed = anchoredFrom(event, SIZE)
                     setSeeds(current => ({ ...current, [id]: seed }))
                  }}
               >
                  Open {id}
               </button>
            ))}
            <button type="button" className="demo-toggle" onClick={() => setLog([])}>Clear log</button>
         </div>
         <p className="demo-readout-line">{log.length > 0 ? log.join(' ') : 'No events yet.'}</p>
         {IDS.map(id => {
            const seed = seeds[id]
            return (
               seed && (
                  <PopAWindow
                     key={id}
                     title={`Window ${id}`}
                     initialPosition={seed}
                     initialSize={SIZE}
                     onActivate={() => record(`${id}+`)}
                     onDeactivate={() => record(`${id}-`)}
                     onClose={() => close(id)}
                  >
                     <p className="demo-pad">Press here, then elsewhere. Closing a window logs nothing.</p>
                  </PopAWindow>
               )
            )
         })}
      </section>
   )
}
