// -- Framework Imports --
import { StrictMode, useCallback, useEffect, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

// -- Library Imports --
import {
   PopAWindow,
   PopAWindowLayer,
   PopAWindowProvider,
   usePopAWindow,
   computeAnchoredPosition,
} from 'react-pop-a-window'
import 'react-pop-a-window/styles.css'

// -- Style Imports --
import './demo.css'

// -- Type Imports --
import type { WindowGeometry, WindowPosition, WindowSize } from 'react-pop-a-window'

// #############
// # CONSTANTS #
// #############

// Shared body size, reused as the anchor size so the initial clamp matches the real window.
const WINDOW_SIZE: WindowSize = { width: 380, height: 300 }
const CONTAINER_SIZE: WindowSize = { width: 300, height: 200 }

const COORDINATOR_WINDOWS = [
   { id: 'A', title: 'Window A' },
   { id: 'B', title: 'Window B' },
   { id: 'C', title: 'Window C' },
] as const

const WINDOW_ICON: ReactNode = (
   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
   </svg>
)

const PIN_ICON: ReactNode = (
   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5" />
      <path d="M5 12h14l-1.5-4.5V4h1a1 1 0 0 0 0-2H5.5a1 1 0 0 0 0 2h1v3.5z" />
   </svg>
)

// #########
// # TYPES #
// #########

// A committed rectangle tagged with the window it came from, for the readout.
type TaggedGeometry = WindowGeometry & { id: string }

// The event sinks a demo section reports into: a short log and the last committed geometry.
interface DemoSink {
   pushLog: (entry: string) => void
   setGeometry: (geometry: TaggedGeometry) => void
}

// #############
// # FRAGMENTS #
// #############

/** Filler body: a focusable field plus enough copy to force the scroll. */
function WindowBody() {
   return (
      <div className="demo-window-body">
         <label className="demo-field">
            <span>Scratch field</span>
            <textarea className="demo-textarea" rows={3} defaultValue="Focus lands here on open, then restores on close." />
         </label>
         {Array.from({ length: 8 }, (_, i) => (
            <p key={i}>
               Paragraph {i + 1}. Drag the title bar to move, pull the corner grip to resize.
               The surface behind stays live - this window is non-modal.
            </p>
         ))}
      </div>
   )
}

/** The header Pin control: a fake "in transit" toggle that dims the window while held. */
function PinButton({ onPress, onRelease }: { onPress: (event: ReactPointerEvent<HTMLButtonElement>) => void; onRelease: () => void }) {
   return (
      <button
         type="button"
         className="demo-pin"
         aria-label="Pin"
         title="Pin"
         // Keep the press off the title bar so it never starts a drag.
         onPointerDown={onPress}
         onPointerUp={onRelease}
         onClick={onRelease}
      >
         {PIN_ICON}
      </button>
   )
}

// ####################
// # COORDINATOR DEMO #
// ####################

/** Viewport windows driven by the coordinator: open A/B/C, stack them, raise on pointer-down. */
function CoordinatorDemo({ pushLog, setGeometry }: DemoSink) {
   const paw = usePopAWindow()

   // Per-id initial placement, captured from the trigger button when the window opens.
   const [positions, setPositions] = useState<Record<string, WindowPosition>>({})
   // Per-id "in transit" dim, driven by the Pin control.
   const [dimmed, setDimmed] = useState<Record<string, boolean>>({})

   const openFrom = (id: string, event: ReactMouseEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      const bounds = { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
      setPositions(current => ({ ...current, [id]: computeAnchoredPosition(rect, WINDOW_SIZE, bounds) }))
      paw.open(id)
      pushLog(`open ${id}`)
   }

   const pressPin = (id: string, event: ReactPointerEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      setDimmed(current => ({ ...current, [id]: true }))
      pushLog(`pin ${id}`)
   }
   const releasePin = (id: string) => setDimmed(current => ({ ...current, [id]: false }))

   return (
      <>
         <div className="demo-controls">
            {COORDINATOR_WINDOWS.map(w => (
               <button key={w.id} type="button" className="demo-open" onClick={event => openFrom(w.id, event)}>
                  Open {w.id}
               </button>
            ))}
         </div>

         {paw.openIds.map(id => {
            const config = COORDINATOR_WINDOWS.find(w => w.id === id)
            const position = positions[id]
            if (!config || !position) return null
            const isDimmed = dimmed[id] ?? false
            return (
               // A portaled window bubbles synthetic events up the React tree, not the DOM tree, so this
               // wrapper catches a pointer-down inside the window and raises it to the front.
               <div key={id} className="demo-window-mount" onPointerDownCapture={() => paw.focus?.(id)}>
                  <PopAWindow
                     title={config.title}
                     icon={WINDOW_ICON}
                     initialPosition={position}
                     initialSize={WINDOW_SIZE}
                     dimmed={isDimmed}
                     // A finished pop-in forwards-fills opacity:1 and would outrank the dim; drop it while dimmed.
                     animateIn={!isDimmed}
                     onGeometryCommit={geometry => setGeometry({ id, ...geometry })}
                     onClose={() => { paw.close(id); pushLog(`close ${id}`) }}
                     // Stack front-to-back off the coordinator's open order.
                     style={{ zIndex: 9000 + paw.openIds.indexOf(id) }}
                     headerActions={<PinButton onPress={event => pressPin(id, event)} onRelease={() => releasePin(id)} />}
                  >
                     <WindowBody />
                  </PopAWindow>
               </div>
            )
         })}
      </>
   )
}

// ##################
// # CONTAINER DEMO #
// ##################

/** A single window confined to a bordered stage via the container-boundary layer. */
function ContainerDemo({ pushLog, setGeometry }: DemoSink) {
   const [open, setOpen] = useState(false)
   const [position, setPosition] = useState<WindowPosition | null>(null)
   const [dimmed, setDimmed] = useState(false)

   const openWindow = (event: ReactMouseEvent<HTMLButtonElement>) => {
      // The layer owns the clamp box; reach it through the button to measure the same node.
      const stage = event.currentTarget.closest('.demo-stage') as HTMLElement | null
      if (!stage) return
      const stageRect = stage.getBoundingClientRect()
      const button = event.currentTarget.getBoundingClientRect()
      // Translate the trigger into the stage's own zero-origin box before placing.
      const anchor = new DOMRect(button.left - stageRect.left, button.top - stageRect.top, button.width, button.height)
      const bounds = { top: 0, left: 0, width: stage.clientWidth, height: stage.clientHeight }
      setPosition(computeAnchoredPosition(anchor, CONTAINER_SIZE, bounds))
      setOpen(true)
      pushLog('open stage')
   }

   return (
      <PopAWindowLayer boundary="container" className="demo-stage">
         <div className="demo-stage-controls">
            <span className="demo-tag">EXPERIMENTAL</span>
            <button type="button" className="demo-open" onClick={openWindow}>Open in box</button>
         </div>
         {open && position && (
            <div className="demo-window-mount">
               <PopAWindow
                  title="Contained"
                  icon={WINDOW_ICON}
                  initialPosition={position}
                  initialSize={CONTAINER_SIZE}
                  minSize={{ width: 200, height: 140 }}
                  // The near-full-screen degrade only makes sense against the viewport; off inside a box.
                  sheetFallback={false}
                  dimmed={dimmed}
                  animateIn={!dimmed}
                  // Per-window token override: tint this one's accent to show restyling through the public tokens.
                  style={{ '--paw-accent': '#3b82f6' } as CSSProperties}
                  onGeometryCommit={geometry => setGeometry({ id: 'stage', ...geometry })}
                  onClose={() => { setOpen(false); pushLog('close stage') }}
                  headerActions={
                     <PinButton
                        onPress={event => { event.stopPropagation(); setDimmed(true); pushLog('pin stage') }}
                        onRelease={() => setDimmed(false)}
                     />
                  }
               >
                  <WindowBody />
               </PopAWindow>
            </div>
         )}
      </PopAWindowLayer>
   )
}

// #######
// # APP #
// #######

function App() {
   const [dark, setDark] = useState(false)
   const [mode, setMode] = useState<'single' | 'multi'>('multi')
   const [boundary, setBoundary] = useState<'viewport' | 'container'>('viewport')
   const [geometry, setGeometry] = useState<TaggedGeometry | null>(null)
   const [log, setLog] = useState<string[]>([])

   const pushLog = useCallback((entry: string) => {
      setLog(current => [entry, ...current].slice(0, 8))
   }, [])

   // The windows portal to <body>, so the dark preset rides on the document root, not this page wrapper.
   useEffect(() => {
      const root = document.documentElement
      if (dark) root.classList.add('paw-dark')
      else root.classList.remove('paw-dark')
      return () => root.classList.remove('paw-dark')
   }, [dark])

   return (
      <div className={`demo${dark ? ' demo--dark' : ''}`}>
         <div className="demo-inner">
            <header className="demo-head">
               <h1>react-pop-a-window</h1>
               <div className="demo-actions">
                  <button type="button" className="demo-toggle" onClick={() => setBoundary(v => (v === 'viewport' ? 'container' : 'viewport'))}>
                     Boundary: {boundary}
                  </button>
                  <button type="button" className="demo-toggle" onClick={() => setMode(v => (v === 'single' ? 'multi' : 'single'))}>
                     Mode: {mode}
                  </button>
                  <button type="button" className="demo-toggle" onClick={() => setDark(v => !v)}>
                     {dark ? 'Light' : 'Dark'}
                  </button>
               </div>
            </header>

            <div className="demo-grid">
               <section className="demo-card">
                  {boundary === 'viewport' ? (
                     <>
                        <p className="demo-lead">Coordinator windows, clamped to the viewport. Mode governs single vs stacked; a pointer-down raises a window.</p>
                        <PopAWindowProvider mode={mode} resetKey={mode}>
                           <CoordinatorDemo pushLog={pushLog} setGeometry={setGeometry} />
                        </PopAWindowProvider>
                     </>
                  ) : (
                     <>
                        <p className="demo-lead">A window confined to a bordered stage, re-clamped when the box resizes.</p>
                        <ContainerDemo pushLog={pushLog} setGeometry={setGeometry} />
                     </>
                  )}
               </section>

               <aside className="demo-side">
                  <div className="demo-panel">
                     <h2>Last committed</h2>
                     <dl className="demo-readout">
                        <dt>window</dt><dd>{geometry?.id ?? '-'}</dd>
                        <dt>top</dt><dd>{geometry ? Math.round(geometry.top) : '-'}</dd>
                        <dt>left</dt><dd>{geometry ? Math.round(geometry.left) : '-'}</dd>
                        <dt>width</dt><dd>{geometry ? Math.round(geometry.width) : '-'}</dd>
                        <dt>height</dt><dd>{geometry ? Math.round(geometry.height) : '-'}</dd>
                     </dl>
                  </div>
                  <div className="demo-panel">
                     <h2>Log</h2>
                     <ul className="demo-log">
                        {log.length === 0
                           ? <li className="demo-log-empty">No events yet.</li>
                           : log.map((entry, i) => <li key={i}>{entry}</li>)}
                     </ul>
                  </div>
               </aside>
            </div>
         </div>
      </div>
   )
}

// Reuse the root across HMR re-executions of this entry, so editing the demo
// doesn't warn about calling createRoot() twice on the same container.
const container = document.getElementById('root')! as HTMLElement & { _root?: ReturnType<typeof createRoot> }
container._root ??= createRoot(container)
container._root.render(
   <StrictMode>
      <App />
   </StrictMode>,
)
