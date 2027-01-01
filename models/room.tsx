import { Player } from '~/interfaces/models/Player'
import { Prize, PrizeType, Room, RoomBase } from '~/interfaces/models/Room'
import playerApi from '~/models/player'
import { changeSetup, Transaction } from '~/models/setup'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import { getPrizes, isPrizeOpen } from '~/utils/prizes'
import { roomsRef, runTransaction, Timestamp } from '~/utils/firebase'

/** What a new game clears. */
const clearedGame = {
  prizes: [],
  selectedNumbers: [],
  soundToPlay: '',
  soundCommandId: '',
  confettiType: '' as const,
}

const defaultRoomData: RoomBase = {
  ...clearedGame,
  activateAdminCode: false,
  adminId: '',
  bingoSpinner: true,
  code: '',
  date: Timestamp.now(),
  hideNumbersMeaning: false,
  locked: false,
  name: '',
  readyToPlay: false,
  timesPlayed: 1,
}

const createRoom = async (room: Partial<RoomBase>) => {
  const roomDoc = roomsRef.doc()
  const roomId = roomDoc.id
  const createdAt = new Date()

  await roomDoc.set(
    Object.assign({}, defaultRoomData, room, {
      date: Timestamp.fromDate(createdAt),
      // Not a default: the next start would turn it on in earlier rooms.
      prizeClaims: true,
    }),
  )

  return { createdAt, roomId }
}

const startGame = (room: Room, players: Player[], assignments: string[]) =>
  changeSetup(room, (transaction, current) => {
    transaction.update(room.ref, {
      ...defaultRoomData,
      ...current,
      ...clearedGame,
      // What this screen shows, even if it is still being saved. Rooms of May
      // 2020 may lack the two fields with a default.
      activateAdminCode: room.activateAdminCode ?? false,
      adminId: room.adminId,
      bingoSpinner: room.bingoSpinner,
      hideNumbersMeaning: room.hideNumbersMeaning ?? false,
      prizeClaims: room.prizeClaims ?? false,
      readyToPlay: true,
      // Our own cards, dealt in this same write.
      ticketsVersion: 2,
    })
    // Updating fails for someone removed meanwhile, instead of restoring them.
    players.forEach((player, index) => {
      transaction.update(
        player.ref,
        playerApi.prepareForGame(assignments[index]),
      )
    })
  })

/** Says whether it ended this game, or the room ignored the change. */
const endGame = (
  room: Room,
  end: (transaction: Transaction, next: Partial<RoomBase>) => void,
  isOurs?: (transaction: Transaction) => Promise<boolean>,
) => {
  let attempted = false
  return runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    // Another device may have ended it already, or even started the next.
    if (!current?.readyToPlay || current.timesPlayed !== room.timesPlayed) {
      // Unless it was this one: Firestore runs again when an answer is lost,
      // and also when another device wins.
      return attempted && (!isOurs || isOurs(transaction))
    }
    end(transaction, {
      ...clearedGame,
      timesPlayed: (room.timesPlayed || 1) + 1,
    })
    attempted = true
    return true
  })
}

/** Back to room setup, where people and options can change. */
const restartGame = (room: Room) =>
  endGame(room, (transaction, next) => {
    transaction.update(room.ref, { ...next, readyToPlay: false })
  })

/**
 * Starts the next game in one step, with everyone in the room and the same
 * options. Returns how many people play, or nothing when the room ignored it.
 * Once cancelled it writes nothing, even if the connection comes back later,
 * unless the save was already on its way.
 */
const replayGame = async (
  room: Room,
  assignments: string[],
  signal: AbortSignal,
) => {
  // The list cannot change during a game. Asking the server fails at once when
  // Firestore knows that there is no connection.
  const { docs } = await room.ref
    .collection('players')
    .get({ source: 'server' })
  const replayed = await endGame(
    room,
    (transaction, next) => {
      if (signal.aborted) throw new Error('The replay was cancelled')
      // The game being played may still use the earlier cards.
      transaction.update(room.ref, { ...next, ticketsVersion: 2 })
      docs.forEach(({ ref }, index) => {
        transaction.update(ref, playerApi.prepareForGame(assignments[index]))
      })
    },
    // The cards say which device dealt them.
    async transaction =>
      (await transaction.get(docs[0].ref)).data()?.tickets === assignments[0],
  )
  return replayed ? docs.length : undefined
}

/**
 * Returns the numbers it saved, or nothing when the room ignored the change.
 * A physical draw says how the number must end, so repeating it is harmless.
 */
const changeCalledNumber = (room: Room, number?: number, called = true) => {
  let drawn: number | undefined
  return runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    // A delayed click from a previous game must never alter the next one.
    if (
      !current?.readyToPlay ||
      current.timesPlayed !== room.timesPlayed ||
      current.bingoSpinner !== room.bingoSpinner
    )
      return
    const selected = current.selectedNumbers || []
    let numbers: number[]
    if (current.bingoSpinner) {
      // Firestore runs this again when the answer to a save is lost.
      if (drawn && selected.includes(drawn)) return selected
      const missing = TICKET_NUMBERS.filter(value => !selected.includes(value))
      if (!missing.length) return
      drawn = drawn || missing[Math.floor(Math.random() * missing.length)]
      numbers = [drawn, ...selected]
    } else {
      if (number === undefined || !TICKET_NUMBERS.includes(number)) return
      if (selected.includes(number) === called) return selected
      numbers = called
        ? [number, ...selected]
        : selected.filter(value => value !== number)
    }
    transaction.update(room.ref, { selectedNumbers: numbers })
    return numbers
  })
}

interface ClaimOptions {
  type: PrizeType
  winners: Pick<Prize, 'name' | 'numbers' | 'playerId'>[]
  /** The numbers on the screen that claims, newest first. */
  seen: number[]
}

/**
 * Saves one claim, or everyone the host announces. Returns false when it was
 * too late to share the prize, and nothing when the room ignored it. Once
 * cancelled it writes nothing, unless the save was already on its way.
 */
const claimPrize = (
  room: Room,
  { seen, type, winners }: ClaimOptions,
  signal: AbortSignal,
) =>
  runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    if (
      !current?.readyToPlay ||
      !current.prizeClaims ||
      current.timesPlayed !== room.timesPlayed
    )
      return
    const called = current.selectedNumbers || []
    const prizes = getPrizes(current, called)
    // A number may have been corrected meanwhile.
    const complete = winners.filter(({ numbers }) =>
      numbers.every(number => called.includes(number)),
    )
    if (!complete.length) return
    const added = complete.filter(
      ({ playerId }) =>
        !prizes.some(
          prize => prize.type === type && prize.playerId === playerId,
        ),
    )
    // Already saved by another device, or by this one when its answer is lost.
    if (!added.length) return true
    // A claim counts for the numbers its screen showed: the next ball may have
    // been drawn while it was on its way.
    if (!isPrizeOpen(prizes, type, seen)) return false
    if (signal.aborted) throw new Error('The claim was cancelled')
    transaction.update(room.ref, {
      prizes: [
        ...prizes,
        ...added.map(({ name, numbers, playerId }) => ({
          game: current.timesPlayed,
          name,
          newest: seen[0],
          numbers,
          playerId,
          turn: seen.length,
          type,
        })),
      ],
    })
    return true
  })

const clearSound = (room: Room) =>
  runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    if (
      current?.timesPlayed === room.timesPlayed &&
      current.soundToPlay === room.soundToPlay &&
      current.soundCommandId === room.soundCommandId
    ) {
      transaction.update(room.ref, { soundToPlay: '', soundCommandId: '' })
    }
  })

const roomApi = {
  changeCalledNumber,
  claimPrize,
  clearSound,
  createRoom,
  startGame,
  replayGame,
  restartGame,
}

export default roomApi
export { defaultRoomData }
