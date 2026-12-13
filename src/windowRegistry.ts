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

/** `true`: closes when it is the resolved window. `'always'`: closes on any unhandled Escape. `false`: never. */
export type EscapeMode = boolean | 'always'

export interface WindowRegistryEntry {
   /** The window root element. */
   root: HTMLElement
   /** Read on every Escape, so a changed prop applies without re-registering. */
   getMode: () => EscapeMode
   /** Read on every Escape, so a fresh inline callback is never stale. */
   close: () => void
}

// #########
// # STATE #
// #########

// Registration order: the last entry is the most recently mounted window.
const entries: WindowRegistryEntry[] = []
let lastActive: WindowRegistryEntry | undefined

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
   return deepest ?? lastActive ?? entries[entries.length - 1]
}

function handleKeyDown(event: KeyboardEvent): void {
   if (event.key !== 'Escape' || event.defaultPrevented) return
   const resolved = resolveEntry(event.target)
   const closing = entries.filter(entry => {
      const mode = entry.getMode()
      return mode === 'always' || (mode === true && entry === resolved)
   })
   if (closing.length === 0) return
   // Handled: keep the key from also reaching the surface underneath.
   event.preventDefault()
   event.stopPropagation()
   for (const entry of closing) entry.close()
}

// ##############
// # PUBLIC API #
// ##############

/** Adds a window to the registry. `unregister` is idempotent and clears `lastActive` when it points here. */
export function registerWindow(entry: WindowRegistryEntry): { unregister: () => void } {
   entries.push(entry)
   if (entries.length === 1) document.addEventListener('keydown', handleKeyDown)
   return {
      unregister: () => {
         const index = entries.indexOf(entry)
         if (index === -1) return
         entries.splice(index, 1)
         if (lastActive === entry) lastActive = undefined
         if (entries.length === 0) document.removeEventListener('keydown', handleKeyDown)
      },
   }
}

/** Makes the window with this root the Escape fallback when the key lands outside every window. */
export function markActive(root: HTMLElement): void {
   const entry = entries.find(candidate => candidate.root === root)
   if (entry) lastActive = entry
}
