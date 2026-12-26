/*
 * Pass-through for the window root element: the consumer's extra attributes type, plus the pure helpers
 * that merge a consumer handler or ref with the package's own. Consumer handlers run first, the package's
 * last, so the package's stopPropagation still takes effect.
 */

// -- Type Imports --
import type { HTMLAttributes, MouseEvent, PointerEvent, Ref } from 'react'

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

/** The root handlers the stop flags guard. Each is the consumer's own handler, followed by a stopPropagation when its flag is on. */
export type GuardedRootHandlers = Pick<
   PopAWindowRootProps,
   'onContextMenu' | 'onPointerDown' | 'onMouseDown' | 'onClick' | 'onDoubleClick'
>

type StopFlags = { stopContextMenuPropagation: boolean, stopPointerPropagation: boolean }

const stopEvent = (event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>) => event.stopPropagation()

/** Builds the guarded handlers from the consumer's `rootProps` and the two stop flags. Consumer first, stop last. */
export function guardRootHandlers(
   rootProps: PopAWindowRootProps | undefined,
   { stopContextMenuPropagation, stopPointerPropagation }: StopFlags,
): GuardedRootHandlers {
   const pointerStop = stopPointerPropagation ? stopEvent : undefined
   return {
      onContextMenu: composeHandlers(rootProps?.onContextMenu, stopContextMenuPropagation ? stopEvent : undefined),
      onPointerDown: composeHandlers(rootProps?.onPointerDown, pointerStop),
      onMouseDown: composeHandlers(rootProps?.onMouseDown, pointerStop),
      onClick: composeHandlers(rootProps?.onClick, pointerStop),
      onDoubleClick: composeHandlers(rootProps?.onDoubleClick, pointerStop),
   }
}
