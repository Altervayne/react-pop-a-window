// @vitest-environment jsdom

// -- React Imports --
import { StrictMode, createRef } from 'react'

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

   it('closes only the window the key lands in', () => {
      const closeA = vi.fn()
      const closeB = vi.fn()
      render(
         <>
            <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={closeA}>a</PopAWindow>
            <PopAWindow title="B" initialPosition={{ top: 0, left: 0 }} onClose={closeB}>b</PopAWindow>
         </>,
      )
      fireEvent.keyDown(screen.getByRole('dialog', { name: 'B' }), { key: 'Escape' })
      expect(closeA).not.toHaveBeenCalled()
      expect(closeB).toHaveBeenCalledTimes(1)
   })

   it('closes the last-activated window when focus is on the body', () => {
      const closeA = vi.fn()
      const closeB = vi.fn()
      render(
         <>
            <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={closeA}>a</PopAWindow>
            <PopAWindow title="B" initialPosition={{ top: 0, left: 0 }} onClose={closeB}>b</PopAWindow>
         </>,
      )
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'A' }))
      ;(document.activeElement as HTMLElement).blur()
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(closeA).toHaveBeenCalledTimes(1)
      expect(closeB).not.toHaveBeenCalled()
   })

   it('closes the editor, not the escapeCloses={false} panel, when focus is in a textarea outside both', () => {
      const closeEditor = vi.fn()
      const closePanel = vi.fn()
      render(
         <>
            <textarea aria-label="document" />
            <PopAWindow title="Editor" focusOnOpen={false} initialPosition={{ top: 0, left: 0 }} onClose={closeEditor}>e</PopAWindow>
            <PopAWindow title="Panel" escapeCloses={false} initialPosition={{ top: 0, left: 0 }} onClose={closePanel}>p</PopAWindow>
         </>,
      )
      const textarea = screen.getByLabelText('document')
      textarea.focus()
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'Editor' }))
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'Panel' }))
      textarea.focus()
      fireEvent.keyDown(textarea, { key: 'Escape' })
      expect(closeEditor).toHaveBeenCalledTimes(1)
      expect(closePanel).not.toHaveBeenCalled()
   })

   it("closes an 'always' window alongside the focused one", () => {
      const closeA = vi.fn()
      const closeB = vi.fn()
      render(
         <>
            <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} escapeCloses="always" onClose={closeA}>a</PopAWindow>
            <PopAWindow title="B" initialPosition={{ top: 0, left: 0 }} onClose={closeB}>b</PopAWindow>
         </>,
      )
      fireEvent.keyDown(screen.getByRole('dialog', { name: 'B' }), { key: 'Escape' })
      expect(closeA).toHaveBeenCalledTimes(1)
      expect(closeB).toHaveBeenCalledTimes(1)
   })

   it("closes an 'inside' window only for an Escape inside it", () => {
      const onClose = vi.fn()
      render(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} escapeCloses="inside" onClose={onClose}>a</PopAWindow>)
      pressEscape()
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
      expect(onClose).toHaveBeenCalledTimes(1)
   })

   it('does not close when an inner handler already prevented the default', () => {
      const onClose = vi.fn()
      render(
         <PopAWindow
            title="A"
            initialPosition={{ top: 0, left: 0 }}
            rootProps={{ onKeyDown: event => event.preventDefault() }}
            onClose={onClose}
         >
            body
         </PopAWindow>,
      )
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
   })

   it('reads the latest onClose without re-registering', () => {
      const first = vi.fn()
      const second = vi.fn()
      const { rerender } = render(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={first}>body</PopAWindow>)
      rerender(<PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={second}>body</PopAWindow>)
      pressEscape()
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
   })

   it('still closes a lone window under StrictMode', () => {
      const onClose = vi.fn()
      render(
         <StrictMode>
            <PopAWindow title="A" initialPosition={{ top: 0, left: 0 }} onClose={onClose}>body</PopAWindow>
         </StrictMode>,
      )
      pressEscape()
      expect(onClose).toHaveBeenCalledTimes(1)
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

describe('PopAWindow stopPointerPropagation', () => {
   const PRESSES = [
      ['pointerDown', 'onPointerDown'],
      ['mouseDown', 'onMouseDown'],
      ['click', 'onClick'],
      ['doubleClick', 'onDoubleClick'],
   ] as const
   const PASSING = [
      ['pointerMove', 'onPointerMove'],
      ['pointerUp', 'onPointerUp'],
   ] as const

   function renderUnderParent(stop: boolean | undefined, extra: Partial<React.ComponentProps<typeof PopAWindow>> = {}) {
      const parent = {
         onPointerDown: vi.fn(), onMouseDown: vi.fn(), onClick: vi.fn(),
         onDoubleClick: vi.fn(), onPointerMove: vi.fn(), onPointerUp: vi.fn(),
      }
      render(
         <div {...parent}>
            <PopAWindow
               title="A"
               initialPosition={{ top: 0, left: 0 }}
               focusOnOpen={false}
               stopPointerPropagation={stop}
               onClose={() => {}}
               {...extra}
            >
               <button>inner</button>
            </PopAWindow>
         </div>,
      )
      return parent
   }

   it('lets the four presses reach a React parent by default', () => {
      const parent = renderUnderParent(undefined)
      const target = screen.getByText('inner')
      for (const [event, handler] of PRESSES) {
         fireEvent[event](target)
         expect(parent[handler]).toHaveBeenCalledTimes(1)
      }
   })

   it('keeps the four presses from a React parent when on', () => {
      const parent = renderUnderParent(true)
      const target = screen.getByText('inner')
      for (const [event, handler] of PRESSES) {
         fireEvent[event](target)
         expect(parent[handler]).not.toHaveBeenCalled()
      }
   })

   it('still lets pointermove and pointerup through when on', () => {
      const parent = renderUnderParent(true)
      const target = screen.getByText('inner')
      for (const [event, handler] of PASSING) {
         fireEvent[event](target)
         expect(parent[handler]).toHaveBeenCalledTimes(1)
      }
   })

   it('still closes from the close button when on', () => {
      const onClose = vi.fn()
      renderUnderParent(true, { onClose })
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(onClose).toHaveBeenCalledTimes(1)
   })

   it('still drags from the title bar when on', () => {
      Element.prototype.setPointerCapture = vi.fn()
      Element.prototype.releasePointerCapture = vi.fn()
      Element.prototype.hasPointerCapture = vi.fn(() => true)
      const onGeometryCommit = vi.fn()
      renderUnderParent(true, { onGeometryCommit, initialSize: { width: 400, height: 300 } })
      const titleBar = screen.getByRole('dialog').querySelector('.paw-window-titlebar') as HTMLElement
      fireEvent.pointerDown(titleBar, { clientX: 10, clientY: 10, pointerId: 1 })
      fireEvent.pointerMove(titleBar, { clientX: 60, clientY: 40, pointerId: 1 })
      fireEvent.pointerUp(titleBar, { clientX: 60, clientY: 40, pointerId: 1 })
      expect(onGeometryCommit).toHaveBeenCalledTimes(2)
      expect(onGeometryCommit.mock.calls[1][0]).toMatchObject({ top: 30, left: 50 })
   })

   it('still fires onActivate and onDeactivate when on', () => {
      const onActivate = vi.fn()
      const onDeactivate = vi.fn()
      render(
         <div>
            <button>page</button>
            <PopAWindow
               title="A" initialPosition={{ top: 0, left: 0 }} focusOnOpen={false} stopPointerPropagation
               onActivate={onActivate} onDeactivate={onDeactivate} onClose={() => {}}
            >
               <button>inner</button>
            </PopAWindow>
         </div>,
      )
      onActivate.mockClear()
      fireEvent.pointerDown(screen.getByText('inner'))
      expect(onActivate).toHaveBeenCalledTimes(1)
      fireEvent.pointerDown(screen.getByText('page'))
      expect(onDeactivate).toHaveBeenCalledTimes(1)
   })
})

describe('PopAWindow activation', () => {
   const base = { initialPosition: { top: 0, left: 0 }, onClose: () => {}, focusOnOpen: false }

   it('fires onActivate on a pointerdown inside the window', () => {
      const onActivate = vi.fn()
      render(<PopAWindow {...base} title="A" onActivate={onActivate}><button>inner</button></PopAWindow>)
      onActivate.mockClear()
      fireEvent.pointerDown(screen.getByText('inner'))
      expect(onActivate).toHaveBeenCalledTimes(1)
   })

   it('fires onActivate on focus inside the window', () => {
      const onActivate = vi.fn()
      render(<PopAWindow {...base} title="A" onActivate={onActivate}><button>inner</button></PopAWindow>)
      onActivate.mockClear()
      screen.getByText('inner').focus()
      expect(onActivate).toHaveBeenCalledTimes(1)
   })

   it('does not fire the parent onActivate from a portaled child window', () => {
      const onParent = vi.fn()
      const onChild = vi.fn()
      render(
         <PopAWindow {...base} title="Parent" onActivate={onParent}>
            <PopAWindow {...base} title="Child" onActivate={onChild}>child</PopAWindow>
         </PopAWindow>,
      )
      onParent.mockClear()
      onChild.mockClear()
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'Child' }))
      expect(onChild).toHaveBeenCalledTimes(1)
      expect(onParent).not.toHaveBeenCalled()
   })

   it('toggles paw-window-active with the active prop', () => {
      const { rerender } = render(<PopAWindow {...base} title="A">body</PopAWindow>)
      expect(screen.getByRole('dialog').classList.contains('paw-window-active')).toBe(false)
      rerender(<PopAWindow {...base} title="A" active>body</PopAWindow>)
      expect(screen.getByRole('dialog').classList.contains('paw-window-active')).toBe(true)
   })
})

describe('PopAWindow deactivation', () => {
   const base = { initialPosition: { top: 0, left: 0 }, onClose: () => {}, focusOnOpen: false }

   it('fires once for a page pointerdown followed by a page focus', () => {
      const onDeactivate = vi.fn()
      render(
         <div>
            <button>page</button>
            <PopAWindow {...base} title="A" onDeactivate={onDeactivate}><button>inner</button></PopAWindow>
         </div>,
      )
      fireEvent.pointerDown(screen.getByText('inner'))
      fireEvent.pointerDown(screen.getByText('page'))
      screen.getByText('page').focus()
      expect(onDeactivate).toHaveBeenCalledTimes(1)
   })

   it('fires once for a window nobody touched, because opening activated it', () => {
      const onDeactivate = vi.fn()
      render(
         <div>
            <button>page</button>
            <PopAWindow {...base} title="A" onDeactivate={onDeactivate}>body</PopAWindow>
         </div>,
      )
      fireEvent.pointerDown(screen.getByText('page'))
      expect(onDeactivate).toHaveBeenCalledTimes(1)
   })

   it("reports A's deactivate before B's activate when moving between windows", () => {
      const calls: string[] = []
      render(
         <div>
            <PopAWindow {...base} title="A" onActivate={() => calls.push('A+')} onDeactivate={() => calls.push('A-')}>a</PopAWindow>
            <PopAWindow {...base} title="B" onActivate={() => calls.push('B+')} onDeactivate={() => calls.push('B-')}>b</PopAWindow>
         </div>,
      )
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'A' }))
      calls.length = 0
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'B' }))
      expect(calls).toEqual(['A-', 'B+'])
   })

   it('fires nothing when the user moves inside the window', () => {
      const onDeactivate = vi.fn()
      render(
         <PopAWindow {...base} title="A" onDeactivate={onDeactivate}>
            <button>one</button>
            <button>two</button>
         </PopAWindow>,
      )
      fireEvent.pointerDown(screen.getByText('one'))
      screen.getByText('two').focus()
      fireEvent.pointerDown(screen.getByText('two'))
      expect(onDeactivate).not.toHaveBeenCalled()
   })

   it('fires the parent callback when the user enters a portaled child window', () => {
      const onParent = vi.fn()
      const onChild = vi.fn()
      render(
         <PopAWindow {...base} title="Parent" onDeactivate={onParent}>
            <PopAWindow {...base} title="Child" onDeactivate={onChild}>child</PopAWindow>
         </PopAWindow>,
      )
      onParent.mockClear()
      onChild.mockClear()
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'Parent' }))
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'Child' }))
      expect(onParent).toHaveBeenCalledTimes(1)
      expect(onChild).not.toHaveBeenCalled()
   })

   it('fires nothing when an active window unmounts, also under StrictMode', () => {
      const onDeactivate = vi.fn()
      const { unmount } = render(
         <StrictMode>
            <PopAWindow {...base} title="A" onDeactivate={onDeactivate}><button>inner</button></PopAWindow>
            <button>page</button>
         </StrictMode>,
      )
      fireEvent.pointerDown(screen.getByText('inner'))
      unmount()
      fireEvent.pointerDown(document.body)
      expect(onDeactivate).not.toHaveBeenCalled()
   })

   it('reads the latest onDeactivate without re-registering', () => {
      const first = vi.fn()
      const second = vi.fn()
      const { rerender } = render(<PopAWindow {...base} title="A" onDeactivate={first}>body</PopAWindow>)
      fireEvent.pointerDown(screen.getByRole('dialog'))
      rerender(<PopAWindow {...base} title="A" onDeactivate={second}>body</PopAWindow>)
      fireEvent.pointerDown(document.body)
      expect(first).not.toHaveBeenCalled()
      expect(second).toHaveBeenCalledTimes(1)
   })
})

describe('PopAWindow activation on open', () => {
   const base = { initialPosition: { top: 0, left: 0 }, onClose: () => {} }

   it('fires onActivate once on open without focusOnOpen, also under StrictMode', () => {
      const onActivate = vi.fn()
      render(<StrictMode><PopAWindow {...base} focusOnOpen={false} title="A" onActivate={onActivate}>a</PopAWindow></StrictMode>)
      expect(onActivate).toHaveBeenCalledTimes(1)
   })

   it('fires onActivate once on open with the default focusOnOpen', () => {
      const onActivate = vi.fn()
      render(<PopAWindow {...base} title="A" onActivate={onActivate}>a</PopAWindow>)
      expect(onActivate).toHaveBeenCalledTimes(1)
   })

   it("reports A's deactivate when an untouched B opens, then B's activate", () => {
      const calls: string[] = []
      const a = <PopAWindow {...base} focusOnOpen={false} title="A" onActivate={() => calls.push('A+')} onDeactivate={() => calls.push('A-')}>a</PopAWindow>
      const { rerender } = render(a)
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'A' }))
      calls.length = 0
      rerender(
         <>
            {a}
            <PopAWindow {...base} focusOnOpen={false} title="B" onActivate={() => calls.push('B+')} onDeactivate={() => calls.push('B-')}>b</PopAWindow>
         </>,
      )
      expect(calls).toEqual(['A-', 'B+'])
   })

   it('fires onDeactivate for an untouched window on a page pointerdown right after opening', () => {
      const onDeactivate = vi.fn()
      render(
         <div>
            <button>page</button>
            <PopAWindow {...base} focusOnOpen={false} title="B" onDeactivate={onDeactivate}>b</PopAWindow>
         </div>,
      )
      fireEvent.pointerDown(screen.getByText('page'))
      expect(onDeactivate).toHaveBeenCalledTimes(1)
   })

   it('closes the newly opened window on an outside Escape, not the touched one before it', () => {
      const closeA = vi.fn()
      const closeB = vi.fn()
      const a = <PopAWindow {...base} focusOnOpen={false} title="A" onClose={closeA}>a</PopAWindow>
      const { rerender } = render(a)
      fireEvent.pointerDown(screen.getByRole('dialog', { name: 'A' }))
      rerender(
         <>
            {a}
            <PopAWindow {...base} focusOnOpen={false} title="B" onClose={closeB}>b</PopAWindow>
         </>,
      )
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(closeB).toHaveBeenCalledTimes(1)
      expect(closeA).not.toHaveBeenCalled()
   })

   it('fires no onDeactivate when a window that opened active unmounts', () => {
      const onDeactivate = vi.fn()
      const { unmount } = render(<PopAWindow {...base} focusOnOpen={false} title="A" onDeactivate={onDeactivate}>a</PopAWindow>)
      unmount()
      fireEvent.pointerDown(document.body)
      expect(onDeactivate).not.toHaveBeenCalled()
   })
})

describe('PopAWindow classNames', () => {
   const base = { title: 'A', initialPosition: { top: 0, left: 0 }, onClose: () => {} }

   it('keeps every part class string unchanged without the prop', () => {
      render(<PopAWindow {...base} icon={<i />}>body</PopAWindow>)
      const root = screen.getByRole('dialog')
      expect(root.className).toBe('paw-window')
      expect(root.querySelector('.paw-window-titlebar')?.className).toBe('paw-window-titlebar')
      expect(root.querySelector('.paw-window-icon')?.className).toBe('paw-window-icon')
      expect(root.querySelector('.paw-window-title')?.className).toBe('paw-window-title')
      expect(root.querySelector('.paw-window-close')?.className).toBe('paw-window-close')
      expect(root.querySelector('.paw-window-body')?.className).toBe('paw-window-body')
      expect(screen.getByRole('separator').className).toBe('paw-window-resize')
   })

   it('adds each key beside its paw class', () => {
      render(
         <PopAWindow
            {...base}
            icon={<i />}
            classNames={{ titleBar: 'tb', icon: 'ic', title: 'ti', closeButton: 'cb', body: 'bo', resizeGrip: 'rg' }}
         >body</PopAWindow>,
      )
      const root = screen.getByRole('dialog')
      expect(root.querySelector('.paw-window-titlebar')?.className).toBe('paw-window-titlebar tb')
      expect(root.querySelector('.paw-window-icon')?.className).toBe('paw-window-icon ic')
      expect(root.querySelector('.paw-window-title')?.className).toBe('paw-window-title ti')
      expect(root.querySelector('.paw-window-close')?.className).toBe('paw-window-close cb')
      expect(root.querySelector('.paw-window-body')?.className).toBe('paw-window-body bo')
      expect(screen.getByRole('separator').className).toBe('paw-window-resize rg')
   })

   it('adds classNames.body to a custom bodyClassName, which still replaces the base class', () => {
      render(<PopAWindow {...base} bodyClassName="mine" classNames={{ body: 'extra' }}>body</PopAWindow>)
      const body = screen.getByText('body')
      expect(body.className).toBe('mine extra')
   })

   it('renders the icon part only when icon is set', () => {
      const { container, unmount } = render(<PopAWindow {...base} classNames={{ icon: 'ic' }}>body</PopAWindow>)
      expect(container.ownerDocument.querySelector('.paw-window-icon')).toBeNull()
      unmount()
      render(<PopAWindow {...base} icon={<i />} classNames={{ icon: 'ic' }}>body</PopAWindow>)
      expect(document.querySelector('.paw-window-icon.ic')).not.toBeNull()
   })

   it('keeps className on the root beside the state classes', () => {
      render(<PopAWindow {...base} className="mine" dimmed animateIn={false} classNames={{ body: 'bo' }}>body</PopAWindow>)
      expect(screen.getByRole('dialog').className).toBe('paw-window paw-window-no-anim paw-window-dimmed mine')
   })
})
