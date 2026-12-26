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
   it('renders an initialSize wider than the viewport as given', () => {
      // P6 flips this: the window is fitted to the box at mount.
      window.innerWidth = 700
      const { root, onGeometryCommit } = mountWindow({ initialSize: { width: 900, height: 300 } })
      expect(root.style.width).toBe('900px')
      expect(onGeometryCommit.mock.calls[0][0]).toMatchObject({ width: 900 })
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
