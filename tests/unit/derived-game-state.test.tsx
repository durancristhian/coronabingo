import { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { FlagsContextProvider } from '~/contexts/Flags'
import useEasterEgg from '~/hooks/useEasterEgg'
import { getTickets } from '~/utils/getTickets'

test('the cards are the assigned ones', () => {
  const ids = (assignments: string) =>
    getTickets(assignments)?.map(ticket => ticket.id)
  expect(ids('1,2')).toEqual([1, 2])
  expect(ids('3,4')).toEqual([3, 4])
  expect(ids('')).toEqual([])
})

test('seven interactions enable only the targeted feature', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FlagsContextProvider>{children}</FlagsContextProvider>
  )
  const { result } = renderHook(
    () => ({
      experiments: useEasterEgg('useRoomExperiments'),
      sounds: useEasterEgg('extraSounds'),
    }),
    { wrapper },
  )
  for (let index = 0; index < 6; index++) {
    act(() => result.current.experiments.incrementInteractions())
    expect(result.current.experiments.isActive).toBe(false)
  }
  act(() => result.current.experiments.incrementInteractions())
  expect(result.current.experiments.isActive).toBe(true)
  expect(result.current.sounds.isActive).toBe(false)
  act(() => result.current.experiments.incrementInteractions())
  expect(result.current.experiments.isActive).toBe(true)
})
