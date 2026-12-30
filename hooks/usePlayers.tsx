import { useContext } from 'react'
import { PlayersContext } from '~/contexts/Players'
import { REMOTE_DATA } from '~/interfaces/custom/RemoteData'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import playerApi from '~/models/player'
import setupApi from '~/models/setup'

export default function usePlayers() {
  const { adding, addPlayer, notAdded, removePlayer, state } = useContext(
    PlayersContext,
  )
  const players = state.type === REMOTE_DATA.SUCCESS ? state.data : []

  return {
    adding,
    addPlayer: async (room: Room, name: string) => {
      const player = playerApi.createPlayer(room, name)
      await addPlayer(room, player, setupApi.addPlayer)

      return player
    },
    error: state.type === REMOTE_DATA.FAILURE,
    loading:
      state.type === REMOTE_DATA.NOT_ASKED ||
      state.type === REMOTE_DATA.LOADING,
    notAdded: notAdded.filter(
      name => ![...players, ...adding].some(player => player.name === name),
    ),
    players,
    removePlayer: (room: Room, player: Player) =>
      removePlayer(room, player, setupApi.removePlayer),
  }
}
