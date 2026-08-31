// @vitest-environment jsdom

// -- Test Imports --
import { describe, it, expect } from 'vitest'
import { render, act } from '@testing-library/react'
import { useEffect } from 'react'

// -- Unit Under Test --
import { PopAWindowProvider, usePopAWindow } from './manager'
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
