import { useRef, useState } from 'react'
import { Room } from '~/interfaces/models/Room'

/**
 * The numbers called in the room, plus an online draw that this device saved
 * and the room has not brought back yet.
 */
export default function useCalledNumbers(room: Room) {
  const game = room.timesPlayed
  const inRoom = room.selectedNumbers || []
  const [saved, setSaved] = useState({ game, numbers: [] as number[] })
  // Once the room brought a number, only the room says if it is still called.
  const brought = useRef({ game, numbers: new Set<number>() })
  if (brought.current.game !== game) {
    brought.current = { game, numbers: new Set() }
  }
  inRoom.forEach(number => brought.current.numbers.add(number))

  // Online draws only add numbers at the front: a room with nothing but the end
  // of ours is older. Any other difference is newer, and the room decides.
  const missing = saved.numbers.length - inRoom.length
  const isRoomBehind =
    room.bingoSpinner &&
    saved.game === game &&
    missing > 0 &&
    !brought.current.numbers.has(saved.numbers[0]) &&
    inRoom.every((number, index) => number === saved.numbers[missing + index])

  return {
    called: isRoomBehind ? saved.numbers : inRoom,
    showSaved: (numbers: number[]) => setSaved({ game, numbers }),
  }
}
