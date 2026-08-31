// @vitest-environment jsdom

// -- Test Imports --
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'

// -- Unit Under Test --
import { PopAWindowLayer } from './PopAWindowLayer'

// Layout-dependent behavior (clientWidth clamping, the ResizeObserver re-clamp, the absolute origin)
// is not observable in jsdom - no layout, clientWidth is 0, ResizeObserver may be absent - and is
// verified live in the demo. These smoke tests assert only the render shape.

describe('PopAWindowLayer', () => {
   it('renders its children in viewport mode with no wrapper', () => {
      const { container } = render(
         <PopAWindowLayer boundary="viewport">
            <span data-testid="child">hi</span>
         </PopAWindowLayer>,
      )
      expect(container.querySelector('[data-testid="child"]')).not.toBeNull()
      // Passthrough: the child is a direct child of the render root, no stage div wraps it.
      expect(container.querySelector('div')).toBeNull()
   })

   it('renders a relative-positioned stage containing its children in container mode', () => {
      const { container } = render(
         <PopAWindowLayer boundary="container" className="stage">
            <span data-testid="child">hi</span>
         </PopAWindowLayer>,
      )
      const stage = container.querySelector('div.stage') as HTMLDivElement | null
      expect(stage).not.toBeNull()
      expect(stage!.style.position).toBe('relative')
      expect(stage!.querySelector('[data-testid="child"]')).not.toBeNull()
   })
})
