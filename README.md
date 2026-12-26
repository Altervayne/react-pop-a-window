# react-pop-a-window

**[▶ Try the live demo](https://altervayne.github.io/react-pop-a-window/)**

Non-modal, draggable, resizable floating windows for React. A window hosts a
tool's full UI - a graph editor, a symbol palette, a popped-out settings panel -
while the surface behind it stays live. There is no backdrop, no outside-click
close, and no focus trap: the page underneath keeps taking clicks, scrolls, and
keystrokes the whole time a window is open. That non-modality is the point of
the library, not a gap in it.

Styling is fully self-contained through a single stylesheet driven by CSS custom
properties, **no Tailwind, no CSS framework required**. Zero runtime
dependencies; React and react-dom are the only peers. Drop it into any React app.

## Features

- **Non-modal by design**: no backdrop, no outside-click or scroll close, no
  focus trap - the surface behind stays interactive
- Draggable title bar and a bottom-right resize grip, both via Pointer Events
  (pointer capture, not global listeners)
- A resize grip that also works from the keyboard: arrow keys, Shift for bigger
  steps
- Viewport-clamped placement that survives a window resize, and a window larger
  than its box shrinks to fit it
- Escape closes the focused window only (`escapeCloses` also has `'inside'` and
  `'always'`), and focus save/restore has a tool-window opt-out
  (`focusOnOpen={false}`)
- `resizable={false}` for a fixed-size window, `active` / `onActivate` /
  `onDeactivate` to follow the window the user is working in, and `rootProps`
  plus a forwarded ref for the root element
- `classNames` to add your own class to each part of the window
- Narrow-viewport sheet fallback: degrade to a near-full-screen sheet below a
  breakpoint
- A `headerActions` slot for custom title-bar controls (pin, maximize, a menu)
- Persisted geometry through an `onGeometryCommit` callback
- Optionally controlled position and size (per axis), with a live
  `onGeometryChange` readout of the current geometry and its four corners
- `dimmed` / `animateIn` controls for app-driven visual state
- An optional open-window coordinator (single or multi mode), backed by a
  framework-free store (`createPopAWindowStore`) that can cap open windows and
  be driven from outside React
- An optional container-boundary layer (experimental) that confines windows to
  an element instead of the viewport
- `--paw-*` custom-property theming with a ready-made dark preset
- Zero runtime dependencies, TypeScript types included

## Install

```bash
npm install react-pop-a-window
```

`react` and `react-dom` (>=18) are peer dependencies. Import the one stylesheet
once, anywhere in your app:

```ts
import 'react-pop-a-window/styles.css'
```

## Usage

A minimal standalone window. The consumer owns the open/close lifecycle; the
window is rendered only while open, and its initial position is derived from the
button that opened it with `computeAnchoredPosition`.

```tsx
import { useState } from 'react'
import { PopAWindow, computeAnchoredPosition } from 'react-pop-a-window'
import 'react-pop-a-window/styles.css'

const SIZE = { width: 460, height: 540 }

function Example() {
   const [open, setOpen] = useState(false)
   const [position, setPosition] = useState({ top: 0, left: 0 })

   function openWindow(event: React.MouseEvent<HTMLButtonElement>) {
      const rect = event.currentTarget.getBoundingClientRect()
      const viewport = { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
      setPosition(computeAnchoredPosition(rect, SIZE, viewport))
      setOpen(true)
   }

   return (
      <>
         <button type="button" onClick={openWindow}>Open window</button>

         {open && (
            <PopAWindow
               title="Settings"
               initialPosition={position}
               initialSize={SIZE}
               onClose={() => setOpen(false)}
            >
               <p>Anything can live in here. The page behind stays live.</p>
            </PopAWindow>
         )}
      </>
   )
}
```

## The layered API

The package is five pieces, each usable without the one above it.

```
PopAWindowProvider + usePopAWindow   (optional coordinator)   <- who is open
  PopAWindowLayer                    (optional boundary)      <- where windows live / clamp
    PopAWindow                       (the shell)              <- title bar / close / resize / sheet / focus
      useDraggableWindow             (the engine)             <- the drag / resize / clamp physics
  computeAnchoredPosition            (optional helper)        <- anchor-rect placement
```

- **`PopAWindow`** (the shell) and **`useDraggableWindow`** (the engine) work
  standalone. The shell owns the chrome; the engine owns the physics. You need
  nothing else to render a window.
- **`computeAnchoredPosition`** is a pure placement helper - use it, or supply
  your own position.
- **`PopAWindowProvider` / `usePopAWindow`** coordinate which window(s) are open.
  Optional; the shell never imports the coordinator. **`createPopAWindowStore`**
  is the framework-free store behind it, usable on its own.
- **`PopAWindowLayer`** scopes windows to a container instead of the viewport.
  Optional and experimental; absent it, windows clamp to the viewport.

## `PopAWindow` props

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | `string` | yes | - | Title-bar label and the window's accessible name. |
| `onClose` | `() => void` | yes | - | Called by the close button and Escape. You decide what closing means. |
| `children` | `ReactNode` | yes | - | The window body. |
| `initialPosition` | `WindowPosition` | yes | - | Initial top/left, already clamped by the caller. |
| `initialSize` | `WindowSize` | no | `{ width: 460, height: 540 }` | Initial size. A window larger than its viewport or container shrinks to fit on open and whenever that box changes, down to `minSize`, and does not grow back (see "Fitting the window to its box"). |
| `position` | `WindowPosition` | no | - | Controlled top/left, mirroring `initialPosition`. When set, the prop is the source of truth for position; feed it back from `onGeometryChange`. |
| `size` | `WindowSize` | no | - | Controlled width/height, mirroring `initialSize`. When set, the prop is the source of truth for size; feed it back from `onGeometryChange`. Never altered by the package: when the box shrinks, `onGeometryChange` reports the size that would fit. |
| `minSize` | `WindowSize` | no | `{ width: 320, height: 240 }` | Resize floor. Also the floor of the shrink-to-fit: a box smaller than it leaves the window overflowing the far edge. |
| `maxSize` | `WindowSize` | no | `{ width: 920, height: 860 }` | Resize ceiling. |
| `margin` | `number` | no | `12` | Edge margin the window is kept inside of. |
| `focusOnOpen` | `boolean` | no | `true` | Move focus into the window on open, restore it on close. `false` for a tool window that must leave an underlying field focused. |
| `escapeCloses` | `boolean \| 'always' \| 'inside'` | no | `true` | `true`: Escape closes this window when it is the focused one, or the last-activated one when the key lands outside every window (see below). `'inside'`: only when the key lands inside it. `'always'`: any unhandled Escape closes it. `false`: never. An Escape that ends an IME composition closes nothing. |
| `resizable` | `boolean` | no | `true` | `false` renders no resize grip and keeps the exact size at `initialSize` (or the controlled `size`): it never shrinks to fit, so a fixed window wider than its box can still overflow. |
| `keyboardResize` | `boolean` | no | `true` | The resize grip is a tab stop and the arrow keys resize it: 10px a press, 50px with Shift. `false` renders a pointer-only grip (see "Keyboard resize"). |
| `active` | `boolean` | no | `false` | Adds the bare class `paw-window-active` to the root. No default style (see Theming). |
| `onActivate` | `() => void` | no | - | Fires on every pointerdown or focus inside the window, not inside a child window portaled out of it. |
| `onDeactivate` | `() => void` | no | - | Fires once when a pointerdown or focus lands outside the window after it was activated. Closing or unmounting does not fire it (see "Activation and deactivation"). |
| `rootProps` | `PopAWindowRootProps` | no | - | Extra attributes and handlers for the root element (see "Root props and ref"). |
| `ref` | `Ref<HTMLDivElement>` | no | - | Reaches the window root element. `PopAWindow` is a `forwardRef` component. |
| `sheetFallback` | `boolean` | no | `true` | Degrade to a near-full-screen sheet below `sheetBreakpoint`. |
| `sheetBreakpoint` | `number` | no | `640` | Viewport width below which the sheet kicks in. |
| `onGeometryChange` | `(geometry: WindowGeometry, corners: WindowCorners) => void` | no | - | Fires live on every move/resize tick, on `setPosition`, and on each re-clamp, with the current geometry and its four corners. The controlled-feedback channel and a live readout; fires in controlled and uncontrolled mode. |
| `onGeometryCommit` | `(geometry: WindowGeometry, corners: WindowCorners) => void` | no | - | Fires once on mount, and again when a move/resize gesture ends at a geometry different from the last settled one, with that geometry and its four corners. A click on the title bar that moves nothing does not fire it. The mount call carries the geometry after the shrink-to-fit, so a consumer that persists on commit should not blindly overwrite the user's saved size with it. |
| `icon` | `ReactNode` | no | - | Leading icon in the title bar. |
| `headerActions` | `ReactNode` | no | - | Custom controls rendered between the title and the close button. |
| `closeIcon` | `ReactNode` | no | built-in inline X | Overrides the close glyph. |
| `closeLabel` | `string` | no | `'Close'` | Close button title / aria-label. |
| `resizeLabel` | `string` | no | `'Resize'` | Resize grip aria-label. |
| `bodyClassName` | `string` | no | `'paw-window-body'` | Class on the body wrapper. It replaces the base class, so a scroll-owning body passes a bare variant. `classNames.body` is added on top of it. |
| `classNames` | `PopAWindowClassNames` | no | - | Extra classes for the window's parts: `titleBar`, `icon`, `title`, `closeButton`, `body`, `resizeGrip`. Each one is added beside the part's `paw-*` class (see Theming). |
| `animateIn` | `boolean` | no | `true` | Play the entrance animation on mount. |
| `dimmed` | `boolean` | no | `false` | Dim the window as "in transit". |
| `className` | `string` | no | - | Extra class on the window root. |
| `style` | `React.CSSProperties` | no | - | Merged into the window's inline style, your values winning (e.g. a coordinator-fed `zIndex`). |
| `stopContextMenuPropagation` | `boolean` | no | `false` | Stop a right-click from bubbling past the window root through the React tree (see below). |
| `stopPointerPropagation` | `boolean` | no | `false` | Stop a press (`pointerdown`, `mousedown`, `click`, `dblclick`) from bubbling past the window root through the React tree (see below). |

## Non-modal by design

`PopAWindow` is not a dialog. There is no backdrop, it does not close on
outside-click or scroll, and there is no focus trap. Only the close control and
(when `escapeCloses` is on) the Escape key dismiss it. Everything behind the
window stays fully interactive - clicks, drags, scrolls, and keystrokes all
reach the surface underneath while the window is open. This is the defining
property of the library. If you need a true modal (backdrop, focus trap, scroll
lock), this is not the component for it.

### Escape

One shared `document` keydown listener serves every open window, with or without
a provider. It is installed when the first window mounts and removed when the
last one unmounts. An Escape closes a window like this:

1. An Escape whose `defaultPrevented` is already true closes nothing. A combobox,
   a select, or your own field that handles Escape and calls `preventDefault`
   keeps the window open.
2. An Escape pressed while composing text with an IME closes nothing, in every
   mode, `'always'` included. That covers the Escape that cancels a composition
   and the key that ends one, which some browsers report only as `keyCode` 229.
   The event is left alone, and the next plain Escape closes the window.
3. The Escape belongs to one window, resolved in this order: the window that
   contains the event target (the deepest one, when a container layer nests a
   window inside another). When the key lands outside every window, only windows
   with `escapeCloses={true}` are considered: the last-activated one, else the
   most recently mounted one. A window with `false` or `'inside'` never takes an
   outside Escape, so it cannot swallow one meant for another window.
   Activation means a pointerdown or focus inside the window, and the focus a
   window takes on open counts.
4. With `escapeCloses={true}` (the default) a window closes only when it is that
   resolved window. With `escapeCloses="inside"` it closes only when the key
   lands inside it and it is the deepest window there: an Escape from the page,
   from another window, or from a popover portaled out of it leaves it open.
   With `escapeCloses="always"` it closes on any unhandled Escape, whichever
   window is focused. With `false` it never closes on Escape, and an Escape
   inside it does not close the window behind it.

When at least one window closes, the event gets `preventDefault` and
`stopPropagation` once, so the key does not also reach the page underneath.

A lone window behaves as before. With several windows open, `true` now closes
only the focused one. `escapeCloses="always"` on each window restores the
earlier behavior, where one Escape closed them all.

### Activation and deactivation

A window is active from the first pointerdown or focus inside it, and opening a window
counts, whether or not `focusOnOpen` is set: `onActivate` fires once on open and the
previous window gets `onDeactivate`. `onActivate` fires on every such event, and `active`
only styles (see Theming). `onDeactivate` is the other half: it fires once, when
the active window sees a pointerdown or focus that lands outside its root.

- It pairs with activation. It never fires before a window was activated (opening
  counts, so even an untouched window fires when the user leaves it), and never twice
  in a row. Moving the pointer or focus around inside the window fires nothing.
- Moving from window A to window B calls A's `onDeactivate`, then B's
  `onActivate`.
- A child window, nested or portaled out of the window, is outside it: entering
  the child deactivates the parent.
- Closing or unmounting a window does not fire it. Leaving a window is not
  closing it.
- Deactivation does not change the Escape fallback order: the last-activated
  window still ranks first.

Known limits:

- A click inside a cross-origin iframe is not seen, so it does not deactivate.
- A popover portaled out of the window (a select list, a date picker) counts as
  leaving.
- A window rendered inside a shadow root sees document-level event targets
  retargeted to the shadow host, so a click inside the window counts as leaving.

`usePopAWindowActivation` is unchanged and binds only `active` and `onActivate`.

## Root props and ref

`rootProps` spreads extra attributes onto the window root element: an `id`,
`data-*` attributes, `aria-describedby`, event handlers. The ref reaches the same
element.

```tsx
const rootRef = useRef<HTMLDivElement>(null)

<PopAWindow
   ref={rootRef}
   rootProps={{ id: 'settings-window', 'data-testid': 'settings', onKeyDown: handleKeys }}
   /* ... */
/>
```

Collision rules:

- The package keeps `role`, `aria-modal`, `aria-label` (from `title`), `tabIndex`,
  `ref`, `className`, and `style`. Passing one of them in `rootProps` has no
  effect. `className` and `style` have their own props, and the forwarded ref is
  merged with the package's internal one, so both receive the element.
- `aria-labelledby` and `aria-describedby` pass through.
- A handler you pass runs first and the package's own runs after it, so the
  package's `stopPropagation` still takes effect. The package attaches five
  handlers to the root, and only when a flag asks for them: `onContextMenu` with
  `stopContextMenuPropagation`, and `onPointerDown`, `onMouseDown`, `onClick`,
  and `onDoubleClick` with `stopPointerPropagation`. With both flags off, your
  handlers pass through as they are. The package's pointerdown and focus
  listeners for `onActivate` and `onDeactivate` are native and do not collide
  with `rootProps`.

`PopAWindow` is a `forwardRef` component. Rendering it as JSX is unchanged;
calling it as a plain function (`PopAWindow(props)`) no longer works.

## Custom title-bar controls (`headerActions`) and the drag-isolation contract

`headerActions` is an opaque region in the title bar, rendered between the title
and the close button. The package renders whatever you pass - a pin, a maximize
toggle, a menu, a status chip - and knows nothing about it.

The title bar is the window's drag handle: a pointerdown on it starts a window
move. An action element sits inside that handle, so the one thing an action must
get right is drag isolation.

- **An interactive control needs zero extra code.** The engine already bails out
  of a window drag when the press lands on a `button`, `input`, `select`,
  `textarea`, `a`, or `[role="button"]`. A `<button>` in `headerActions` clicks
  normally and never drags the window. Do not add `stopPropagation` to a
  button - it is unnecessary.
- **A non-interactive custom drag handle must stop propagation.** If your action
  is a bare `<div>` that runs its own pointer gesture (not one of the elements
  above), call `event.stopPropagation()` on its `onPointerDown` so it runs its
  own gesture instead of starting the window drag.

The package deliberately does NOT auto-wrap header actions in a propagation
stopper, because an action may itself be a drag handle that needs the raw
pointer events.

### Worked example: pin-to-repin

A "pin" button that runs the app's own re-dock drag. It stops propagation so the
title-bar drag never starts, dims the window while it is dragging, persists the
window's placement through `onGeometryCommit`, and decides what closing means
through `onClose`. The package knows none of this - it contributes a title-bar
slot, a drag-isolation guarantee, a geometry callback, and a dim flag.

```tsx
function FloatingPanel({ panel, placement }) {
   const dock = useDock()                       // app state, not the package's
   const [dragging, setDragging] = useState(false)

   const pin = (
      <button
         type="button"
         aria-label="Re-dock panel"
         onPointerDown={event => {
            event.stopPropagation()              // own the pointer; no title-bar drag
            setDragging(true)
            dock.beginRepin(panel, event)        // app logic: hit-test dock zones, drop to re-dock
         }}
      >
         <PinIcon />
      </button>
   )

   return (
      <PopAWindow
         title={dock.titleOf(panel)}
         initialPosition={placement.position}
         initialSize={placement.size}
         headerActions={pin}                                       // the app control, injected
         dimmed={dragging}                                         // dim while re-pinning
         animateIn={false}
         focusOnOpen={false}
         escapeCloses={false}
         sheetFallback={false}
         onGeometryCommit={geometry => dock.savePlacement(panel, geometry)}   // persist on move
         onClose={() => dock.redock(panel)}                                   // app decides "close"
      >
         {dock.bodyOf(panel)}
      </PopAWindow>
   )
}
```

### The generic seams

App-specific window behavior is composed from callbacks and flags the package
already exposes, none of which name any app concept. These are the supported way
to build behavior on top of the shell:

- `headerActions` - inject any control.
- `onGeometryCommit(geometry)` - persist where a window lives.
- `onClose()` - decide what closing means (re-dock, discard, remember).
- `dimmed` / `animateIn` - drive the window's visual state during your own
  gestures.
- the optional coordinator - decide which window(s) are open.

The package ships **no docking, pinning, or maximize primitives**. Those live in
the consumer, built out of the seams above.

## The coordinator (`PopAWindowProvider` / `usePopAWindow`)

Optional. Wrap a subtree in `PopAWindowProvider` to track which window ids are
open. It renders no windows and computes no z-index; the shell never imports it.

```tsx
import { PopAWindowProvider, usePopAWindow } from 'react-pop-a-window'
```

`mode` governs how `open` behaves:

- **`'single'`** (default): one window open at a time. Opening an id replaces
  any other.
- **`'multi'`**: a front-to-back stack, front-most last.

`usePopAWindow()` returns:

| Member | Type | Description |
| --- | --- | --- |
| `openIds` | `string[]` | Open ids, front-most last. |
| `isOpen` | `(id: string) => boolean` | Whether an id is open. |
| `open` | `(id: string) => void` | Single: replaces the open one. Multi: adds, or moves an open id to the front. |
| `close` | `(id?: string) => void` | With an id, closes that one. Without, closes the front-most. |
| `closeIfOpen` | `(id: string) => void` | Remove an id only if open - the unmount-safety guard a window calls on teardown. |
| `focus?` | `(id: string) => void` | Bring an already-open id to the front. No-op for an id that is not open. |
| `topId?` | `string` | The front-most open id, or `undefined` when none is open. |

**z-order lives in the consumer.** Derive a per-id z from `openIds.indexOf(id)`
(or compare against `topId`) and feed it to the window through its `style` prop:

```tsx
const { openIds } = usePopAWindow()
const zIndex = 9000 + openIds.indexOf(id)

<PopAWindow style={{ zIndex }} /* ... */ />
```

`resetKey` (a `string | number`) closes the open window(s) when it changes -
feed it a route or view key so switching views clears the windows. The change is
detected in render, with a previous-value state, and the provider's own store is
emptied in that same render pass. Subscribers are notified after the commit, so a
child that opens a window from its own `useLayoutEffect` in the same commit as a
`resetKey` change keeps that window open.

`mode` is read on every `open`, so it can change live. Switching from `'multi'`
to `'single'` does not close the windows already open: they stay until the next
`open` replaces them. Pair a live mode switch with a `resetKey` that changes with
it to clear them at once.

`store` binds the provider to a store you built with `createPopAWindowStore` (see
below). The store's own mode wins and the `mode` prop is ignored. The context
surface is identical. A store you built has no silent reset path. The provider
resets it from its own layout effect, which runs after the children's, so the
reset lands in a following render and a child that opens a window from its own
layout effect in a `resetKey` commit has it closed again.

### Active window (`usePopAWindowActivation`)

```tsx
const { active, onActivate } = usePopAWindowActivation(id)

<PopAWindow active={active} onActivate={onActivate} /* ... */ />
```

Binds a window's `active` and `onActivate` props to the coordinator. `active` is
true while the id is the front-most open one (`topId === id`), and `onActivate`
brings it to the front, so a pointerdown or focus inside the window raises it.
Outside a provider the hook is inert: `active` is false and `onActivate` does
nothing. `PopAWindow` never imports the coordinator; this hook is the opt-in
link.

Known caveat: in single mode there is at most one open id, so `active` is the
same as `isOpen(id)`. After a live switch from `'multi'` to `'single'` without a
reset, the earlier stack stays open until the next `open`, and only its
front-most window reports `active`.

## The store (`createPopAWindowStore`)

The framework-free store behind the provider. It holds the open ids, front-most
last, plus an optional payload per open id. Use it from plain code, or hand it to
a provider and read it from React.

```ts
import { createPopAWindowStore } from 'react-pop-a-window'

const store = createPopAWindowStore<{ label: string }>({
   mode: 'multi',
   cap: 3,
   onEvict: (id, payload) => console.log('evicted', id, payload?.label),
})

store.open('inspector', { label: 'Inspector' })
store.open('palette')
store.focus('inspector')
store.close()          // closes the front-most
```

Options are `{ mode: 'single' }` or `{ mode: 'multi'; cap?: number; onEvict?: (id, payload) => void }`.

| Member | Description |
| --- | --- |
| `getState()` | `{ openIds, topId, payloads }`, an immutable snapshot. `openIds` is front-most last. |
| `subscribe(listener)` | Calls `listener` after every state change. Returns the unsubscribe. |
| `open(id, payload?)` | Single: replaces the open one. Multi: adds, or moves an open id to the front. A payload replaces the id's payload; opening without one keeps it. |
| `close(id?)` | Closes that id, or the front-most when called without one. |
| `focus(id)` | Brings an open id to the front. No-op for an id that is not open. |
| `closeWhere(predicate)` | Closes every open id for which `predicate(id, payload)` is true. |
| `closeIfOpen(id)` | Closes the id only if it is open. |
| `reset()` | Closes everything. |
| `getPayload(id)` | The id's payload, or `undefined`. |

- **Stable snapshots.** Every change makes a new state object. A call that
  changes nothing (a missing id, focusing the front-most id, `closeWhere` with no
  match) keeps the same object and notifies no one. A payload is dropped when its
  id closes.
- **`cap`.** Multi mode only, and at least 2: a smaller value throws a
  `RangeError` at creation. When `open` grows the stack past `cap`, the least
  recently fronted window (the bottom of the stack, never the id being opened) is
  closed, and `onEvict(id, payload)` runs after the new state is set and before
  subscribers are notified. The provider has no `cap` prop; set it on the store.
- **Callbacks must not throw.** A throw from `onEvict` or from a listener
  propagates out of the call that triggered it and skips the notifications that
  were still to run.
- **Outside React.** The store imports nothing from React and does nothing at
  import time. Call it from a service, a command handler, or a test. Components
  see the changes through `PopAWindowProvider store={store}`, which re-renders
  its consumers when `openIds` changes and not when only a payload does. The
  package entry still needs `react` resolvable, which the peer dependency
  already covers.

```tsx
<PopAWindowProvider store={store}>
   <App />   {/* usePopAWindow() here reads and drives the same store */}
</PopAWindowProvider>
```

## Placement (`computeAnchoredPosition`)

A pure helper that derives a window's initial top/left from an anchor rectangle.

```ts
computeAnchoredPosition(
   anchor: Pick<DOMRect, 'left' | 'top' | 'right' | 'width' | 'height'>,
   size:   WindowSize,
   bounds: Bounds,
   opts?:  { gap?: number; margin?: number },
): WindowPosition
```

The anchor is any object with those five numbers: a `DOMRect` from
`getBoundingClientRect()` fits, and so does a plain object you build for a
point or a stored rectangle.

It opens the window beside the anchor on the side with room, flips to the other
side when the preferred one is cramped, centers a degenerate anchor (a zero-size
rect, e.g. a ref that never measured), then clamps the result fully inside
`bounds`. `gap` (the space between anchor and window) defaults to `16`; `margin`
(the edge margin) defaults to `12`.

**Coordinate-space contract:** the anchor and the bounds must share a coordinate
space. In the viewport, pass a viewport-coordinate rect (from
`getBoundingClientRect()`) with viewport bounds
(`{ top: 0, left: 0, width: innerWidth, height: innerHeight }`). Inside a
container, translate the anchor into the container's own box first, and pass the
container's box as bounds.

**Bounds origin:** `bounds.top` and `bounds.left` are honored in the centering,
the fits-right test, and the final clamp. A box that does not start at 0,0 keeps
the window inside the box itself. A zero origin gives the same result as before.
Callers that passed bounds with a nonzero origin and relied on it being ignored
get a different position.

## The boundary layer (`PopAWindowLayer`)

Optional. It answers where windows render and what they clamp against.

```tsx
import { PopAWindowLayer } from 'react-pop-a-window'
```

- **Viewport mode** (`boundary="viewport"`, the default) is a transparent
  passthrough: windows portal to `<body>`, position `fixed`, and clamp to the
  viewport - byte-for-byte the standalone default.
- **Container mode** (`boundary="container"`) is **experimental**. The layer
  renders a `position: relative` stage, portals windows into it
  `position: absolute`, clamps them to the stage's padding box, and re-clamps
  them when the stage resizes (a `ResizeObserver` drives the re-clamp). Windows
  are confined to the element, not the whole screen. The sheet fallback is
  disabled in container mode.

```tsx
<PopAWindowLayer boundary="container" style={{ width: 600, height: 400 }}>
   {/* windows rendered in here are confined to the stage */}
</PopAWindowLayer>
```

**v1 limit:** the container must NOT scroll internally. A nonzero `scrollTop`
drifts the absolute origin the reported bounds are measured from. The layer's own
bounds reader reports a zero origin: the stage's box in its own coordinates.

## Controlled geometry

`PopAWindow` mirrors React's `defaultValue` / `value` duality, per axis.
`initialPosition` and `initialSize` are the seeds: pass them and the window owns
its own position and size in internal state, reporting rest points through
`onGeometryCommit`. That is the uncontrolled default, and it is all most windows
need.

Pass `position` and/or `size` to take control of that axis. A controlled axis
reads its value from the prop, not from internal state, so the consumer becomes
the source of truth and must feed the value back: wire `onGeometryChange` (which
fires live on every move/resize tick) into the state the prop reads from, or a
drag moves nothing. Position and size are controlled independently - control
one, the other, or both. The internal state follows a controlled axis, so
dropping the prop resumes from the last controlled value.

Releasing an axis keeps it where the prop last put it. It does not jump back to
the `initialPosition` or `initialSize`, nor to a size the user dragged to before
control began. Putting back a size from before a maximize is the consumer's job:
set the saved geometry through the prop first, then release it. A consumer that
writes `size={maximized ? big : undefined}` leaves the window at `big` when
`maximized` turns false.

`onGeometryChange(geometry, corners)` fires in both modes. In controlled mode it
is the feedback channel; in either mode it is a live readout of the window's
geometry and corners for a consumer's own calculations.

### Maximize / restore

The payoff. A component holds the geometry in state, controls both `position`
and `size`, and wires `onGeometryChange` back into that state so dragging and
resizing work. A Maximize button in `headerActions` reads
`usePopAWindowBounds()` - the box the surrounding layer clamps to right now -
saves the pre-maximize geometry, and sets the geometry to that box minus a
margin. Restore puts the saved geometry back.

```tsx
import { useState } from 'react'
import { PopAWindow, usePopAWindowBounds } from 'react-pop-a-window'
import type { WindowGeometry } from 'react-pop-a-window'

const MARGIN = 12

function MaximizableWindow({ onClose }: { onClose: () => void }) {
   const [geometry, setGeometry] = useState<WindowGeometry>({
      top: 80, left: 80, width: 460, height: 540,
   })
   // The geometry saved before maximizing, restored on un-maximize.
   const [restore, setRestore] = useState<WindowGeometry | null>(null)

   const bounds = usePopAWindowBounds()   // read at render, current at click time

   function toggleMaximize() {
      if (restore) {
         setGeometry(restore)             // un-maximize: put the saved geometry back
         setRestore(null)
         return
      }
      setRestore(geometry)               // save BEFORE overwriting
      setGeometry({
         top:    MARGIN,
         left:   MARGIN,
         width:  bounds.width  - MARGIN * 2,
         height: bounds.height - MARGIN * 2,
      })
   }

   const maximize = (
      <button type="button" aria-label="Maximize" onClick={toggleMaximize}>
         {restore ? 'Restore' : 'Maximize'}
      </button>
   )

   return (
      <PopAWindow
         title="Editor"
         initialPosition={{ top: geometry.top, left: geometry.left }}
         initialSize={{ width: geometry.width, height: geometry.height }}
         position={{ top: geometry.top, left: geometry.left }}   // controlled
         size={{ width: geometry.width, height: geometry.height }} // controlled
         onGeometryChange={next => setGeometry(next)}              // feed the props back
         headerActions={maximize}
         onClose={onClose}
      >
         <p>Drag, resize, or maximize. State lives in the consumer.</p>
      </PopAWindow>
   )
}
```

Two things to get right:

- **Save the pre-maximize geometry before overwriting it.** Capture the current
  geometry into a restore slot first, then set the maximized geometry - otherwise
  there is nothing to restore to.
- **Read the bounds at maximize time.** `usePopAWindowBounds()` is a render-time
  snapshot, so a value read on click reflects the current viewport or stage size.
  Reading it inside the handler (as above) keeps the maximized box matched to a
  viewport that may have resized since mount.

### Corners and live geometry

Three pieces cover reading a window's live geometry:

- `onGeometryChange(geometry, corners)` - the live per-tick readout described
  above; also carries the four corners so a consumer never recomputes them.
- `cornersOf(geometry)` - a pure exported helper returning the four corners of
  any geometry, each `{ x, y }` in the geometry's own coordinate space (viewport
  coordinates for a viewport window, the container's zero-origin box for a
  container window).
- `usePopAWindowBounds()` - the current clamp box (viewport inner size, or the
  container stage's client box), mode-agnostic. The box a window maximizes to.

```ts
import { cornersOf } from 'react-pop-a-window'

const { topLeft, topRight, bottomLeft, bottomRight } = cornersOf({
   top: 80, left: 80, width: 460, height: 540,
})
// bottomRight -> { x: 540, y: 620 }
```

`WindowCorners` is `{ topLeft, topRight, bottomLeft, bottomRight }`, each a
`WindowCorner` of `{ x, y }`.

## Fitting the window to its box

A window larger than its box (the viewport, or the container stage) shrinks to
fit it.

- **On open.** An uncontrolled `initialSize` is fitted to the box minus the
  margin on each side before the first paint, so the mount `onGeometryCommit`
  already reports the fitted size. If the size shrank, `initialPosition` is
  clamped against the new size. If it fit, the position is left as given.
- **On resize.** When the viewport or the container resizes, the size is fitted
  first, then the position is clamped against the fitted size. The window slides
  to the margin before it loses size.
- **`minSize` is the floor.** A box smaller than `minSize` plus the margins
  leaves the window at `minSize`, overflowing the far edge. Lower `minSize` to
  allow a smaller window. A size already below `minSize` is left as it is.
- **No growing back.** A shrunk window keeps its size when the box grows again,
  as a clamped position does. The user resizes it back.
- **No fit in sheet mode.** The sheet does not use the size, so it is kept. The
  window is fitted when it leaves the sheet.
- **No fit against an unmeasured box.** A container reporting 0 x 0 (hidden, not
  laid out yet) is not a limit, so an axis with no extent is not fitted.
- **A controlled `size` is never altered.** On a re-clamp `onGeometryChange`
  reports the size that would fit, as it already reports a clamped position, and
  nothing is reported at mount in viewport mode. A consumer that feeds geometry
  back shrinks through its own state.
- **`resizable={false}` keeps its exact size.** It does not shrink, so a fixed
  window wider than the box can still overflow, close button included.
- **Toggling `resizable` from `false` to `true`** fits the window at the next
  resize, not at once.
- **Timing.** A re-clamp runs in an effect after the render, so a wide window
  can paint one frame at its old size before it shrinks.

A shrink is not a commit: `onGeometryCommit` reports the new size at the end of
the next gesture, even a plain click on the title bar, because the geometry
differs from the last one it reported.

## Keyboard resize

On by default. The resize grip is a tab stop: it gets `tabIndex={0}`, keeps
`role="separator"`, and reports `aria-valuenow` (the width), `aria-valuemin`,
`aria-valuemax`, and `aria-valuetext` (`460 x 540`). A visible focus ring shows
in `--paw-accent` for keyboard focus.

- Arrow keys resize by 10px, or 50px with Shift. Right and Down grow, Left and
  Up shrink. The top-left corner stays fixed.
- The size stays within `minSize`, `maxSize`, and the box, the same as a drag.
- A handled key gets `preventDefault` and `stopPropagation`, so the page's arrow
  shortcuts do not also fire. A press with Ctrl, Alt, or Meta is ignored.
- A held key is one gesture: `onGeometryChange` fires on each step, and
  `onGeometryCommit` fires once when the key is released or the grip loses
  focus. A press at a limit commits nothing. Releasing one arrow while another
  is still held ends the hold, so a diagonal hold can commit twice.
- With a controlled `size`, a key press reports through `onGeometryChange` and
  changes nothing itself.

Because the grip is now focusable, a mouse press on it focuses the grip instead
of the window root. `keyboardResize={false}` renders the grip as before: no tab
stop and no value attributes. There is no grip, and no keyboard resize, in sheet
mode or with `resizable={false}`.

## Theming

Import the one stylesheet (`import 'react-pop-a-window/styles.css'`). Every knob
is a `--paw-*` custom property with a light-mode default. Override a token **on
the window** (via `className` / `style`) **or on any ancestor** - both inherit
correctly, because the stylesheet reads private `--paw-_*` aliases that each
default to the matching public `--paw-*` token. You override the **public** token
(e.g. `--paw-surface`); the alias picks it up.

```tsx
<PopAWindow style={{ ['--paw-accent']: '#3b82f6' }} /* ... */ />
```

Map your own design tokens onto the package's in one place, and light/dark falls
out of your tokens for free:

```css
.paw-window {
   --paw-surface: var(--my-raised);
   --paw-border:  var(--my-border);
   --paw-text:    var(--my-text);
}
```

### The active window

`active` adds the bare class `paw-window-active` to the root and the package
styles nothing for it, so a default look never changes your integration. Style it
with any rule, for example a ring through the shadow token:

```css
.paw-window.paw-window-active {
   --paw-shadow: 0 0 0 2px var(--paw-accent), 0 18px 48px rgba(0, 0, 0, 0.34);
}
```

### Styling the parts (`classNames`)

`classNames` adds your own class to a part of the window, beside the part's
`paw-*` class, so the built-in look stays and your rule layers on it.

| Key | Part | Built-in class |
| --- | --- | --- |
| `titleBar` | The drag handle row | `paw-window-titlebar` |
| `icon` | The icon wrapper (rendered only when `icon` is set) | `paw-window-icon` |
| `title` | The title text | `paw-window-title` |
| `closeButton` | The close button | `paw-window-close` |
| `body` | The body wrapper | `paw-window-body`, or your `bodyClassName` |
| `resizeGrip` | The resize grip (not rendered in sheet mode or when not resizable) | `paw-window-resize` |

`className` stays the root's class; there is no `root` key. `bodyClassName`
replaces the base body class, and `classNames.body` is added to whatever it
resolves to, so the two combine.

```tsx
<PopAWindow
   className="notes-window"
   classNames={{ titleBar: 'notes-titlebar', closeButton: 'notes-close', resizeGrip: 'notes-grip' }}
   /* ... */
/>
```

The `PopAWindowClassNames` type is exported.

### Dark mode

A ready-made dark preset ships as the `paw-dark` class - a token remap. Because
the window portals to `<body>`, put `paw-dark` on an **ancestor of the portal
target** (`html` / `body`, or a theme wrapper), not on the window itself. In
container mode, put it on the stage or one of its ancestors.

```html
<body class="paw-dark">
   <!-- windows portal here and pick up the dark tokens -->
</body>
```

### Tokens

| Token | Default | Purpose |
| --- | --- | --- |
| `--paw-surface` | `#fff` | Window and title-bar surface. |
| `--paw-body-bg` | `#f7f7f8` | Body surface (kept distinct so the header does not blend). |
| `--paw-border` | `#e2e2e2` | Borders and separators. |
| `--paw-text` | `#1a1a1a` | Primary text. |
| `--paw-muted` | `#6b7280` | Close glyph. |
| `--paw-accent` | `#f97316` | Title-bar icon. |
| `--paw-radius` | `12px` | Window corner radius. |
| `--paw-radius-sm` | `6px` | Close button corner radius. |
| `--paw-shadow` | `0 18px 48px rgba(0,0,0,.34)` | Drop shadow. |
| `--paw-z` | `9000` | Base z-index. |
| `--paw-font` | system sans stack | Title font. |
| `--paw-animation` | `paw-window-in 130ms ease-out both` | Entrance animation (set `none` to suppress). |
| `--paw-close-hover` | `rgba(0,0,0,.06)` | Close button hover background. |
| `--paw-grip` | `var(--paw-border)` | Resize-grip hatch color. |
| `--paw-dim-opacity` | `0.6` | Opacity when `dimmed`. |

The entrance animation is also killed under
`@media (prefers-reduced-motion: reduce)`; a consumer can still drive it through
`--paw-animation`.

**Body scroll note:** the base `.paw-window-body` uses
`scrollbar-gutter: stable both-edges`, so a scrollbar appearing never shifts the
content. Content that owns its own scroll should pass a custom `bodyClassName`
and reset the gutter to `auto`.

## `stopContextMenuPropagation`

Off by default. A portaled window bubbles synthetic events up the **React** tree,
not the DOM tree, so a right-click inside the window can reach a host's
`onContextMenu` handler even though the window is a DOM child of `<body>`. A
consumer that portals over its own right-click surface sets
`stopContextMenuPropagation` to keep a document context menu from firing on top
of the window.

## `stopPointerPropagation`

Off by default, and built like the context-menu flag. A pointerdown, mousedown,
click, or double-click inside a portaled window bubbles up the **React** tree to
the component the window is rendered from, so a card that opens a window can
react to a click on the window. With `stopPointerPropagation` the root stops
those four events. `pointermove`, `pointerup`, and wheel still pass, so a drag
that starts in your host and crosses the window can finish. The close button, a
title-bar drag, `onActivate`, and `onDeactivate` work as before. Handlers in
`rootProps` run first.

Limit: React's stop also stops the native event at the portal container, so a
bubble-phase `document` listener, such as an outside-click helper, no longer
sees these events. Capture-phase handlers still run.

## The engine (`useDraggableWindow`)

For a consumer building fully custom window chrome, the shell's underlying engine
is exported directly.

```ts
import {
   useDraggableWindow,
   clampWindowPosition,
   clampWindowSize,
} from 'react-pop-a-window'
```

`useDraggableWindow` is the pure Pointer-Events drag/resize hook `PopAWindow` is
built on: it takes `{ initialPosition, initialSize, position?, size?,
onGeometryChange?, minSize, maxSize, disabled, margin, getBounds?,
boundsVersion?, shrinkToBounds? }` and returns `{ position, size, setPosition,
titleBarProps, resizeHandleProps, resizeKeyProps, isInteracting }`. It carries the same controlled capability as the shell:
`position` / `size` take control of an axis and `onGeometryChange` is the live
feedback channel. `clampWindowPosition` and `clampWindowSize` are the pure clamp
helpers, exported so you can compute placement or clamp geometry outside the
hook.

`getBounds` returns a `Bounds`: `{ top, left, width, height }`. `top` and `left`
are the box's origin in the window's coordinate space, and the clamp honors them:
a window stays between `origin + margin` and `origin + extent - size - margin` on
each axis, and `clampWindowSize` caps the far edge at `origin + extent - margin`.
The built-in viewport and container readers report a zero origin, which gives the
earlier results. A custom `getBounds` may report a nonzero origin. It must keep a
stable reference, so define it outside the component or memoize it.

Three additions to know:

- `shrinkToBounds` (default `true`) lets a re-clamp shrink a window larger than
  the bounds, down to `minSize`, as described in "Fitting the window to its
  box". With `false` only the position is re-clamped. The shell passes its
  `resizable` value.
- `boundsVersion` re-clamps the window against the current bounds whenever it
  changes, and once at mount when it is set. Omit it for viewport use, where a
  window resize drives the re-clamp.
- `resizeKeyProps` holds `onKeyDown`, `onKeyUp`, and `onBlur` for keyboard
  resize. Spread it on the grip next to `resizeHandleProps`, and give the grip a
  `tabIndex`. It is separate so a custom handle that is already focusable does
  not change behavior. Keys with a target other than the handle itself are
  ignored, and so are all keys while `disabled`.

The engine does not fit `initialSize` when it mounts: it uses the size as given.
The shell does that fit before it passes the size in, so a direct engine
consumer meets the fit at the first re-clamp instead.

## License

MIT
