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

describe('PopAWindow keyboard resize', () => {
   const SIZE = { width: 400, height: 300 }

   function setup(props: Partial<React.ComponentProps<typeof PopAWindow>> = {}) {
      const onGeometryChange = vi.fn()
      const result = mountWindow({ initialSize: SIZE, onGeometryChange, ...props })
      return { ...result, grip: result.grip as HTMLElement, onGeometryChange }
   }
   const lastSize = (fn: ReturnType<typeof vi.fn>) => {
      const g = fn.mock.calls[fn.mock.calls.length - 1][0]
      return { width: g.width, height: g.height }
   }

   it('resizes by 10 per arrow, and by 50 with Shift', () => {
      const { grip, onGeometryChange } = setup()
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      expect(lastSize(onGeometryChange)).toEqual({ width: 410, height: 300 })
      fireEvent.keyDown(grip, { key: 'ArrowDown' })
      expect(lastSize(onGeometryChange)).toEqual({ width: 410, height: 310 })
      fireEvent.keyDown(grip, { key: 'ArrowLeft' })
      expect(lastSize(onGeometryChange)).toEqual({ width: 400, height: 310 })
      fireEvent.keyDown(grip, { key: 'ArrowUp' })
      expect(lastSize(onGeometryChange)).toEqual({ width: 400, height: 300 })
      fireEvent.keyDown(grip, { key: 'ArrowRight', shiftKey: true })
      expect(lastSize(onGeometryChange)).toEqual({ width: 450, height: 300 })
   })

   it('stops at minSize, maxSize, and the box edge', () => {
      const min = setup({ minSize: { width: 395, height: 295 } })
      fireEvent.keyDown(min.grip, { key: 'ArrowLeft', shiftKey: true })
      expect(lastSize(min.onGeometryChange)).toEqual({ width: 395, height: 300 })
      cleanup()
      const max = setup({ maxSize: { width: 405, height: 400 } })
      fireEvent.keyDown(max.grip, { key: 'ArrowRight', shiftKey: true })
      expect(lastSize(max.onGeometryChange)).toEqual({ width: 405, height: 300 })
      cleanup()
      const edge = setup({ initialPosition: { top: 50, left: window.innerWidth - 400 - 12 }, maxSize: { width: 900, height: 900 } })
      fireEvent.keyDown(edge.grip, { key: 'ArrowRight' })
      expect(edge.onGeometryChange).not.toHaveBeenCalled()
   })

   it('emits per press of a hold and commits once on keyup', () => {
      const { grip, onGeometryChange, onGeometryCommit } = setup()
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      fireEvent.keyDown(grip, { key: 'ArrowRight', repeat: true })
      fireEvent.keyDown(grip, { key: 'ArrowRight', repeat: true })
      expect(onGeometryChange).toHaveBeenCalledTimes(3)
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
      fireEvent.keyUp(grip, { key: 'ArrowRight' })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).toEqual({ top: 50, left: 50, width: 430, height: 300 })
   })

   it('ends a hold on blur', () => {
      const { grip, onGeometryCommit } = setup()
      fireEvent.keyDown(grip, { key: 'ArrowDown' })
      fireEvent.blur(grip)
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0].height).toBe(310)
   })

   it('commits nothing for a press at the limit', () => {
      const { grip, onGeometryChange, onGeometryCommit } = setup({ minSize: SIZE })
      fireEvent.keyDown(grip, { key: 'ArrowLeft' })
      fireEvent.keyUp(grip, { key: 'ArrowLeft' })
      expect(onGeometryChange).not.toHaveBeenCalled()
      expect(onGeometryCommit).toHaveBeenCalledTimes(1)
   })

   it('ignores Ctrl, Alt, and Meta presses', () => {
      const { grip, onGeometryChange } = setup()
      for (const mod of ['ctrlKey', 'altKey', 'metaKey']) fireEvent.keyDown(grip, { key: 'ArrowRight', [mod]: true })
      expect(onGeometryChange).not.toHaveBeenCalled()
   })

   it('does not let a handled arrow reach a React parent', () => {
      const onParentKey = vi.fn()
      const onGeometryCommit = vi.fn()
      render(
         <div onKeyDown={onParentKey}>
            <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} initialSize={SIZE} onGeometryCommit={onGeometryCommit} onClose={() => {}}>body</PopAWindow>
         </div>,
      )
      const grip = screen.getByRole('separator')
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      expect(onParentKey).not.toHaveBeenCalled()
      fireEvent.keyDown(grip, { key: 'a' })
      expect(onParentKey).toHaveBeenCalledTimes(1)
   })

   it('only emits for a controlled size', () => {
      const { grip, root, onGeometryChange } = setup({ size: SIZE })
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      expect(lastSize(onGeometryChange)).toEqual({ width: 410, height: 300 })
      expect(root.style.width).toBe('400px')
   })

   it('exposes the value attributes and a tab stop on the grip', () => {
      const { grip } = setup({ minSize: { width: 300, height: 200 }, maxSize: { width: 800, height: 700 } })
      expect(grip.getAttribute('tabindex')).toBe('0')
      expect(grip.getAttribute('aria-valuenow')).toBe('400')
      expect(grip.getAttribute('aria-valuemin')).toBe('300')
      expect(grip.getAttribute('aria-valuemax')).toBe('800')
      expect(grip.getAttribute('aria-valuetext')).toBe('400 x 300')
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      expect(grip.getAttribute('aria-valuetext')).toBe('410 x 300')
   })

   it('renders no tabIndex, value attributes, or key handling when keyboardResize is false', () => {
      const { grip, onGeometryChange } = setup({ keyboardResize: false })
      expect(grip.hasAttribute('tabindex')).toBe(false)
      expect(grip.hasAttribute('aria-valuenow')).toBe(false)
      expect(grip.hasAttribute('aria-valuetext')).toBe(false)
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      expect(onGeometryChange).not.toHaveBeenCalled()
   })

   it('renders no grip when not resizable', () => {
      expect(mountWindow({ resizable: false }).grip).toBeNull()
   })

   it('renders no grip in sheet mode', () => {
      window.innerWidth = 500
      expect(mountWindow().grip).toBeNull()
   })

   it('survives StrictMode', () => {
      const onGeometryCommit = vi.fn()
      render(
         <StrictMode>
            <PopAWindow title="W" initialPosition={{ top: 50, left: 50 }} initialSize={SIZE} onGeometryCommit={onGeometryCommit} onClose={() => {}}>body</PopAWindow>
         </StrictMode>,
      )
      const grip = screen.getByRole('separator')
      fireEvent.keyDown(grip, { key: 'ArrowRight' })
      fireEvent.keyUp(grip, { key: 'ArrowRight' })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
   })
})
