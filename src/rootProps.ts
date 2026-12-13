/*
 * Pass-through for the window root element: the consumer's extra attributes type, plus the pure helpers
 * that merge a consumer handler or ref with the package's own. Consumer handlers run first, the package's
 * last, so the package's stopPropagation still takes effect.
 */

// -- Type Imports --
import type { HTMLAttributes, Ref } from 'react'

/** Extra attributes for the window root. `className` and `style` have their own props; `data-*` is typed in. */
export type PopAWindowRootProps =
   Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className' | 'style'>
   & { [key: `data-${string}`]: string | number | boolean | undefined }

/** Runs the consumer handler, then the package's. An undefined side passes the other through. */
export function composeHandlers<E>(
   consumer: ((event: E) => void) | undefined,
   own: ((event: E) => void) | undefined,
): ((event: E) => void) | undefined {
   if (!consumer) return own
   if (!own) return consumer
   return (event: E) => {
      consumer(event)
      own(event)
   }
}

/** One callback ref that feeds every given object or callback ref, and clears them all on null. */
export function mergeRefs<T>(...refs: Array<Ref<T> | undefined>): (node: T | null) => void {
   return (node) => {
      for (const ref of refs) {
         if (typeof ref === 'function') ref(node)
         else if (ref) (ref as { current: T | null }).current = node
      }
   }
}
