import { useEffect, useState } from 'react'
import { Player, PlayerBase } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'

const hasMarks = (player: Player) =>
  player.tickets.split(',').some(ticketId => player[Number(ticketId)]?.length)

const report = (error: Error) => console.error(error)

/**
 * Everyone who marked a number in this game: the room may list people who never
 * came. Each person is read until their first mark, which is enough to know,
 * instead of once per mark. Mount one per game.
 */
export default function usePlayersInPlay(room: Room) {
  const [players, setPlayers] = useState<Player[]>([])

  useEffect(() => {
    const stops: (() => void)[] = []
    const add = (player: Player) =>
      setPlayers(current => [
        ...current.filter(({ id }) => id !== player.id),
        player,
      ])

    let listed = false
    const stopList = room.ref.collection('players').onSnapshot(
      // Says when the server answers: the local copy may have earlier cards.
      { includeMetadataChanges: true },
      ({ docs, metadata }) => {
        if (metadata.fromCache || listed) return
        listed = true
        stopList()
        docs.forEach(doc => {
          const { id, ref } = doc
          const player = { ...(doc.data() as PlayerBase), id, ref }
          // Without cards, someone joined too late for this game.
          if (!player.tickets) return
          if (hasMarks(player)) {
            add(player)
            return
          }
          const stop = ref.onSnapshot(snapshot => {
            const changed = { ...(snapshot.data() as PlayerBase), id, ref }
            if (!snapshot.exists || !hasMarks(changed)) return
            stop()
            add(changed)
          }, report)
          stops.push(stop)
        })
      },
      report,
    )
    stops.push(stopList)

    return () => stops.forEach(stop => stop())
  }, [])

  return players
}
