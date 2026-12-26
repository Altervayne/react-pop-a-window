// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow, PopAWindowProvider, usePopAWindow, usePopAWindowActivation } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 300, height: 200 }
const IDS = ['A', 'B', 'C'] as const

/** One coordinator-fed window: `active` and `onActivate` come from the hook, z-order from the open order. */
function ActivationWindow({ id, seed }: { id: string; seed: WindowPosition }) {
   const paw = usePopAWindow()
   const { active, onActivate } = usePopAWindowActivation(id)
   return (
      <PopAWindow
         title={`Window ${id}`}
         initialPosition={seed}
         initialSize={SIZE}
         active={active}
         onActivate={onActivate}
         onClose={() => paw.close(id)}
         style={{ zIndex: 9000 + paw.openIds.indexOf(id) }}
      >
         <p className="demo-pad">{active ? 'Front-most: the active ring is on.' : 'Behind: click or focus to bring it forward.'}</p>
      </PopAWindow>
   )
}

function ActivationWindows() {
   const paw = usePopAWindow()
   const [seeds, setSeeds] = useState<Record<string, WindowPosition>>({})

   return (
      <>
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
                     paw.open(id)
                  }}
               >
                  Open {id}
               </button>
            ))}
         </div>
         {paw.openIds.map(id => seeds[id] && <ActivationWindow key={id} id={id} seed={seeds[id]} />)}
      </>
   )
}

/** Three windows in multi mode; the front-most one carries `paw-window-active`, styled in demo.css. */
export function ActivationDemo() {
   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Active window</h2>
         <p className="demo-lead">Open two or three windows. Pointer-down or focus inside one fronts it, and usePopAWindowActivation turns the paw-window-active class on for the front-most.</p>
         <PopAWindowProvider mode="multi">
            <ActivationWindows />
         </PopAWindowProvider>
      </section>
   )
}
