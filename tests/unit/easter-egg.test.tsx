import { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { FlagsContextProvider } from '~/contexts/Flags'
import useEasterEgg from '~/hooks/useEasterEgg'

test('seven interactions enable the feature', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FlagsContextProvider>{children}</FlagsContextProvider>
  )
  const { result } = renderHook(() => useEasterEgg('useRoomExperiments'), {
    wrapper,
  })
  for (let index = 0; index < 6; index++) {
    act(() => result.current.incrementInteractions())
    expect(result.current.isActive).toBe(false)
  }
  act(() => result.current.incrementInteractions())
  expect(result.current.isActive).toBe(true)
  act(() => result.current.incrementInteractions())
  expect(result.current.isActive).toBe(true)
})
