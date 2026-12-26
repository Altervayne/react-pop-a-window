// -- Framework Imports --
import { useState } from 'react'

// -- Library Imports --
import { PopAWindow } from 'react-pop-a-window'

// -- Local Imports --
import { anchoredFrom } from './anchor'

// -- Type Imports --
import type { WindowPosition, WindowSize } from 'react-pop-a-window'

const INITIAL: WindowSize = { width: 300, height: 190 }
const CONTROLLED: WindowSize = { width: 460, height: 300 }

/** A window whose size the page controls, then releases: it keeps the last controlled value. */
export function ReleaseControlDemo() {
   const [seed, setSeed] = useState<WindowPosition | null>(null)
   const [controlled, setControlled] = useState<WindowSize | undefined>(undefined)
   const [commits, setCommits] = useState(0)

   return (
      <section className="demo-card">
         <h2 className="demo-card-title">Release control</h2>
         <p className="demo-lead">Open the window, press Control size, then Release: the window stays at 460 x 300 instead of jumping back. Click the title bar or drag it: the counter rises only when a gesture ends at a different geometry. It starts at 1 from the mount.</p>
         <div className="demo-controls">
            <button
               type="button"
               className="demo-open"
               onClick={event => {
                  setCommits(0)
                  setSeed(anchoredFrom(event, INITIAL))
               }}
            >
               Open window
            </button>
            <button type="button" className="demo-toggle" disabled={!seed} onClick={() => setControlled(CONTROLLED)}>Control size</button>
            <button type="button" className="demo-toggle" disabled={!seed} onClick={() => setControlled(undefined)}>Release</button>
         </div>
         <p className="demo-readout-line">size: {controlled ? 'controlled 460 x 300' : 'released'} | commits: {commits}</p>
         {seed && (
            <PopAWindow
               title="Controlled size"
               initialPosition={seed}
               initialSize={INITIAL}
               size={controlled}
               onGeometryCommit={() => setCommits(count => count + 1)}
               onClose={() => {
                  setSeed(null)
                  setControlled(undefined)
               }}
            >
               <p className="demo-pad">{controlled ? 'Controlled: the grip reports but does not change the size.' : 'Released: the grip resizes again.'}</p>
            </PopAWindow>
         )}
      </section>
   )
}
