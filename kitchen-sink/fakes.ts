import Router from 'next/router'
import { RoomBase, Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getPrizes, isPrizeOpen } from '~/utils/prizes'

/**
 * The app's screens run here as they are, so what they would save, send or open
 * is replaced: nothing leaves the browser. Fixtures keep their own changes, see
 * `World`.
 */
const pause = () => new Promise(resolve => setTimeout(resolve, 300))

const read = async (room: Room) =>
  (await room.ref.get()).data() as RoomBase | undefined

const newGame = async (room: Room, assignments?: string[]) => {
  const { docs } = await room.ref.collection('players').get()
  await Promise.all(
    docs.map(({ ref }, index) => ref.update({ tickets: assignments?.[index] })),
  )
  await room.ref.update({
    confettiType: '',
    prizes: [],
    readyToPlay: true,
    selectedNumbers: [],
    soundToPlay: '',
  })
  return docs.length
}

const fakeRoomApi: typeof roomApi = {
  changeCalledNumber: async (room, number, called = true) => {
    await pause()
    const selected = (await read(room))?.selectedNumbers || []
    const missing = [...Array(90).keys()]
      .map(n => n + 1)
      .filter(n => !selected.includes(n))
    const changed =
      number ?? missing[Math.floor(Math.random() * missing.length)]
    const others = selected.filter(n => n !== changed)
    const numbers = called ? [changed, ...others] : others
    await room.ref.update({ selectedNumbers: numbers })
    return numbers
  },
  claimPrize: async (room, { seen, type, winners }) => {
    await pause()
    const current = await read(room)
    if (!current) return
    const prizes = getPrizes(current, current.selectedNumbers)
    if (!isPrizeOpen(prizes, type, seen)) return false
    const added = winners.map(winner => ({
      ...winner,
      game: current.timesPlayed,
      newest: seen[0],
      turn: seen.length,
      type,
    }))
    await room.ref.update({ prizes: [...prizes, ...added] })
    return true
  },
  clearSound: room => room.ref.update({ soundCommandId: '', soundToPlay: '' }),
  createRoom: async () => {
    await pause()
    return { createdAt: new Date(), roomId: 'sala-de-prueba' }
  },
  replayGame: async (room, assignments) => {
    await pause()
    const count = await newGame(room, assignments)
    await room.ref.update({ timesPlayed: room.timesPlayed + 1 })
    return count
  },
  restartGame: async room => {
    await pause()
    await room.ref.update({
      prizes: [],
      readyToPlay: false,
      selectedNumbers: [],
    })
    return true
  },
  startGame: async (room, players, assignments) => {
    await pause()
    await newGame(room, assignments)
  },
}

/** Anything else that the browser would ask another server, or ours to keep. */
const isLocalRead = (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init)
  return (
    new URL(request.url).origin === window.location.origin &&
    ['GET', 'HEAD'].includes(request.method)
  )
}

const installed = '__kitchenSinkFakes'

export function installFakes() {
  if (typeof window === 'undefined' || installed in window) return
  Object.assign(window, { [installed]: true })

  Object.assign(roomApi, fakeRoomApi)

  const { fetch } = window
  window.fetch = async (input, init) =>
    isLocalRead(input, init)
      ? fetch(input, init)
      : new Response(null, { status: 200 })
  window.open = () => null

  // Google Analytics' own switch, in case this checkout has an id.
  Object.assign(window, {
    [`ga-disable-${process.env.GA_TRACKING_ID}`]: true,
  })

  // Screens navigate with the shared router.
  Router.ready(() => {
    if (Router.router) Router.router.push = async () => true
  })
}
