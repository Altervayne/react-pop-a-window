// @vitest-environment jsdom

// -- React Imports --
import { createRef } from 'react'

// -- Test Imports --
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'

// -- Unit Under Test --
import { PopAWindow } from './PopAWindow'

// jsdom's default innerWidth (1024) is above the sheet breakpoint, so the window renders in floating mode.

afterEach(cleanup)

function pressEscape(): boolean {
   // fireEvent returns false when a listener called preventDefault.
   return !fireEvent.keyDown(document, { key: 'Escape' })
}

describe('PopAWindow Escape', () => {
   it('closes a lone window and marks the event handled', () => {
      const onClose = vi.fn()
      render(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={onClose}>body</PopAWindow>)
      const defaultPrevented = pressEscape()
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(defaultPrevented).toBe(true)
   })

   it('closes every open window with one press', () => {
      const closeA = vi.fn()
      const closeB = vi.fn()
      render(
         <>
            <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={closeA}>a</PopAWindow>
            <PopAWindow title="B" initialPosition={{ top: 0, left: 0 }} onClose={closeB}>b</PopAWindow>
         </>,
      )
      pressEscape()
      expect(closeA).toHaveBeenCalledTimes(1)
      expect(closeB).toHaveBeenCalledTimes(1)
   })

   it('ignores Escape when escapeCloses is false', () => {
      const onClose = vi.fn()
      render(
         <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} escapeCloses={false} onClose={onClose}>
            body
         </PopAWindow>,
      )
      const defaultPrevented = pressEscape()
      expect(onClose).not.toHaveBeenCalled()
      expect(defaultPrevented).toBe(false)
   })

   it('ignores other keys', () => {
      const onClose = vi.fn()
      render(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={onClose}>body</PopAWindow>)
      fireEvent.keyDown(document, { key: 'Enter' })
      expect(onClose).not.toHaveBeenCalled()
   })
})

describe('PopAWindow root attributes', () => {
   it('renders a non-modal dialog labelled by its title, focusable programmatically', () => {
      render(<PopAWindow title="Settings" initialPosition={{ top: 0, left: 0 }} onClose={() => {}}>body</PopAWindow>)
      const root = screen.getByRole('dialog')
      expect(root.getAttribute('aria-modal')).toBe('false')
      expect(root.getAttribute('aria-label')).toBe('Settings')
      expect(root.tabIndex).toBe(-1)
   })

   it('renders the resize grip by default', () => {
      render(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={() => {}}>body</PopAWindow>)
      expect(screen.getByRole('separator')).not.toBeNull()
   })
})

describe('PopAWindow resizable', () => {
   const base = { title: 'A', initialPosition: { top: 0, left: 0 }, onClose: () => {} }

   it('renders no grip when resizable is false', () => {
      render(<PopAWindow {...base} resizable={false}>body</PopAWindow>)
      expect(screen.queryByRole('separator')).toBeNull()
   })

   it('keeps the exact initialSize, unclamped, when not resizable', () => {
      render(<PopAWindow {...base} resizable={false} initialSize={{ width: 200, height: 150 }}>body</PopAWindow>)
      const root = screen.getByRole('dialog')
      expect(root.style.width).toBe('200px')
      expect(root.style.height).toBe('150px')
   })

   it('still applies a controlled size change when not resizable', () => {
      const { rerender } = render(
         <PopAWindow {...base} resizable={false} size={{ width: 400, height: 300 }}>body</PopAWindow>,
      )
      rerender(<PopAWindow {...base} resizable={false} size={{ width: 500, height: 350 }}>body</PopAWindow>)
      const root = screen.getByRole('dialog')
      expect(root.style.width).toBe('500px')
      expect(root.style.height).toBe('350px')
   })
})

describe('PopAWindow rootProps and ref', () => {
   const base = { title: 'A', initialPosition: { top: 0, left: 0 }, onClose: () => {} }

   it('puts an id and a data attribute on the root', () => {
      render(<PopAWindow {...base} rootProps={{ id: 'win-1', 'data-testid': 'root-x', 'data-kind': 'note' }}>body</PopAWindow>)
      const root = screen.getByRole('dialog')
      expect(root.id).toBe('win-1')
      expect(root.getAttribute('data-kind')).toBe('note')
   })

   it('forwards an object ref to the root div', () => {
      const ref = createRef<HTMLDivElement>()
      render(<PopAWindow {...base} ref={ref}>body</PopAWindow>)
      expect(ref.current).toBe(screen.getByRole('dialog'))
   })

   it('forwards a callback ref and clears it on unmount', () => {
      const ref = vi.fn()
      const { unmount } = render(<PopAWindow {...base} ref={ref}>body</PopAWindow>)
      expect(ref).toHaveBeenCalledWith(screen.getByRole('dialog'))
      unmount()
      expect(ref).toHaveBeenLastCalledWith(null)
   })

   it('keeps displayName', () => {
      expect(PopAWindow.displayName).toBe('PopAWindow')
   })

   it('cannot be overridden on role, aria-modal, aria-label, or tabIndex', () => {
      render(
         <PopAWindow
            {...base}
            rootProps={{ role: 'alert', 'aria-modal': true, 'aria-label': 'Other', tabIndex: 0 }}
         >
            body
         </PopAWindow>,
      )
      const root = screen.getByRole('dialog')
      expect(root.getAttribute('aria-modal')).toBe('false')
      expect(root.getAttribute('aria-label')).toBe('A')
      expect(root.tabIndex).toBe(-1)
   })

   it('runs the consumer onContextMenu and still stops propagation', () => {
      const consumer = vi.fn()
      const onParent = vi.fn()
      render(
         <div onContextMenu={onParent}>
            <PopAWindow {...base} stopContextMenuPropagation rootProps={{ onContextMenu: consumer }}>body</PopAWindow>
         </div>,
      )
      fireEvent.contextMenu(screen.getByRole('dialog'))
      expect(consumer).toHaveBeenCalledTimes(1)
      expect(onParent).not.toHaveBeenCalled()
   })

   it('runs the consumer onKeyDown', () => {
      const onKeyDown = vi.fn()
      render(<PopAWindow {...base} rootProps={{ onKeyDown }}>body</PopAWindow>)
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
   })

   it('focuses the root on open and restores focus on close with a forwarded ref', () => {
      const opener = document.createElement('button')
      document.body.appendChild(opener)
      opener.focus()
      const ref = createRef<HTMLDivElement>()
      const { unmount } = render(<PopAWindow {...base} ref={ref}>body</PopAWindow>)
      expect(document.activeElement).toBe(ref.current)
      unmount()
      expect(document.activeElement).toBe(opener)
      opener.remove()
   })
})

describe('PopAWindow context menu', () => {
   function renderUnderParent(stop: boolean, onParentContextMenu: () => void) {
      render(
         <div onContextMenu={onParentContextMenu}>
            <PopAWindow
               title="A"
               initialPosition={{ top: 0, left: 0 }}
               stopContextMenuPropagation={stop}
               onClose={() => {}}
            >
               body
            </PopAWindow>
         </div>,
      )
   }

   it('does not reach a React parent when stopContextMenuPropagation is on', () => {
      const onParentContextMenu = vi.fn()
      renderUnderParent(true, onParentContextMenu)
      fireEvent.contextMenu(screen.getByRole('dialog'))
      expect(onParentContextMenu).not.toHaveBeenCalled()
   })

   it('reaches a React parent through the portal by default', () => {
      const onParentContextMenu = vi.fn()
      renderUnderParent(false, onParentContextMenu)
      fireEvent.contextMenu(screen.getByRole('dialog'))
      expect(onParentContextMenu).toHaveBeenCalledTimes(1)
   })
})
