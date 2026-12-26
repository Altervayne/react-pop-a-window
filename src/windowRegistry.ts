/*
 * The shared Escape registry: every mounted window registers its root here, and one document keydown
 * listener decides which windows an Escape closes. It lives at module level because windows work without
 * a provider. The listener is installed on the first register and removed on the last, never at import.
 *
 * Resolution follows the DOM tree (`root.contains`), not the React tree, so a portaled window resolves to
 * itself and a window nested inside another window's container layer wins over its host.
 */

// #########
// # TYPES #
// #########

/**
 * `true`: closes when it is the resolved window, including the outside fallback. `'inside'`: closes only
 * when the key lands inside it and it is the deepest window there. `'always'`: closes on any unhandled
 * Escape. `false`: never.
 */
export type EscapeMode = boolean | 'always' | 'inside'

export interface WindowRegistryEntry {
   /** The window root element. */
   root: HTMLElement
   /** Read on every Escape, so a changed prop applies without re-registering. */
   getMode: () => EscapeMode
   /** Read on every Escape, so a fresh inline callback is never stale. */
   close: () => void
   /** Called once when the user's pointer or focus leaves this window while it is the active one. */
   deactivate?: () => void
}

// #########
// # STATE #
// #########

// Registration order: the last entry is the most recently mounted window.
const entries: WindowRegistryEntry[] = []
// Activation order: the last entry is the most recently activated window.
const activationOrder: WindowRegistryEntry[] = []
// The window the user is currently in, or undefined. Unlike the activation order it is cleared on leaving.
let activeEntry: WindowRegistryEntry | undefined

// ##############
// # RESOLUTION #
// ##############

/** The window an Escape belongs to, or undefined when it belongs to a window this registry does not hold. */
function resolveEntry(target: EventTarget | null): WindowRegistryEntry | undefined {
   let deepest: WindowRegistryEntry | undefined
   if (target instanceof Node) {
      for (const entry of entries) {
         if (entry.root.contains(target) && (!deepest || deepest.root.contains(entry.root))) deepest = entry
      }
   }
   // A target inside another copy's window (or a foreign window nested in ours) resolves to nothing, so
   // this registry never falls back to its own window for a key meant for that one.
   const host = target instanceof Element ? target.closest('.paw-window') : null
   if (host && host !== deepest?.root) return undefined
   return deepest ?? fallbackEntry()
}

/**
 * The window an Escape outside every window belongs to: the most recently activated closable one, else the
 * last mounted closable one. Windows that opt out never take the key, so they cannot swallow it.
 */
function fallbackEntry(): WindowRegistryEntry | undefined {
   return lastClosable(activationOrder) ?? lastClosable(entries)
}

function lastClosable(list: WindowRegistryEntry[]): WindowRegistryEntry | undefined {
   for (let index = list.length - 1; index >= 0; index--) {
      if (list[index].getMode() === true) return list[index]
   }
   return undefined
}

function handleKeyDown(event: KeyboardEvent): void {
   if (event.key !== 'Escape' || event.defaultPrevented) return
   // Some browsers report keyCode 229 with isComposing false on the keydown that ends a composition.
   if (event.isComposing || event.keyCode === 229) return
   const resolved = resolveEntry(event.target)
   const closing = entries.filter(entry => {
      const mode = entry.getMode()
      // An 'inside' window never takes the fallback, so an outside key never resolves to it.
      return mode === 'always' || (entry === resolved && mode !== false)
   })
   if (closing.length === 0) return
   // Handled: keep the key from also reaching the surface underneath.
   event.preventDefault()
   event.stopPropagation()
   for (const entry of closing) entry.close()
}

/** Deactivates the active window when the event lands outside its root (a nested or foreign window is outside). */
function handleLeave(event: Event): void {
   const entry = activeEntry
   if (!entry) return
   const target = event.target
   const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null
   if (element?.closest('.paw-window') === entry.root) return
   // Cleared before the call, so a callback that moves focus cannot fire it twice.
   activeEntry = undefined
   entry.deactivate?.()
}

function installListeners(): void {
   document.addEventListener('keydown', handleKeyDown)
   // Capture, so the old window deactivates before the new one's own listeners activate it.
   document.addEventListener('pointerdown', handleLeave, true)
   document.addEventListener('focusin', handleLeave, true)
}

function removeListeners(): void {
   document.removeEventListener('keydown', handleKeyDown)
   document.removeEventListener('pointerdown', handleLeave, true)
   document.removeEventListener('focusin', handleLeave, true)
}

// ##############
// # PUBLIC API #
// ##############

/**
 * Adds a window to the registry. `unregister` is idempotent and drops the window from the activation order;
 * it clears the active window without calling `deactivate`.
 */
export function registerWindow(entry: WindowRegistryEntry): { unregister: () => void } {
   entries.push(entry)
   if (entries.length === 1) installListeners()
   return {
      unregister: () => {
         const index = entries.indexOf(entry)
         if (index === -1) return
         entries.splice(index, 1)
         const activeIndex = activationOrder.indexOf(entry)
         if (activeIndex !== -1) activationOrder.splice(activeIndex, 1)
         if (activeEntry === entry) activeEntry = undefined
         if (entries.length === 0) removeListeners()
      },
   }
}

/**
 * Moves the window with this root to the end of the activation order, which ranks the Escape fallback, and
 * makes it the active window. A different window that was active deactivates first. Leaving a window never
 * changes the order.
 */
export function markActive(root: HTMLElement): void {
   const entry = entries.find(candidate => candidate.root === root)
   if (!entry) return
   const index = activationOrder.indexOf(entry)
   if (index !== -1) activationOrder.splice(index, 1)
   activationOrder.push(entry)
   // A programmatic activation (a window opening) has no pointer event for handleLeave to react to, so the
   // previous active window deactivates here, cleared first like handleLeave so a re-entrant call cannot repeat it.
   const previous = activeEntry
   activeEntry = entry
   if (previous && previous !== entry) previous.deactivate?.()
}
