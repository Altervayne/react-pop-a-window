// -- Framework Imports --
import { useRef, useState } from 'react'

// -- Library Imports --
import { PopAWindow, PopAWindowProvider, createPopAWindowStore, usePopAWindow } from 'react-pop-a-window'

// -- Type Imports --
import type { PopAWindowStore, WindowPosition, WindowSize } from 'react-pop-a-window'

const SIZE: WindowSize = { width: 240, height: 130 }
const CAP = 3

interface Payload {
   label: string
   position: WindowPosition
}

function StoreWindows({ store }: { store: PopAWindowStore<Payload> }) {
   const paw = usePopAWindow()
   return (
      <>
         <p className="demo-readout-line">Open, back to front: {paw.openIds.length === 0 ? '-' : paw.openIds.join(', ')}</p>
         {paw.openIds.map(id => {
            const payload = store.getPayload(id)
            if (!payload) return null
            return (
               <PopAWindow
                  key={id}
                  title={payload.label}
                  initialPosition={payload.position}
                  initialSize={SIZE}
                  style={{ zIndex: 9000 + paw.openIds.indexOf(id) }}
                  onClose={() => store.close(id)}
               >
                  <p className="demo-pad">Opened from a plain button.</p>
               </PopAWindow>
            )
         })}
      </>
   )
}

/** The store driven from buttons outside the provider; a cap of 3 evicts the oldest window and logs it. */
export function StoreDemo() {
   const [log, setLog] = useState<string[]>([])
   const [store] = useState(() => createPopAWindowStore<Payload>({
      mode: 'multi',
      cap: CAP,
      onEvict: (id, payload) => setLog(current => [`evicted ${id} (${payload?.label ?? 'no payload'})`, ...current].slice(0, 5)),
   }))
   const count = useRef(0)

   const openNext = () => {
      count.current += 1
      const n = count.current
      const offset = (n % 6) * 30
      store.open(`S${n}`, { label: `Store window ${n}`, position: { top: 140 + offset, left: 120 + offset } })
   }

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Store</h2>
         <p className="demo-lead">These buttons call the store directly, outside the provider. The cap is {CAP}: opening a fourth window evicts the least recently fronted one and onEvict logs it.</p>
         <div className="demo-controls">
            <button type="button" className="demo-open" onClick={openNext}>Open next</button>
            <button type="button" className="demo-toggle" onClick={() => store.focus(store.getState().openIds[0] ?? '')}>Front the oldest</button>
            <button type="button" className="demo-toggle" onClick={() => store.close()}>Close the front one</button>
            <button type="button" className="demo-toggle" onClick={() => store.reset()}>Reset</button>
         </div>
         <PopAWindowProvider store={store}>
            <StoreWindows store={store} />
         </PopAWindowProvider>
         <ul className="demo-log">
            {log.length === 0 ? <li className="demo-log-empty">No evictions yet.</li> : log.map((entry, i) => <li key={i}>{entry}</li>)}
         </ul>
      </section>
   )
}
