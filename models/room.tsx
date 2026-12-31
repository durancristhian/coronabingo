import { Player } from '~/interfaces/models/Player'
import { Room, RoomBase } from '~/interfaces/models/Room'
import playerApi from '~/models/player'
import { changeSetup } from '~/models/setup'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import { roomsRef, runTransaction, Timestamp } from '~/utils/firebase'

const defaultRoomData: RoomBase = {
  activateAdminCode: false,
  adminId: '',
  bingoSpinner: true,
  code: '',
  confettiType: '',
  date: Timestamp.now(),
  hideNumbersMeaning: false,
  locked: false,
  name: '',
  readyToPlay: false,
  selectedNumbers: [],
  soundToPlay: '',
  soundCommandId: '',
  streamerView: false,
  timesPlayed: 1,
}

const createRoom = async (room: Partial<RoomBase>) => {
  const roomDoc = roomsRef.doc()
  const roomId = roomDoc.id
  const createdAt = new Date()

  await roomDoc.set(
    Object.assign({}, defaultRoomData, room, {
      date: Timestamp.fromDate(createdAt),
    }),
  )

  return { createdAt, roomId }
}

const resetGameData = (): Pick<
  RoomBase,
  'selectedNumbers' | 'soundToPlay' | 'soundCommandId' | 'confettiType'
> => ({
  selectedNumbers: [],
  soundToPlay: '',
  soundCommandId: '',
  confettiType: '',
})

const startGame = (room: Room, players: Player[], assignments: string[]) =>
  changeSetup(room, (transaction, current) => {
    transaction.update(room.ref, {
      ...defaultRoomData,
      ...current,
      ...resetGameData(),
      // What this screen shows, even if it is still being saved. Rooms of May
      // 2020 may lack the two fields with a default.
      activateAdminCode: room.activateAdminCode ?? false,
      adminId: room.adminId,
      bingoSpinner: room.bingoSpinner,
      hideNumbersMeaning: room.hideNumbersMeaning ?? false,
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

/** Says whether it restarted this game, or the room ignored the change. */
const restartGame = (room: Room) => {
  let attempted = false
  return runTransaction(async transaction => {
    const snapshot = await transaction.get(room.ref)
    const current = snapshot.data() as RoomBase | undefined
    // Another device may have restarted it already, or even started the next.
    if (!current?.readyToPlay || current.timesPlayed !== room.timesPlayed) {
      // Unless it was this one: Firestore runs again when an answer is lost.
      return attempted
    }
    transaction.update(room.ref, {
      ...resetGameData(),
      readyToPlay: false,
      timesPlayed: (room.timesPlayed || 1) + 1,
    })
    attempted = true
    return true
  })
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
  clearSound,
  createRoom,
  startGame,
  restartGame,
}

export default roomApi
export { defaultRoomData }
