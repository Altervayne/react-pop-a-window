// @vitest-environment jsdom

// -- Test Imports --
import { describe, it, expect } from 'vitest'
import { render, act } from '@testing-library/react'
import { useEffect } from 'react'

// -- Unit Under Test --
import { PopAWindowProvider, usePopAWindow, usePopAWindowActivation } from './manager'
import type { UsePopAWindow, PopAWindowProviderProps } from './manager'

// A probe that captures the latest hook value so tests can drive mutations and assert on the result.
// The provider builds a fresh value object each render, so the effect re-runs and re-captures every
// time the open set changes.
let latest: UsePopAWindow
function Probe() {
   const value = usePopAWindow()
   useEffect(() => { latest = value }, [value])
   return null
}

function mount(props: Partial<PopAWindowProviderProps> = {}) {
   return render(
      <PopAWindowProvider {...props}>
         <Probe />
      </PopAWindowProvider>,
   )
}

describe('PopAWindowProvider single mode', () => {
   it('opening a second window replaces the first', () => {
      mount()
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      expect(latest.openIds).toEqual(['b'])
      expect(latest.isOpen('a')).toBe(false)
      expect(latest.isOpen('b')).toBe(true)
      expect(latest.topId).toBe('b')
   })

   it('a resetKey change closes the open window', () => {
      const { rerender } = mount({ resetKey: 'one' })
      act(() => latest.open('a'))
      expect(latest.openIds).toEqual(['a'])
      rerender(
         <PopAWindowProvider resetKey="two">
            <Probe />
         </PopAWindowProvider>,
      )
      expect(latest.openIds).toEqual([])
   })

   it('closeIfOpen is a no-op for a different id and clears the matching one', () => {
      mount()
      act(() => latest.open('a'))
      act(() => latest.closeIfOpen('b'))
      expect(latest.openIds).toEqual(['a'])
      act(() => latest.closeIfOpen('a'))
      expect(latest.openIds).toEqual([])
   })
})

describe('PopAWindowProvider live behavior', () => {
   it('a mode change from multi to single applies to the next open', () => {
      const { rerender } = mount({ mode: 'multi' })
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      expect(latest.openIds).toEqual(['a', 'b'])
      rerender(
         <PopAWindowProvider mode="single">
            <Probe />
         </PopAWindowProvider>,
      )
      act(() => latest.open('c'))
      expect(latest.openIds).toEqual(['c'])
   })

   it('a child that opens in an effect stays open across a resetKey change', () => {
      function Opener({ trigger }: { trigger: string }) {
         const { open } = usePopAWindow()
         useEffect(() => {
            open('a')
            // Re-run only when the trigger changes; `open` is a fresh function every render.
            // eslint-disable-next-line react-hooks/exhaustive-deps
         }, [trigger])
         return null
      }
      function tree(key: string) {
         return (
            <PopAWindowProvider resetKey={key}>
               <Probe />
               <Opener trigger={key} />
            </PopAWindowProvider>
         )
      }
      const { rerender } = render(tree('one'))
      expect(latest.openIds).toEqual(['a'])
      rerender(tree('two'))
      expect(latest.openIds).toEqual(['a'])
   })

   it('closeIfOpen of an absent id causes no extra provider render', () => {
      let renders = 0
      function CountingProbe() {
         const value = usePopAWindow()
         renders++
         useEffect(() => { latest = value }, [value])
         return null
      }
      render(
         <PopAWindowProvider>
            <CountingProbe />
         </PopAWindowProvider>,
      )
      act(() => latest.open('a'))
      const before = renders
      act(() => latest.closeIfOpen('missing'))
      expect(renders).toBe(before)
      expect(latest.openIds).toEqual(['a'])
   })

   it('close on an empty stack is a no-op', () => {
      mount({ mode: 'multi' })
      act(() => latest.close())
      expect(latest.openIds).toEqual([])
      expect(latest.topId).toBeUndefined()
   })
})

describe('usePopAWindow outside a provider', () => {
   it('returns an inert value whose calls do not throw', () => {
      render(<Probe />)
      expect(latest.openIds).toEqual([])
      expect(latest.topId).toBeUndefined()
      expect(latest.isOpen('a')).toBe(false)
      expect(() => {
         latest.open('a')
         latest.close()
         latest.close('a')
         latest.closeIfOpen('a')
         latest.focus?.('a')
      }).not.toThrow()
      expect(latest.openIds).toEqual([])
   })
})

describe('usePopAWindowActivation', () => {
   let activation: { active: boolean; onActivate: () => void }
   function ActivationProbe({ id }: { id: string }) {
      const value = usePopAWindowActivation(id)
      useEffect(() => { activation = value })
      return null
   }

   function mountWith(id: string, props: Partial<PopAWindowProviderProps> = {}) {
      return render(
         <PopAWindowProvider {...props}>
            <Probe />
            <ActivationProbe id={id} />
         </PopAWindowProvider>,
      )
   }

   it('multi: tracks topId and fronts the id on activation', () => {
      mountWith('a', { mode: 'multi' })
      act(() => latest.open('a'))
      expect(activation.active).toBe(true)
      act(() => latest.open('b'))
      expect(activation.active).toBe(false)
      act(() => activation.onActivate())
      expect(latest.openIds).toEqual(['b', 'a'])
      expect(activation.active).toBe(true)
   })

   it('single: tracks isOpen', () => {
      mountWith('a')
      expect(activation.active).toBe(false)
      act(() => latest.open('a'))
      expect(activation.active).toBe(true)
      act(() => activation.onActivate())
      expect(latest.openIds).toEqual(['a'])
      act(() => latest.open('b'))
      expect(activation.active).toBe(false)
   })

   it('is inert outside a provider', () => {
      render(<ActivationProbe id="a" />)
      expect(activation.active).toBe(false)
      expect(() => activation.onActivate()).not.toThrow()
   })
})

describe('PopAWindowProvider multi mode', () => {
   it('open appends, keeping a front-to-back stack', () => {
      mount({ mode: 'multi' })
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      act(() => latest.open('c'))
      expect(latest.openIds).toEqual(['a', 'b', 'c'])
      expect(latest.topId).toBe('c')
   })

   it('focus moves an open id to the front', () => {
      mount({ mode: 'multi' })
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      act(() => latest.open('c'))
      act(() => latest.focus?.('a'))
      expect(latest.openIds).toEqual(['b', 'c', 'a'])
      expect(latest.topId).toBe('a')
   })

   it('close by id removes it; close without an id drops the front-most', () => {
      mount({ mode: 'multi' })
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      act(() => latest.open('c'))
      act(() => latest.close('b'))
      expect(latest.openIds).toEqual(['a', 'c'])
      act(() => latest.close())
      expect(latest.openIds).toEqual(['a'])
   })

   it('opening an already-open id moves it to the front without duplicating', () => {
      mount({ mode: 'multi' })
      act(() => latest.open('a'))
      act(() => latest.open('b'))
      act(() => latest.open('a'))
      expect(latest.openIds).toEqual(['b', 'a'])
      expect(latest.topId).toBe('a')
   })

   it('closeIfOpen removes an open id', () => {
      mount({ mode: 'multi' })
      act(() => latest.open('c'))
      act(() => latest.closeIfOpen('c'))
      expect(latest.openIds).toEqual([])
   })
})
