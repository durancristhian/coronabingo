import { ReactNode } from 'react'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { expect, test } from 'vitest'
import RoomCode from '~/components/RoomCode'
import { RoomCodeContextProvider } from '~/contexts/RoomCode'
import { RoomContext } from '~/contexts/Room'
import useRoomCode from '~/hooks/useRoomCode'
import { REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { roomFixture, Translation } from './fixtures'

test('host access lasts for every game of each room', () => {
  let room = roomFixture({ activateAdminCode: true, readyToPlay: true })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RoomCodeContextProvider>
      <RoomContext.Provider
        value={{
          outdated: false,
          saving: false,
          state: { type: REMOTE_DATA.SUCCESS, data: room },
          updateRoom: async () => undefined,
        }}
      >
        {children}
      </RoomContext.Provider>
    </RoomCodeContextProvider>
  )
  const { result, rerender } = renderHook(() => useRoomCode(), { wrapper })
  act(() => result.current.login())
  expect(result.current.loggedIn).toBe(true)
  room = { ...room, timesPlayed: 2 }
  rerender()
  expect(result.current.loggedIn).toBe(true)
  room = { ...room, id: 'room-b' }
  rerender()
  expect(result.current.loggedIn).toBe(false)
  act(() => result.current.login())
  room = { ...room, id: 'room-a' }
  rerender()
  expect(result.current.loggedIn).toBe(true)
})

test('a picked emoji has a name in both the choices and the code', () => {
  render(
    <Translation>
      <RoomCode roomCode="deciduous_tree,snail,game_die" />
    </Translation>,
  )
  const [firstChoice] = screen.getAllByRole('checkbox')
  const name = firstChoice.closest('label')?.querySelector('img')?.alt

  fireEvent.click(firstChoice)

  expect(name).toBeTruthy()
  expect(screen.getAllByRole('checkbox', { name })).toHaveLength(2)
})
