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
   it('pulls an uncontrolled position back inside on a window resize and leaves the size alone', () => {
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

   it('keeps a size larger than the box, pinning the position to the margin', () => {
      // P6 flips the size half: the window shrinks toward the box.
      const engine = mountEngine({}, makeBounds())
      engine.bounds.box.width = 200
      engine.bounds.box.height = 150
      fireWindowResize()
      expect(engine.result.current.size).toEqual(INITIAL_SIZE)
      expect(engine.result.current.position).toEqual({ top: 10, left: 10 })
      expect(engine.onGeometryChange.mock.calls[0][0]).toEqual({ top: 10, left: 10, width: 300, height: 200 })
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
