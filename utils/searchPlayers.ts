import { Player } from '~/interfaces/models/Player'

const COMBINING_MARKS = /[\u0300-\u036f]/g

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()

// Every written word must appear somewhere in the name, in any order. The
// index is the position in the full list, so it does not change while filtering.
export const searchPlayers = (players: Player[], search: string) => {
  const words = normalize(search)
    .split(/\s+/)
    .filter(Boolean)

  return players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => {
      const name = normalize(player.name)
      return words.every(word => name.includes(word))
    })
}
