// @vitest-environment jsdom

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
