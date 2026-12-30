import React, { ReactNode } from 'react'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Players from '~/components/Players'
import { PlayersContextProvider } from '~/contexts/Players'
import usePlayers from '~/hooks/usePlayers'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { roomFixture, routerFixture, Translation } from './fixtures'
import { database } from './database'

let newPlayers = 0
const hostRestored = vi.fn()
const room = roomFixture({
  adminId: 'host',
  id: 'a',
  ref: ({
    collection: () => ({ doc: () => ({ id: `new-${++newPlayers}` }) }),
  } as unknown) as Room['ref'],
})

/** Room setup with a controlled list and one controlled commit per change. */
async function openSetup() {
  let next!: (value: unknown) => void
  let fail!: (error: Error) => void
  const commits: { reject: (error: Error) => void; resolve: () => void }[] = []
  database.doc.mockReturnValue({
    collection: () => ({
      onSnapshot: (
        _options: unknown,
        onNext: typeof next,
        onError: typeof fail,
      ) => {
        next = onNext
        fail = onError
        return vi.fn()
      },
    }),
  })
  database.runTransaction.mockImplementation(
    () =>
      new Promise<void>((resolve, reject) => {
        commits.push({ reject, resolve })
      }),
  )
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Translation
      router={routerFixture({
        pathname: '/room/[roomId]/admin',
        query: { roomId: 'a' },
      })}
    >
      <PlayersContextProvider>{children}</PlayersContextProvider>
    </Translation>
  )
  function Setup() {
    const { adding, addPlayer, notAdded, players, removePlayer } = usePlayers()
    return (
      <Players
        adding={adding}
        addPlayer={addPlayer}
        notAdded={notAdded}
        onHostRestored={hostRestored}
        players={players}
        removePlayer={removePlayer}
        room={room}
        isFormDisabled={false}
      />
    )
  }
  return {
    cached: () =>
      act(() =>
        next({
          metadata: { fromCache: true, hasPendingWrites: false },
          docs: [],
        }),
      ),
    commits,
    fail: (error: Error) => act(() => fail(error)),
    hook: () => renderHook(() => usePlayers(), { wrapper }),
    ready: () => waitFor(() => expect(next).toBeDefined()),
    show: () => render(<Setup />, { wrapper }),
    snapshot: (...names: string[]) =>
      act(() =>
        next({
          metadata: { hasPendingWrites: false },
          docs: names.map(name => ({
            exists: true,
            id: name,
            ref: {},
            data: () => ({ name, tickets: '1,2' }),
          })),
        }),
      ),
  }
}

const row = (name: string) => {
  const element = screen.getByText(name).closest<HTMLElement>('.cb-player-row')
  if (!element) throw new Error(`${name} row is missing`)
  return within(element)
}
const removeButton = (name: string) =>
  row(name).getByRole('button', { name: /^Remove / })
const nameField = () => screen.getByRole('textbox', { name: 'Name *' })
const add = (name: string) => {
  fireEvent.change(nameField(), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: 'Add player' }))
}

test('a denied player deletion keeps the player and offers a retry', async () => {
  const setup = await openSetup()
  setup.show()
  await setup.ready()
  setup.snapshot('Alice')
  fireEvent.click(removeButton('Alice'))
  await waitFor(() => expect(setup.commits).toHaveLength(1))
  // Changes from other devices arrive while the deletion is on its way.
  setup.snapshot('Alice', 'Charlie')
  expect(screen.getByText('Alice')).toBeVisible()
  await act(async () => {
    setup.commits[0].reject(new Error('Permission denied'))
  })
  expect(screen.getByRole('alert')).toHaveTextContent(/couldn't remove/i)
  expect(removeButton('Alice')).toBeEnabled()
  fireEvent.click(removeButton('Alice'))
  await waitFor(() => expect(setup.commits).toHaveLength(2))
  await act(async () => setup.commits[1].resolve())
  expect(screen.queryByText('Alice')).not.toBeInTheDocument()
  expect(screen.getByText('Charlie')).toBeVisible()
})

test('removing someone can be undone, also for the host', async () => {
  const setup = await openSetup()
  setup.show()
  await setup.ready()
  setup.snapshot('host', 'Zoe')
  fireEvent.click(removeButton('host'))
  await waitFor(() => expect(setup.commits).toHaveLength(1))
  await act(async () => setup.commits[0].resolve())
  const undo = screen.getByRole('button', { name: 'Undo' })
  expect(undo).toHaveFocus()
  expect(undo).toHaveAccessibleDescription('You removed host.')
  fireEvent.click(undo)
  await waitFor(() => expect(setup.commits).toHaveLength(2))
  expect(document.activeElement).toHaveAttribute('id', 'players-list')
  await act(async () => setup.commits[1].resolve())
  expect(screen.getByText('host')).toBeVisible()
  expect(hostRestored).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'host' }),
  )
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()

  // It is only for the last change: another one takes it away.
  fireEvent.click(removeButton('Zoe'))
  await waitFor(() => expect(setup.commits).toHaveLength(3))
  await act(async () => setup.commits[2].resolve())
  expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible()
  add('Bruno')
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
})

test('several people can be added while the first is still being saved', async () => {
  const setup = await openSetup()
  setup.show()
  await setup.ready()
  setup.snapshot('Alice')
  add('  Bruno ')
  await waitFor(() => expect(screen.getByText('Bruno')).toBeInTheDocument())
  expect(nameField()).toBeEnabled()
  add('Carla')
  await waitFor(() => expect(setup.commits).toHaveLength(2))
  expect(row('Bruno').getByText('Saving...')).toBeInTheDocument()
  expect(removeButton('Bruno')).toBeDisabled()
  await act(async () => setup.commits.forEach(commit => commit.resolve()))
  for (const name of ['Alice', 'Bruno', 'Carla']) {
    expect(screen.getAllByText(name)).toHaveLength(1)
    expect(removeButton(name)).toBeEnabled()
  }
  expect(screen.queryByText('Saving...')).not.toBeInTheDocument()
})

test('people who could not be saved are named and nothing typed is lost', async () => {
  const setup = await openSetup()
  setup.show()
  await setup.ready()
  setup.snapshot('Alice')
  add('Bruno')
  add('Carla')
  await waitFor(() => expect(setup.commits).toHaveLength(2))
  fireEvent.change(nameField(), { target: { value: 'Di' } })
  await act(async () =>
    setup.commits.forEach(commit => commit.reject(new Error('Offline'))),
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Bruno, Carla')
  expect(nameField()).toHaveValue('Di')
  expect(document.querySelectorAll('.cb-player-row')).toHaveLength(1)
  // Adding one again leaves only the other to fix.
  add('Bruno')
  expect(screen.getByRole('alert')).toHaveTextContent(/: Carla\./)
})

test('a snapshot older than a confirmed change does not undo it', async () => {
  const setup = await openSetup()
  const { result } = setup.hook()
  const names = () => result.current.players.map(player => player.name)
  await setup.ready()
  setup.snapshot('Alice', 'Bruno')
  await act(async () => {
    const removal = result.current.removePlayer(room, { id: 'Bruno' } as Player)
    const addition = result.current.addPlayer(room, 'Carla')
    setup.commits.forEach(commit => commit.resolve())
    await Promise.all([removal, addition])
  })
  expect(names()).toEqual(['Alice', 'Carla'])
  setup.snapshot('Alice', 'Bruno')
  expect(names()).toEqual(['Alice', 'Carla'])
  expect(result.current.adding).toEqual([])
  // Losing the connection publishes the cache, which may be older too.
  setup.cached()
  expect(names()).toEqual(['Alice', 'Carla'])
})

test('someone added here and removed elsewhere leaves with a later snapshot', async () => {
  const setup = await openSetup()
  const { result } = setup.hook()
  await setup.ready()
  setup.snapshot('Alice')
  await act(async () => {
    const addition = result.current.addPlayer(room, 'Carla')
    setup.commits[0].resolve()
    await addition
  })
  expect(result.current.players).toHaveLength(2)
  const now = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(now + 6000)
  setup.snapshot('Alice')
  expect(result.current.players).toHaveLength(1)
})

test('a removal elsewhere counts even when our save is confirmed late', async () => {
  const setup = await openSetup()
  const { result } = setup.hook()
  await setup.ready()
  setup.snapshot('Alice')
  let addition: Promise<unknown> | undefined
  act(() => {
    addition = result.current.addPlayer(room, 'Carla')
  })
  // The snapshot with her arrives before the confirmation.
  setup.snapshot('Alice', `new-${newPlayers}`)
  await act(async () => {
    setup.commits[0].resolve()
    await addition
  })
  setup.snapshot('Alice')
  expect(result.current.players.map(player => player.name)).toEqual(['Alice'])
})

test('someone whose save fails after leaving the form is still named', async () => {
  const setup = await openSetup()
  const { result } = setup.hook()
  await setup.ready()
  setup.snapshot('Alice')
  let addition: Promise<unknown> = Promise.resolve()
  act(() => {
    addition = result.current.addPlayer(room, 'Bruno')
  })
  expect(result.current.adding).toHaveLength(1)
  await act(async () => {
    setup.commits[0].reject(new Error('Offline'))
    await expect(addition).rejects.toThrow('Offline')
  })
  expect(result.current.notAdded).toEqual(['Bruno'])
  // Added from another device meanwhile: nothing left to fix.
  setup.snapshot('Alice', 'Bruno')
  expect(result.current.notAdded).toEqual([])
})

test('blank and repeated names cannot be added', async () => {
  const setup = await openSetup()
  setup.show()
  await setup.ready()
  setup.snapshot('Alice')
  const button = screen.getByRole('button', { name: 'Add player' })
  for (const value of ['   ', ' Alice ']) {
    fireEvent.change(nameField(), { target: { value } })
    expect(button).toBeDisabled()
  }
})

test('settling a removal preserves a failed roster subscription until a valid snapshot', async () => {
  const setup = await openSetup()
  const { result } = setup.hook()
  await setup.ready()
  setup.snapshot('Alice')
  let removal = Promise.resolve()
  act(() => {
    removal = result.current.removePlayer(room, { id: 'Alice' } as Player)
  })
  await waitFor(() => expect(setup.commits).toHaveLength(1))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  setup.fail(new Error('Listener permission denied'))
  expect(result.current.error).toBe(true)
  await act(async () => {
    setup.commits[0].resolve()
    await removal
  })
  expect(result.current.error).toBe(true)
  setup.snapshot()
  expect(result.current.error).toBe(false)
  expect(result.current.players).toEqual([])
})
