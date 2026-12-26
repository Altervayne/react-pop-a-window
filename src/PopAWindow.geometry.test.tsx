// @vitest-environment jsdom

// -- Test Imports --
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { StrictMode } from 'react'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'

// -- Unit Under Test --
import { PopAWindow } from './PopAWindow'

const ORIGINAL_WIDTH = window.innerWidth

// jsdom ships no pointer capture; the engine calls all three on the pressed element.
beforeEach(() => {
   Element.prototype.setPointerCapture = vi.fn()
   Element.prototype.releasePointerCapture = vi.fn()
   Element.prototype.hasPointerCapture = vi.fn(() => true)
})

afterEach(() => {
   cleanup()
   window.innerWidth = ORIGINAL_WIDTH
})

function resizeViewport(width: number) {
   act(() => {
      window.innerWidth = width
      fireEvent(window, new Event('resize'))
   })
}

function mountWindow(props: Partial<React.ComponentProps<typeof PopAWindow>> = {}) {
   const onGeometryCommit = vi.fn()
   render(
      <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} onGeometryCommit={onGeometryCommit} onClose={() => {}} {...props}>
         body
      </PopAWindow>,
   )
   const root = screen.getByRole('dialog', { name: 'W' })
   const titleBar = root.querySelector('.paw-window-titlebar') as HTMLElement
   const grip = root.querySelector('.paw-window-resize') as HTMLElement | null
   return { root, titleBar, grip, onGeometryCommit }
}

describe('PopAWindow onGeometryCommit', () => {
   it('fires once on mount with the geometry and its corners', () => {
      const { onGeometryCommit } = mountWindow({ initialSize: { width: 400, height: 300 } })
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
      const [geometry, corners] = onGeometryCommit.mock.calls[0]
      expect(geometry).toEqual({ top: 50, left: 50, width: 400, height: 300 })
      expect(corners).toBeDefined()
   })

   it('fires again after a drag that moved the window', () => {
      const { titleBar, onGeometryCommit } = mountWindow({ initialSize: { width: 400, height: 300 } })
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerMove(titleBar, { clientX: 160, clientY: 120, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 160, clientY: 120, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).toEqual({ top: 100, left: 110, width: 400, height: 300 })
   })

   it('fires again after a resize', () => {
      const { grip, onGeometryCommit } = mountWindow({ initialSize: { width: 400, height: 300 } })
      fireEvent.pointerDown(grip as HTMLElement, { clientX: 450, clientY: 350, pointerId: 1 })
      fireEvent.pointerMove(grip as HTMLElement, { clientX: 500, clientY: 380, pointerId: 1 })
      fireEvent.pointerUp(grip as HTMLElement, { clientX: 500, clientY: 380, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).toEqual({ top: 50, left: 50, width: 450, height: 330 })
   })

   it('does not fire on a title-bar click that moved nothing', () => {
      const { titleBar, onGeometryCommit } = mountWindow({ initialSize: { width: 400, height: 300 } })
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
   })

   it('does not fire when a drag returns to its start', () => {
      const { titleBar, onGeometryCommit } = mountWindow({ initialSize: { width: 400, height: 300 } })
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerMove(titleBar, { clientX: 160, clientY: 120, pointerId: 1 })
      fireEvent.pointerMove(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
   })

   it('fires once on a click after a re-clamp moved the window', () => {
      const { titleBar, onGeometryCommit } = mountWindow({ initialPosition: { top: 50, left: 500 }, initialSize: { width: 400, height: 300 } })
      act(() => {
         window.innerWidth = 800
         fireEvent(window, new Event('resize'))
      })
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).not.toEqual(onGeometryCommit.mock.calls[0][0])
   })

   it('fires once on a click after the consumer changed a controlled position', () => {
      const onGeometryCommit = vi.fn()
      const ui = (left: number) => (
         <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} position={{ top: 50, left }} initialSize={{ width: 400, height: 300 }} onGeometryCommit={onGeometryCommit} onClose={() => {}}>
            body
         </PopAWindow>
      )
      const { rerender } = render(ui(50))
      rerender(ui(200))
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
      const titleBar = screen.getByRole('dialog', { name: 'W' }).querySelector('.paw-window-titlebar') as HTMLElement
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).toMatchObject({ left: 200 })
   })

   it('does not call a callback added after mount on a no-op click', () => {
      const onGeometryCommit = vi.fn()
      const ui = (cb?: typeof onGeometryCommit) => (
         <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} initialSize={{ width: 400, height: 300 }} onGeometryCommit={cb} onClose={() => {}}>
            body
         </PopAWindow>
      )
      const { rerender } = render(ui())
      rerender(ui(onGeometryCommit))
      const titleBar = screen.getByRole('dialog', { name: 'W' }).querySelector('.paw-window-titlebar') as HTMLElement
      fireEvent.pointerDown(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 100, clientY: 70, pointerId: 1 })
      expect(onGeometryCommit).not.toHaveBeenCalled()
   })

   it('calls once on mount under StrictMode', () => {
      const onGeometryCommit = vi.fn()
      render(
         <StrictMode>
            <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} onGeometryCommit={onGeometryCommit} onClose={() => {}}>
               body
            </PopAWindow>
         </StrictMode>,
      )
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
   })
})

describe('PopAWindow sizing against the viewport', () => {
   it('fits an initialSize wider than the viewport at mount and commits the fitted geometry', () => {
      window.innerWidth = 700
      const { root, onGeometryCommit } = mountWindow({ initialSize: { width: 900, height: 300 } })
      expect(root.style.width).toBe('676px')
      expect(root.style.left).toBe('12px')
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
      expect(onGeometryCommit.mock.calls[0][0]).toEqual({ top: 50, left: 12, width: 676, height: 300 })
   })

   it('leaves an out-of-bounds initialPosition alone when the size fits', () => {
      const { root } = mountWindow({ initialPosition: { top: 50, left: 5000 }, initialSize: { width: 400, height: 300 } })
      expect(root.style.left).toBe('5000px')
   })

   it('leaves a controlled size wider than the viewport as given', () => {
      window.innerWidth = 700
      const onGeometryChange = vi.fn()
      const { root } = mountWindow({ size: { width: 900, height: 300 }, onGeometryChange })
      expect(root.style.width).toBe('900px')
      expect(onGeometryChange).not.toHaveBeenCalled()
   })

   it('keeps the size of a window that is not resizable, at mount and on a resize', () => {
      window.innerWidth = 700
      const { root } = mountWindow({ initialSize: { width: 900, height: 300 }, resizable: false })
      expect(root.style.width).toBe('900px')
      resizeViewport(680)
      expect(root.style.width).toBe('900px')
   })

   it('restores the full size after a resize into the sheet and back', () => {
      window.innerWidth = 1400
      const { root } = mountWindow({ initialSize: { width: 900, height: 300 } })
      resizeViewport(500)
      expect(root.classList.contains('paw-window-sheet')).toBe(true)
      resizeViewport(1400)
      expect(root.classList.contains('paw-window-sheet')).toBe(false)
      expect(root.style.width).toBe('900px')
   })

   it('fits a window mounted as a sheet once it leaves the sheet', () => {
      window.innerWidth = 500
      const { root } = mountWindow({ initialSize: { width: 900, height: 300 } })
      resizeViewport(800)
      expect(root.style.width).toBe('776px')
   })

   it('sets the sheet class and renders no inline size below the breakpoint', () => {
      window.innerWidth = 500
      const { root, grip } = mountWindow({ initialSize: { width: 400, height: 300 } })
      expect(root.classList.contains('paw-window-sheet')).toBe(true)
      expect(root.style.width).toBe('')
      expect(root.style.height).toBe('')
      expect(grip).toBeNull()
   })
})
