import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime'
import { NextRouter, useRouter } from 'next/router'
import { MouseEvent, ReactNode, useMemo, useRef, useState } from 'react'
import { FlagsContext } from '~/contexts/Flags'
import { PlayerContext } from '~/contexts/Player'
import { PlayersContext } from '~/contexts/Players'
import { RoomContext } from '~/contexts/Room'
import { Flags } from '~/interfaces/contexts/Flags'
import { RemoteData, REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Player, PlayerBase } from '~/interfaces/models/Player'
import { Room, RoomBase } from '~/interfaces/models/Room'
import { PlayerData, playersData, roomData } from './fixtures'

export interface WorldProps {
  children: ReactNode
  flags?: Partial<Flags>
  /** Replaces the room with what the app has while it waits or fails. */
  remote?: 'loading' | 'failure' | 'missing'
  notAdded?: string[]
  outdated?: boolean
  pathname?: string
  playerId?: string
  players?: PlayerData[]
  room?: Partial<RoomBase>
  /** People whose saving never ends. */
  adding?: PlayerData[]
}

/** Links of the app would leave the page for screens that do save. */
const ignoreAppLinks = (event: MouseEvent) => {
  const link = (event.target as Element).closest('a')
  if (!link || link.getAttribute('href')?.startsWith('#')) return
  if (link.origin === window.location.origin) event.preventDefault()
}

/** The contexts that the app fills from Firestore, kept in this component. */
export default function World({
  adding = [],
  children,
  flags,
  notAdded = [],
  outdated = false,
  pathname = '/',
  playerId,
  players: initialPlayers = playersData,
  remote,
  room: roomChanges,
}: WorldProps) {
  const router = useRouter()
  const [room, setRoom] = useState<RoomBase>({ ...roomData, ...roomChanges })
  const latestRoom = useRef(room)
  latestRoom.current = room

  const playerRef = (id: string) =>
    (({
      id,
      update: async (changes: Partial<PlayerBase>) => {
        const { tickets } = changes
        // Marks stay on screen by themselves; only new cards change someone.
        if (!tickets) return
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        setPlayers(all => all.map(p => (p.id === id ? { ...p, tickets } : p)))
      },
    } as unknown) as Player['ref'])

  const [players, setPlayers] = useState<Player[]>(() =>
    initialPlayers.map(player => ({ ...player, ref: playerRef(player.id) })),
  )
  const latestPlayers = useRef(players)
  latestPlayers.current = players

  const roomRef = useMemo(() => {
    let added = 0
    return ({
      collection: () => ({
        // The host's list of who is playing reads it once.
        onSnapshot: (_: object, next: (people: object) => void) => {
          const timer = window.setTimeout(() =>
            next({
              docs: latestPlayers.current.map(player => ({
                data: () => player,
                id: player.id,
                ref: { ...player.ref, onSnapshot: () => () => undefined },
              })),
              metadata: { fromCache: false },
            }),
          )
          return () => window.clearTimeout(timer)
        },
        doc: () => playerRef(`persona-nueva-${++added}`),
        get: async () => ({
          docs: latestPlayers.current.map(({ ref }) => ({ ref })),
        }),
      }),
      get: async () => ({ data: () => latestRoom.current }),
      update: async (changes: Partial<RoomBase>) => {
        latestRoom.current = { ...latestRoom.current, ...changes }
        setRoom(latestRoom.current)
      },
    } as unknown) as Room['ref']
  }, [])

  const fakeRouter: NextRouter = {
    ...router,
    asPath: pathname,
    pathname,
    prefetch: async () => undefined,
    push: async () => true,
    query: {
      roomId: 'sala-de-prueba',
      ...(playerId && { playerId }),
    },
    replace: async () => true,
    route: pathname,
  }

  function answer<Data>(data: Data): RemoteData<Data> {
    if (remote === 'loading') return { type: REMOTE_DATA.LOADING }
    if (remote === 'failure') return { type: REMOTE_DATA.FAILURE }
    return { type: REMOTE_DATA.SUCCESS, data }
  }

  const content = (
    <RouterContext.Provider value={fakeRouter}>
      <RoomContext.Provider
        value={{
          outdated,
          saving: false,
          state: answer(
            remote === 'missing'
              ? null
              : { ...room, id: 'sala-de-prueba', ref: roomRef },
          ),
          updateRoom: choices => roomRef.update(choices),
        }}
      >
        <PlayersContext.Provider
          value={{
            adding: adding.map(p => ({ ...p, ref: playerRef(p.id) })),
            addPlayer: async (_, player) =>
              setPlayers(all =>
                [...all, player].sort((a, b) => a.name.localeCompare(b.name)),
              ),
            notAdded,
            removePlayer: async (_, player) =>
              setPlayers(all => all.filter(p => p.id !== player.id)),
            state: answer(players),
          }}
        >
          <PlayerContext.Provider
            value={{
              state: answer(players.find(p => p.id === playerId) || null),
            }}
          >
            {/* It only stops links; the specimens keep their own controls. */}
            {}
            <div onClickCapture={ignoreAppLinks}>{children}</div>
          </PlayerContext.Provider>
        </PlayersContext.Provider>
      </RoomContext.Provider>
    </RouterContext.Provider>
  )

  if (!flags) return content

  return (
    <FlagsContext.Provider
      value={{
        flags: { extraSounds: false, useRoomExperiments: false, ...flags },
        toggle: () => undefined,
      }}
    >
      {content}
    </FlagsContext.Provider>
  )
}
