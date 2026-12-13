// -- Framework Imports --
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

// -- Library Imports --
import {
   PopAWindow,
   PopAWindowLayer,
   PopAWindowProvider,
   usePopAWindow,
   usePopAWindowBounds,
   computeAnchoredPosition,
   cornersOf,
} from 'react-pop-a-window'
import 'react-pop-a-window/styles.css'

// -- Style Imports --
import './demo.css'

// -- Scenario Imports --
import { AdditionsDemo } from './Additions'

// -- Type Imports --
import type { Bounds, WindowCorners, WindowGeometry, WindowPosition, WindowSize } from 'react-pop-a-window'

// #############
// # CONSTANTS #
// #############

// Shared body size, reused as the anchor size so the initial clamp matches the real window.
const WINDOW_SIZE: WindowSize = { width: 380, height: 300 }
const CONTAINER_SIZE: WindowSize = { width: 300, height: 200 }

// Edge gap the windows are kept inside of; the maximize fill leaves the same gap on every side.
const MARGIN = 12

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

const MAXIMIZE_ICON: ReactNode = (
   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
   </svg>
)

const RESTORE_ICON: ReactNode = (
   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
   </svg>
)

// #########
// # TYPES #
// #########

// A committed rectangle tagged with the window it came from, for the readout.
type TaggedGeometry = WindowGeometry & { id: string }

// The four corners tagged with the window they belong to, for the live readout.
type TaggedCorners = WindowCorners & { id: string }

// The event sinks a demo section reports into: a short log, the last committed geometry, and the
// live corners of whichever window is front-most.
interface DemoSink {
   pushLog:     (entry: string) => void
   setGeometry: (geometry: TaggedGeometry) => void
   setCorners:  (corners: TaggedCorners | null) => void
}

// ###########
// # HELPERS #
// ###########

// The rectangle that fills the bounds, holding MARGIN off every edge.
function maximizedGeometry(bounds: Bounds, margin: number): WindowGeometry {
   return {
      top:    margin,
      left:   margin,
      width:  bounds.width - margin * 2,
      height: bounds.height - margin * 2,
   }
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

/**
 * The header Maximize control. Reads the live clamp box off the surrounding layer (viewport or stage,
 * whichever this window sits in), so one button fills either boundary. The parent owns the geometry;
 * this hands it the box and lets it save / restore.
 */
function MaximizeButton({ maximized, onToggle }: { maximized: boolean; onToggle: (bounds: Bounds) => void }) {
   const bounds = usePopAWindowBounds()
   const label = maximized ? 'Restore' : 'Maximize'
   return (
      // A <button> already bails the title-bar drag, so no stopPropagation here.
      <button type="button" className="demo-maximize" aria-label={label} title={label} onClick={() => onToggle(bounds)}>
         {maximized ? RESTORE_ICON : MAXIMIZE_ICON}
      </button>
   )
}

// ####################
// # COORDINATOR DEMO #
// ####################

/** Viewport windows driven by the coordinator: open A/B/C, stack them, raise on pointer-down. */
function CoordinatorDemo({ pushLog, setGeometry, setCorners }: DemoSink) {
   const paw = usePopAWindow()

   // Per-id seed placement, captured from the trigger button when the window opens.
   const [seeds, setSeeds] = useState<Record<string, WindowPosition>>({})
   // Controlled per-id geometry: a gesture feeds onGeometryChange back here, so the window tracks it.
   // Without this feedback a controlled window will not move - that is the point of the demonstration.
   const [geo, setGeo] = useState<Record<string, WindowGeometry>>({})
   // Per-id maximize flag, toggling the label and the click branch.
   const [maximized, setMaximized] = useState<Record<string, boolean>>({})
   // Pre-maximize geometry, saved before the fill so a second click restores it.
   const saved = useRef<Record<string, WindowGeometry>>({})
   // Live mirror of geo, read by the toggle without a stale closure.
   const geoRef = useRef(geo)
   geoRef.current = geo

   const openFrom = (id: string, event: ReactMouseEvent<HTMLButtonElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      const bounds = { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
      const position = computeAnchoredPosition(rect, WINDOW_SIZE, bounds)
      setSeeds(current => ({ ...current, [id]: position }))
      setGeo(current => ({ ...current, [id]: { ...position, ...WINDOW_SIZE } }))
      setMaximized(current => ({ ...current, [id]: false }))
      paw.open(id)
      pushLog(`open ${id}`)
   }

   const toggleMax = (id: string, bounds: Bounds) => {
      const willMax = !(maximized[id] ?? false)
      if (willMax) {
         saved.current[id] = geoRef.current[id]
         setGeo(current => ({ ...current, [id]: maximizedGeometry(bounds, MARGIN) }))
      } else {
         setGeo(current => ({ ...current, [id]: saved.current[id] ?? current[id] }))
      }
      setMaximized(current => ({ ...current, [id]: willMax }))
      pushLog(`${willMax ? 'maximize' : 'restore'} ${id}`)
   }

   // The front-most window feeds the live corners readout. Derive it from the controlled geometry, which
   // onGeometryChange keeps current through a gesture, so the panel tracks the drag frame by frame.
   useEffect(() => {
      const top = paw.openIds[paw.openIds.length - 1]
      const g = top ? geo[top] : undefined
      setCorners(g ? { id: top, ...cornersOf(g) } : null)
   }, [paw.openIds, geo, setCorners])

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
            const seed = seeds[id]
            const current = geo[id]
            if (!config || !seed || !current) return null
            return (
               // A portaled window bubbles synthetic events up the React tree, not the DOM tree, so this
               // wrapper catches a pointer-down inside the window and raises it to the front.
               <div key={id} className="demo-window-mount" onPointerDownCapture={() => paw.focus?.(id)}>
                  <PopAWindow
                     title={config.title}
                     icon={WINDOW_ICON}
                     initialPosition={seed}
                     initialSize={WINDOW_SIZE}
                     position={{ top: current.top, left: current.left }}
                     size={{ width: current.width, height: current.height }}
                     margin={MARGIN}
                     onGeometryChange={g => setGeo(prev => ({ ...prev, [id]: g }))}
                     onGeometryCommit={geometry => setGeometry({ id, ...geometry })}
                     onClose={() => { paw.close(id); pushLog(`close ${id}`) }}
                     // Stack front-to-back off the coordinator's open order.
                     style={{ zIndex: 9000 + paw.openIds.indexOf(id) }}
                     headerActions={<MaximizeButton maximized={maximized[id] ?? false} onToggle={bounds => toggleMax(id, bounds)} />}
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
function ContainerDemo({ pushLog, setGeometry, setCorners }: DemoSink) {
   const [open, setOpen] = useState(false)
   const [seed, setSeed] = useState<WindowPosition | null>(null)
   // Controlled geometry, fed back by onGeometryChange exactly as the viewport windows are.
   const [geo, setGeo] = useState<WindowGeometry | null>(null)
   const [maximized, setMaximized] = useState(false)
   const saved = useRef<WindowGeometry | null>(null)
   const geoRef = useRef(geo)
   geoRef.current = geo

   const openWindow = (event: ReactMouseEvent<HTMLButtonElement>) => {
      // The layer owns the clamp box; reach it through the button to measure the same node.
      const stage = event.currentTarget.closest('.demo-stage') as HTMLElement | null
      if (!stage) return
      const stageRect = stage.getBoundingClientRect()
      const button = event.currentTarget.getBoundingClientRect()
      // Translate the trigger into the stage's own zero-origin box before placing.
      const anchor = new DOMRect(button.left - stageRect.left, button.top - stageRect.top, button.width, button.height)
      const bounds = { top: 0, left: 0, width: stage.clientWidth, height: stage.clientHeight }
      const position = computeAnchoredPosition(anchor, CONTAINER_SIZE, bounds)
      setSeed(position)
      setGeo({ ...position, ...CONTAINER_SIZE })
      setMaximized(false)
      setOpen(true)
      pushLog('open stage')
   }

   const toggleMax = (bounds: Bounds) => {
      if (!geoRef.current) return
      if (!maximized) {
         saved.current = geoRef.current
         setGeo(maximizedGeometry(bounds, MARGIN))
      } else {
         setGeo(saved.current ?? geoRef.current)
      }
      setMaximized(v => !v)
      pushLog(`${maximized ? 'restore' : 'maximize'} stage`)
   }

   // Feed the live corners readout off the controlled geometry, so the panel tracks the gesture.
   useEffect(() => {
      setCorners(open && geo ? { id: 'stage', ...cornersOf(geo) } : null)
   }, [open, geo, setCorners])

   return (
      <PopAWindowLayer boundary="container" className="demo-stage">
         <div className="demo-stage-controls">
            <span className="demo-tag">EXPERIMENTAL</span>
            <button type="button" className="demo-open" onClick={openWindow}>Open in box</button>
         </div>
         {open && seed && geo && (
            <div className="demo-window-mount">
               <PopAWindow
                  title="Contained"
                  icon={WINDOW_ICON}
                  initialPosition={seed}
                  initialSize={CONTAINER_SIZE}
                  position={{ top: geo.top, left: geo.left }}
                  size={{ width: geo.width, height: geo.height }}
                  minSize={{ width: 200, height: 140 }}
                  margin={MARGIN}
                  // The near-full-screen degrade only makes sense against the viewport; off inside a box.
                  sheetFallback={false}
                  // Per-window token override: tint this one's accent to show restyling through the public tokens.
                  style={{ '--paw-accent': '#3b82f6' } as CSSProperties}
                  onGeometryChange={g => setGeo(g)}
                  onGeometryCommit={geometry => setGeometry({ id: 'stage', ...geometry })}
                  onClose={() => { setOpen(false); pushLog('close stage') }}
                  headerActions={<MaximizeButton maximized={maximized} onToggle={toggleMax} />}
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
   const [corners, setCorners] = useState<TaggedCorners | null>(null)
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
                        <p className="demo-lead">Coordinator windows, clamped to the viewport. Mode governs single vs stacked; a pointer-down raises a window. Maximize fills the viewport; drag to feed the controlled geometry back.</p>
                        <PopAWindowProvider mode={mode} resetKey={mode}>
                           <CoordinatorDemo pushLog={pushLog} setGeometry={setGeometry} setCorners={setCorners} />
                        </PopAWindowProvider>
                     </>
                  ) : (
                     <>
                        <p className="demo-lead">A window confined to a bordered stage, re-clamped when the box resizes. Maximize fills the stage, not the viewport.</p>
                        <ContainerDemo pushLog={pushLog} setGeometry={setGeometry} setCorners={setCorners} />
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
                     <h2>Live corners</h2>
                     <p className="demo-live-note">Front window, tracked through the whole drag / resize.</p>
                     {corners ? (
                        <dl className="demo-readout">
                           <dt>window</dt><dd>{corners.id}</dd>
                           <dt>top-left</dt><dd>{Math.round(corners.topLeft.x)}, {Math.round(corners.topLeft.y)}</dd>
                           <dt>top-right</dt><dd>{Math.round(corners.topRight.x)}, {Math.round(corners.topRight.y)}</dd>
                           <dt>bottom-left</dt><dd>{Math.round(corners.bottomLeft.x)}, {Math.round(corners.bottomLeft.y)}</dd>
                           <dt>bottom-right</dt><dd>{Math.round(corners.bottomRight.x)}, {Math.round(corners.bottomRight.y)}</dd>
                        </dl>
                     ) : (
                        <p className="demo-empty">Open a window.</p>
                     )}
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

            <AdditionsDemo />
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
