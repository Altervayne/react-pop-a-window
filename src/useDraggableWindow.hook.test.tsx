// @vitest-environment jsdom

// -- React Imports --
import { StrictMode } from 'react'
import type { ComponentType, PointerEvent as ReactPointerEvent, ReactNode } from 'react'

// -- Test Imports --
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, fireEvent, cleanup } from '@testing-library/react'

// -- Unit Under Test --
import { useDraggableWindow } from './useDraggableWindow'

// -- Type Imports --
import type { Bounds, WindowGeometry, WindowPosition, WindowSize } from './types'

// jsdom ships no pointer capture; the engine calls all three on the event's currentTarget.
beforeEach(() => {
   Element.prototype.setPointerCapture = vi.fn()
   Element.prototype.releasePointerCapture = vi.fn()
   Element.prototype.hasPointerCapture = vi.fn(() => true)
})

afterEach(cleanup)

// #########
// # SETUP #
// #########

const INITIAL_POSITION: WindowPosition = { top: 100, left: 100 }
const INITIAL_SIZE: WindowSize = { width: 300, height: 200 }

interface ProbeProps {
   position?: WindowPosition
   size?: WindowSize
   boundsVersion?: number
   disabled?: boolean
   shrinkToBounds?: boolean
}

// A mutable box the engine reads through a stable getter, so a test can shrink it between renders.
function makeBounds(width = 1000, height = 800): { box: Bounds; getBounds: () => Bounds } {
   const box: Bounds = { top: 0, left: 0, width, height }
   return { box, getBounds: () => box }
}

function mountEngine(initialProps: ProbeProps = {}, bounds = makeBounds(), wrapper?: ComponentType<{ children: ReactNode }>) {
   const onGeometryChange = vi.fn<(geometry: WindowGeometry) => void>()
   const onRender = vi.fn()
   const view = renderHook((props: ProbeProps) => {
      onRender()
      return useDraggableWindow({
         initialPosition: INITIAL_POSITION,
         initialSize: INITIAL_SIZE,
         minSize: { width: 100, height: 100 },
         maxSize: { width: 900, height: 700 },
         margin: 10,
         disabled: false,
         getBounds: bounds.getBounds,
         onGeometryChange,
         ...props,
      })
   }, { initialProps, wrapper })
   return { ...view, onGeometryChange, onRender, bounds }
}

type Engine = ReturnType<typeof mountEngine>

// The handlers only read these fields; a real element carries the capture stubs.
function pointerEvent(x: number, y: number): ReactPointerEvent {
   return {
      clientX: x,
      clientY: y,
      pointerId: 1,
      target: document.createElement('div'),
      currentTarget: document.createElement('div'),
      stopPropagation: () => {},
   } as unknown as ReactPointerEvent
}

function startMove(engine: Engine, x: number, y: number) {
   act(() => engine.result.current.titleBarProps.onPointerDown(pointerEvent(x, y)))
}
function moveTo(engine: Engine, x: number, y: number) {
   act(() => engine.result.current.titleBarProps.onPointerMove(pointerEvent(x, y)))
}
function endMove(engine: Engine) {
   act(() => engine.result.current.titleBarProps.onPointerUp(pointerEvent(0, 0)))
}
function startResize(engine: Engine, x: number, y: number) {
   act(() => engine.result.current.resizeHandleProps.onPointerDown(pointerEvent(x, y)))
}
function resizeTo(engine: Engine, x: number, y: number) {
   act(() => engine.result.current.resizeHandleProps.onPointerMove(pointerEvent(x, y)))
}
function endResize(engine: Engine) {
   act(() => engine.result.current.resizeHandleProps.onPointerUp(pointerEvent(0, 0)))
}
function fireWindowResize() {
   act(() => { fireEvent(window, new Event('resize')) })
}
function resizeBox(engine: Engine, width: number, height: number) {
   engine.bounds.box.width = width
   engine.bounds.box.height = height
   fireWindowResize()
}

// ###########
// # GESTURES #
// ###########

describe('useDraggableWindow gestures', () => {
   it('emits on each move tick and drops a tick that changes nothing', () => {
      const engine = mountEngine()
      startMove(engine, 150, 150)
      moveTo(engine, 200, 220)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 170, left: 150, width: 300, height: 200 })
      moveTo(engine, 200, 220)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      moveTo(engine, -500, -500)
      expect(engine.result.current.position).toEqual({ top: 10, left: 10 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(2)
      // Still pressed against the same wall: nothing new to report.
      moveTo(engine, -600, -600)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(2)
      endMove(engine)
      expect(engine.result.current.isInteracting).toBe(false)
   })

   it('emits on each resize tick and drops a tick that changes nothing', () => {
      const engine = mountEngine()
      startResize(engine, 400, 300)
      expect(engine.result.current.isInteracting).toBe(true)
      resizeTo(engine, 450, 330)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 100, left: 100, width: 350, height: 230 })
      resizeTo(engine, 450, 330)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      resizeTo(engine, 0, 0)
      expect(engine.result.current.size).toEqual({ width: 100, height: 100 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(2)
      resizeTo(engine, -50, -50)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(2)
      endResize(engine)
      expect(engine.result.current.isInteracting).toBe(false)
   })

   it('ignores a move and a resize while disabled', () => {
      const engine = mountEngine({ disabled: true })
      startMove(engine, 150, 150)
      moveTo(engine, 300, 300)
      startResize(engine, 400, 300)
      resizeTo(engine, 500, 400)
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
      expect(engine.result.current.isInteracting).toBe(false)
   })
})

// ############
// # CONTROLLED #
// ############

describe('useDraggableWindow controlled axes', () => {
   it('emits a controlled position without moving until the prop changes', () => {
      const engine = mountEngine({ position: { top: 100, left: 100 } })
      startMove(engine, 150, 150)
      moveTo(engine, 250, 250)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toMatchObject({ top: 200, left: 200 })
      expect(engine.result.current.position).toEqual({ top: 100, left: 100 })
      engine.rerender({ position: { top: 200, left: 200 } })
      expect(engine.result.current.position).toEqual({ top: 200, left: 200 })
   })

   it('emits a controlled size without resizing until the prop changes', () => {
      const engine = mountEngine({ size: { width: 300, height: 200 } })
      startResize(engine, 400, 300)
      resizeTo(engine, 500, 400)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toMatchObject({ width: 400, height: 300 })
      expect(engine.result.current.size).toEqual({ width: 300, height: 200 })
      engine.rerender({ size: { width: 400, height: 300 } })
      expect(engine.result.current.size).toEqual({ width: 400, height: 300 })
   })

   it('keeps a released size at its last controlled value', () => {
      const engine = mountEngine({ size: { width: 500, height: 400 } })
      engine.rerender({ size: { width: 600, height: 450 } })
      engine.rerender({})
      expect(engine.result.current.size).toEqual({ width: 600, height: 450 })
      expect(engine.result.current.position).toEqual(INITIAL_POSITION)
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
   })

   it('keeps a released position at its last controlled value', () => {
      const engine = mountEngine({ position: { top: 300, left: 400 } })
      engine.rerender({ position: { top: 200, left: 250 } })
      engine.rerender({})
      expect(engine.result.current.position).toEqual({ top: 200, left: 250 })
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
   })

   it('keeps the other axis controlled when one is released', () => {
      const position = { top: 200, left: 250 }
      const engine = mountEngine({ position, size: { width: 500, height: 400 } })
      engine.rerender({ position })
      startMove(engine, 300, 300)
      moveTo(engine, 350, 350)
      endMove(engine)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 250, left: 300, width: 500, height: 400 })
      expect(engine.result.current.position).toEqual(position)
      expect(engine.result.current.size).toEqual({ width: 500, height: 400 })
   })

   it('renders once per update for new inline objects with equal values', () => {
      const inline = (): ProbeProps => ({ position: { top: 200, left: 250 }, size: { width: 500, height: 400 } })
      const engine = mountEngine(inline())
      engine.onRender.mockClear()
      engine.rerender(inline())
      engine.rerender(inline())
      engine.rerender(inline())
      expect(engine.onRender).toHaveBeenCalledTimes(3)
      // A changed value settles in a single extra pass.
      engine.rerender({ ...inline(), size: { width: 510, height: 400 } })
      expect(engine.onRender).toHaveBeenCalledTimes(5)
   })

   it('settles on a controlled NaN instead of re-rendering forever', () => {
      const engine = mountEngine({ position: { top: NaN, left: NaN }, size: { width: NaN, height: NaN } })
      expect(engine.result.current.size).toEqual({ width: NaN, height: NaN })
   })

   it('emits a first tick that lands on the last emitted geometry after the consumer reset the position', () => {
      const engine = mountEngine({ position: { top: 100, left: 100 } })
      startMove(engine, 150, 150)
      moveTo(engine, 250, 250)
      engine.rerender({ position: { top: 200, left: 200 } })
      endMove(engine)
      engine.rerender({ position: { top: 100, left: 100 } })
      engine.onGeometryChange.mockClear()
      startMove(engine, 150, 150)
      moveTo(engine, 250, 250)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toMatchObject({ top: 200, left: 200 })
   })

   it('emits a first tick that lands on the last emitted geometry after the consumer reset the size', () => {
      const engine = mountEngine({ size: { width: 300, height: 200 } })
      startResize(engine, 400, 300)
      resizeTo(engine, 500, 400)
      engine.rerender({ size: { width: 400, height: 300 } })
      endResize(engine)
      engine.rerender({ size: { width: 300, height: 200 } })
      engine.onGeometryChange.mockClear()
      startResize(engine, 400, 300)
      resizeTo(engine, 500, 400)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toMatchObject({ width: 400, height: 300 })
   })

   it('starts a gesture after release from the kept values', () => {
      const engine = mountEngine({ position: { top: 200, left: 250 }, size: { width: 500, height: 400 } })
      engine.rerender({})
      startMove(engine, 300, 300)
      moveTo(engine, 310, 320)
      endMove(engine)
      expect(engine.result.current.position).toEqual({ top: 220, left: 260 })
      startResize(engine, 760, 620)
      resizeTo(engine, 780, 630)
      endResize(engine)
      expect(engine.result.current.size).toEqual({ width: 520, height: 410 })
      expect(engine.onGeometryChange).toHaveBeenLastCalledWith({ top: 220, left: 260, width: 520, height: 410 }, expect.anything())
   })

   it('keeps released values under StrictMode', () => {
      const engine = mountEngine({ position: { top: 300, left: 400 }, size: { width: 500, height: 400 } }, makeBounds(), StrictMode)
      engine.rerender({ position: { top: 200, left: 250 }, size: { width: 600, height: 450 } })
      engine.rerender({})
      expect(engine.result.current.position).toEqual({ top: 200, left: 250 })
      expect(engine.result.current.size).toEqual({ width: 600, height: 450 })
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
   })
})

// ############
// # RE-CLAMPS #
// ############

describe('useDraggableWindow re-clamps', () => {
   it('pulls an uncontrolled position back inside on a window resize and leaves the size alone when it fits', () => {
      const engine = mountEngine({}, makeBounds())
      act(() => engine.result.current.setPosition({ top: 500, left: 600 }))
      engine.onGeometryChange.mockClear()
      engine.bounds.box.width = 700
      engine.bounds.box.height = 600
      fireWindowResize()
      expect(engine.result.current.position).toEqual({ top: 390, left: 390 })
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 390, left: 390, width: 300, height: 200 })
   })

   it('shrinks a size larger than the box, pinning the position to the margin', () => {
      const engine = mountEngine()
      resizeBox(engine, 200, 150)
      expect(engine.result.current.size).toEqual({ width: 180, height: 130 })
      expect(engine.result.current.position).toEqual({ top: 10, left: 10 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 10, left: 10, width: 180, height: 130 })
   })

   it('slides the window to the margin before it shrinks', () => {
      const engine = mountEngine()
      resizeBox(engine, 320, 800)
      expect(engine.result.current.position).toEqual({ top: 100, left: 10 })
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      resizeBox(engine, 319, 800)
      expect(engine.result.current.position).toEqual({ top: 100, left: 10 })
      expect(engine.result.current.size).toEqual({ width: 299, height: 200 })
   })

   it('stops at minSize in a smaller box', () => {
      const engine = mountEngine()
      resizeBox(engine, 60, 50)
      expect(engine.result.current.size).toEqual({ width: 100, height: 100 })
      expect(engine.result.current.position).toEqual({ top: 10, left: 10 })
   })

   it('does not grow a shrunk window back', () => {
      const engine = mountEngine()
      resizeBox(engine, 200, 150)
      resizeBox(engine, 1000, 800)
      expect(engine.result.current.size).toEqual({ width: 180, height: 130 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
   })

   it('emits the fitted size once for a controlled size without applying it', () => {
      const size = { width: 300, height: 200 }
      const engine = mountEngine({ size })
      resizeBox(engine, 200, 150)
      expect(engine.result.current.size).toEqual(size)
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 10, left: 10, width: 180, height: 130 })
      engine.rerender({ size: { width: 180, height: 130 } })
      expect(engine.result.current.size).toEqual({ width: 180, height: 130 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
   })

   it('keeps the size while disabled and fits it once re-enabled', () => {
      const engine = mountEngine({ disabled: true })
      resizeBox(engine, 200, 150)
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      engine.onGeometryChange.mockClear()
      engine.rerender({ disabled: false })
      expect(engine.result.current.size).toEqual({ width: 180, height: 130 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
   })

   it('does not re-clamp at mount under StrictMode', () => {
      const engine = mountEngine({}, makeBounds(200, 150), StrictMode)
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      expect(engine.result.current.position).toEqual(INITIAL_POSITION)
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
   })

   it('keeps the size in a box with no extent', () => {
      const engine = mountEngine({ boundsVersion: 0 })
      engine.bounds.box.width = 0
      engine.bounds.box.height = 0
      engine.rerender({ boundsVersion: 1 })
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
   })

   it('keeps the size when shrinkToBounds is false', () => {
      const engine = mountEngine({ shrinkToBounds: false })
      resizeBox(engine, 200, 150)
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      expect(engine.result.current.position).toEqual({ top: 10, left: 10 })
   })

   it('settles after one re-clamp', () => {
      const engine = mountEngine()
      engine.onRender.mockClear()
      resizeBox(engine, 200, 150)
      // The resize signal, then the fitted geometry.
      expect(engine.onRender).toHaveBeenCalledTimes(2)
   })

   it('never calls a custom getBounds during render', () => {
      let rendering = false
      const getBounds = vi.fn((): Bounds => {
         expect(rendering).toBe(false)
         return { top: 0, left: 0, width: 200, height: 150 }
      })
      const view = renderHook(() => {
         rendering = true
         const engine = useDraggableWindow({
            initialPosition: INITIAL_POSITION, initialSize: INITIAL_SIZE, minSize: { width: 100, height: 100 },
            maxSize: { width: 900, height: 700 }, margin: 10, disabled: false, getBounds, boundsVersion: 0,
         })
         rendering = false
         return engine
      })
      expect(getBounds).toHaveBeenCalled()
      expect(view.result.current.size).toEqual({ width: 180, height: 130 })
   })

   it('emits a controlled position on a window resize without applying it', () => {
      const engine = mountEngine({ position: { top: 500, left: 600 } }, makeBounds())
      engine.bounds.box.width = 700
      engine.bounds.box.height = 600
      fireWindowResize()
      expect(engine.result.current.position).toEqual({ top: 500, left: 600 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 390, left: 390, width: 300, height: 200 })
   })

   it('emits nothing on a window resize that leaves the window inside', () => {
      const engine = mountEngine()
      fireWindowResize()
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
   })

   it('re-clamps when boundsVersion changes', () => {
      const engine = mountEngine({ boundsVersion: 0 }, makeBounds())
      expect(engine.onGeometryChange).not.toHaveBeenCalled()
      engine.bounds.box.width = 350
      engine.bounds.box.height = 300
      engine.rerender({ boundsVersion: 1 })
      expect(engine.result.current.position).toEqual({ top: 90, left: 40 })
      expect(engine.onGeometryChange).toHaveBeenCalledTimes(1)
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 90, left: 40, width: 300, height: 200 })
   })

   it('emits nothing at mount for an in-bounds window, with or without boundsVersion', () => {
      expect(mountEngine().onGeometryChange).not.toHaveBeenCalled()
      expect(mountEngine({ boundsVersion: 0 }).onGeometryChange).not.toHaveBeenCalled()
   })
})
