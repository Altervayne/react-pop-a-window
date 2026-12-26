// @vitest-environment jsdom

// -- Test Imports --
import { describe, it, expect, vi, afterEach } from 'vitest'

// -- Unit Under Test --
import { registerWindow, markActive } from './windowRegistry'
import type { EscapeMode } from './windowRegistry'

// Registry state is module-level, so every handle is unregistered after each test.
let handles: Array<{ unregister: () => void }> = []

afterEach(() => {
   for (const handle of handles) handle.unregister()
   handles = []
   document.body.innerHTML = ''
   vi.restoreAllMocks()
})

function makeRoot(parent: HTMLElement = document.body): HTMLElement {
   const root = document.createElement('div')
   root.className = 'paw-window'
   root.tabIndex = -1
   parent.appendChild(root)
   return root
}

function addWindow(mode: EscapeMode = true, parent?: HTMLElement) {
   const root = makeRoot(parent)
   const close = vi.fn()
   const handle = registerWindow({ root, getMode: () => mode, close })
   handles.push(handle)
   return { root, close, handle }
}

/** Dispatches a cancelable, bubbling Escape keydown on the target and returns the event. */
function escapeOn(target: EventTarget, init: KeyboardEventInit = {}): KeyboardEvent {
   const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init })
   target.dispatchEvent(event)
   return event
}

describe('windowRegistry listener lifecycle', () => {
   it('installs one listener on the first register and removes it on the last unregister', () => {
      const add = vi.spyOn(document, 'addEventListener')
      const remove = vi.spyOn(document, 'removeEventListener')
      const a = addWindow()
      const b = addWindow()
      expect(add.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1)
      a.handle.unregister()
      expect(remove.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(0)
      b.handle.unregister()
      expect(remove.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1)
   })

   it('installs and removes the pointerdown and focusin listeners with the keydown one', () => {
      const add = vi.spyOn(document, 'addEventListener')
      const remove = vi.spyOn(document, 'removeEventListener')
      const a = addWindow()
      const b = addWindow()
      for (const type of ['pointerdown', 'focusin']) {
         expect(add.mock.calls.filter(([name]) => name === type)).toHaveLength(1)
         expect(remove.mock.calls.filter(([name]) => name === type)).toHaveLength(0)
      }
      a.handle.unregister()
      b.handle.unregister()
      for (const type of ['pointerdown', 'focusin']) {
         expect(remove.mock.calls.filter(([name]) => name === type)).toHaveLength(1)
      }
   })

   it('treats a second unregister as a no-op', () => {
      const a = addWindow()
      a.handle.unregister()
      expect(() => a.handle.unregister()).not.toThrow()
      const b = addWindow()
      escapeOn(document.body)
      expect(b.close).toHaveBeenCalledTimes(1)
   })
})

describe('windowRegistry resolution', () => {
   it('closes the window that contains the target', () => {
      const a = addWindow()
      const b = addWindow()
      const inner = document.createElement('button')
      a.root.appendChild(inner)
      escapeOn(inner)
      expect(a.close).toHaveBeenCalledTimes(1)
      expect(b.close).not.toHaveBeenCalled()
   })

   it('picks the deepest root when one window is nested in another', () => {
      const outer = addWindow()
      const inner = addWindow(true, outer.root)
      escapeOn(inner.root)
      expect(inner.close).toHaveBeenCalledTimes(1)
      expect(outer.close).not.toHaveBeenCalled()
   })

   it('picks the deepest root regardless of registration order', () => {
      const outerRoot = makeRoot()
      const innerRoot = makeRoot(outerRoot)
      const innerClose = vi.fn()
      const outerClose = vi.fn()
      handles.push(registerWindow({ root: innerRoot, getMode: () => true, close: innerClose }))
      handles.push(registerWindow({ root: outerRoot, getMode: () => true, close: outerClose }))
      escapeOn(innerRoot)
      expect(innerClose).toHaveBeenCalledTimes(1)
      expect(outerClose).not.toHaveBeenCalled()
   })

   it('falls back to lastActive, then to the most recent entry', () => {
      const a = addWindow()
      const b = addWindow()
      escapeOn(document.body)
      expect(b.close).toHaveBeenCalledTimes(1)
      markActive(a.root)
      escapeOn(document.body)
      expect(a.close).toHaveBeenCalledTimes(1)
      expect(b.close).toHaveBeenCalledTimes(1)
   })

   it('clears lastActive on unregister', () => {
      const a = addWindow()
      const b = addWindow()
      const c = addWindow()
      markActive(a.root)
      a.handle.unregister()
      escapeOn(document.body)
      expect(c.close).toHaveBeenCalledTimes(1)
      expect(b.close).not.toHaveBeenCalled()
   })

   it('resolves to nothing inside a window this registry does not hold', () => {
      const a = addWindow()
      const foreign = makeRoot()
      escapeOn(foreign)
      expect(a.close).not.toHaveBeenCalled()
   })

   it('resolves to nothing inside a foreign window nested in a held one', () => {
      const a = addWindow()
      const foreign = makeRoot(a.root)
      escapeOn(foreign)
      expect(a.close).not.toHaveBeenCalled()
   })
})

describe('windowRegistry deactivation', () => {
   function addTracked() {
      const root = makeRoot()
      const deactivate = vi.fn()
      const close = vi.fn()
      handles.push(registerWindow({ root, getMode: () => true, close, deactivate }))
      return { root, deactivate, close }
   }

   it('counts a foreign window as outside the active one', () => {
      const a = addTracked()
      markActive(a.root)
      const foreign = makeRoot()
      foreign.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(a.deactivate).toHaveBeenCalledTimes(1)
   })

   it('ignores events inside the active root and does not fire on re-marking it', () => {
      const a = addTracked()
      const inner = document.createElement('button')
      a.root.appendChild(inner)
      markActive(a.root)
      markActive(a.root)
      inner.dispatchEvent(new Event('focusin', { bubbles: true }))
      expect(a.deactivate).not.toHaveBeenCalled()
   })

   it('deactivates the previous active window once when another is marked active', () => {
      const a = addTracked()
      const b = addTracked()
      const order: string[] = []
      a.deactivate.mockImplementation(() => order.push('A-'))
      b.deactivate.mockImplementation(() => order.push('B-'))
      markActive(a.root)
      markActive(b.root)
      expect(order).toEqual(['A-'])
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(order).toEqual(['A-', 'B-'])
   })

   it('fires nothing for the previous window when it unregistered before the next is marked', () => {
      const a = addTracked()
      const b = addTracked()
      markActive(a.root)
      handles[handles.length - 2].unregister()
      markActive(b.root)
      expect(a.deactivate).not.toHaveBeenCalled()
   })

   it('clears the active window before calling, so a re-entrant event fires once', () => {
      const a = addTracked()
      a.deactivate.mockImplementation(() => document.body.dispatchEvent(new Event('focusin', { bubbles: true })))
      markActive(a.root)
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(a.deactivate).toHaveBeenCalledTimes(1)
   })

   it('leaves the Escape fallback order unchanged after a deactivation', () => {
      const a = addTracked()
      const b = addWindow()
      markActive(a.root)
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(a.deactivate).toHaveBeenCalledTimes(1)
      escapeOn(document.body)
      expect(a.close).toHaveBeenCalledTimes(1)
      expect(b.close).not.toHaveBeenCalled()
   })
})

describe('windowRegistry fallback with an opted-out window', () => {
   it('closes the closable window when the panel was activated last', () => {
      const editor = addWindow(true)
      const panel = addWindow(false)
      markActive(editor.root)
      markActive(panel.root)
      escapeOn(document.body)
      expect(editor.close).toHaveBeenCalledTimes(1)
      expect(panel.close).not.toHaveBeenCalled()
   })

   it('closes the closable window when the panel was mounted last and nothing was activated', () => {
      const editor = addWindow(true)
      const panel = addWindow(false)
      escapeOn(document.body)
      expect(editor.close).toHaveBeenCalledTimes(1)
      expect(panel.close).not.toHaveBeenCalled()
   })

   it('closes the most recently activated closable window among two plus a panel', () => {
      const first = addWindow(true)
      const second = addWindow(true)
      const panel = addWindow(false)
      markActive(first.root)
      markActive(panel.root)
      escapeOn(document.body)
      expect(first.close).toHaveBeenCalledTimes(1)
      expect(second.close).not.toHaveBeenCalled()
      markActive(second.root)
      markActive(panel.root)
      escapeOn(document.body)
      expect(second.close).toHaveBeenCalledTimes(1)
      expect(first.close).toHaveBeenCalledTimes(1)
      expect(panel.close).not.toHaveBeenCalled()
   })

   it('closes no other window for an Escape inside the panel', () => {
      const editor = addWindow(true)
      const panel = addWindow(false)
      markActive(editor.root)
      const inner = document.createElement('button')
      panel.root.appendChild(inner)
      escapeOn(inner)
      expect(editor.close).not.toHaveBeenCalled()
      expect(panel.close).not.toHaveBeenCalled()
   })

   it("closes nothing outside every window when no window is closable, except 'always'", () => {
      const panel = addWindow(false)
      markActive(panel.root)
      const ignored = escapeOn(document.body)
      expect(panel.close).not.toHaveBeenCalled()
      expect(ignored.defaultPrevented).toBe(false)
      const always = addWindow('always')
      escapeOn(document.body)
      expect(always.close).toHaveBeenCalledTimes(1)
      expect(panel.close).not.toHaveBeenCalled()
   })

   it('drops an unregistered activated window from the activation order', () => {
      const a = addWindow(true)
      const b = addWindow(true)
      markActive(b.root)
      markActive(a.root)
      a.handle.unregister()
      escapeOn(document.body)
      expect(b.close).toHaveBeenCalledTimes(1)
      markActive(a.root)
      escapeOn(document.body)
      expect(b.close).toHaveBeenCalledTimes(2)
      expect(a.close).not.toHaveBeenCalled()
   })
})

describe("windowRegistry 'inside' mode", () => {
   it('closes on a target inside its root', () => {
      const a = addWindow('inside')
      const child = document.createElement('button')
      a.root.appendChild(child)
      escapeOn(child)
      expect(a.close).toHaveBeenCalledTimes(1)
   })

   it('ignores an Escape outside, even as the last active or the only window', () => {
      const only = addWindow('inside')
      markActive(only.root)
      const event = escapeOn(document.body)
      expect(only.close).not.toHaveBeenCalled()
      expect(event.defaultPrevented).toBe(false)
   })

   it("does not swallow an outside Escape meant for a true window", () => {
      const closable = addWindow(true)
      const inside = addWindow('inside')
      markActive(closable.root)
      markActive(inside.root)
      markActive(closable.root)
      escapeOn(document.body)
      expect(closable.close).toHaveBeenCalledTimes(1)
      expect(inside.close).not.toHaveBeenCalled()
   })

   it('leaves an inside parent open for an Escape in a nested child', () => {
      const parent = addWindow('inside')
      const child = addWindow(true, parent.root)
      escapeOn(child.root)
      expect(child.close).toHaveBeenCalledTimes(1)
      expect(parent.close).not.toHaveBeenCalled()
   })

   it("closes an 'always' window beside it", () => {
      const always = addWindow('always')
      const inside = addWindow('inside')
      escapeOn(inside.root)
      expect(always.close).toHaveBeenCalledTimes(1)
      expect(inside.close).toHaveBeenCalledTimes(1)
   })
})

describe('windowRegistry ime composition', () => {
   const cancels: Array<[string, KeyboardEventInit]> = [
      ['isComposing', { isComposing: true }],
      ['keyCode 229', { keyCode: 229, isComposing: false }],
   ]

   for (const [label, init] of cancels) {
      for (const mode of [true, 'always'] as const) {
         it(`ignores an Escape reported by ${label} for a ${String(mode)} window, then closes on the next one`, () => {
            const a = addWindow(mode)
            const event = escapeOn(a.root, init)
            expect(a.close).not.toHaveBeenCalled()
            expect(event.defaultPrevented).toBe(false)
            escapeOn(a.root)
            expect(a.close).toHaveBeenCalledTimes(1)
         })
      }
   }
})

describe('windowRegistry close set', () => {
   it('skips an Escape whose default is already prevented', () => {
      const a = addWindow()
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      event.preventDefault()
      a.root.dispatchEvent(event)
      expect(a.close).not.toHaveBeenCalled()
   })

   it("closes every 'always' entry plus the resolved true entry", () => {
      const always = addWindow('always')
      const focused = addWindow(true)
      const other = addWindow(true)
      escapeOn(focused.root)
      expect(always.close).toHaveBeenCalledTimes(1)
      expect(focused.close).toHaveBeenCalledTimes(1)
      expect(other.close).not.toHaveBeenCalled()
   })

   it("closes only the 'always' entries when the resolved window is false", () => {
      const always = addWindow('always')
      const optedOut = addWindow(false)
      const behind = addWindow(true)
      escapeOn(optedOut.root)
      expect(always.close).toHaveBeenCalledTimes(1)
      expect(optedOut.close).not.toHaveBeenCalled()
      expect(behind.close).not.toHaveBeenCalled()
   })

   it('prevents the default and stops propagation only when something closes', () => {
      addWindow(false)
      const outside = vi.fn()
      window.addEventListener('keydown', outside)
      const ignored = escapeOn(document.body)
      expect(ignored.defaultPrevented).toBe(false)
      expect(outside).toHaveBeenCalledTimes(1)

      addWindow(true)
      const handled = escapeOn(document.body)
      expect(handled.defaultPrevented).toBe(true)
      expect(outside).toHaveBeenCalledTimes(1)
      window.removeEventListener('keydown', outside)
   })

   it('ignores other keys', () => {
      const a = addWindow()
      escapeOn(a.root, { key: 'Enter' })
      expect(a.close).not.toHaveBeenCalled()
   })

   it('reads the mode live on every Escape', () => {
      let mode: EscapeMode = false
      const root = makeRoot()
      const close = vi.fn()
      handles.push(registerWindow({ root, getMode: () => mode, close }))
      escapeOn(root)
      expect(close).not.toHaveBeenCalled()
      mode = true
      escapeOn(root)
      expect(close).toHaveBeenCalledTimes(1)
   })
})
