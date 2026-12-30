import { captureException } from '@sentry/browser'
import { useLayoutEffect, useRef, useState } from 'react'
import useRoom from '~/hooks/useRoom'
import { Ticket } from '~/interfaces/custom/Ticket'
import { Player } from '~/interfaces/models/Player'
import { FieldValue } from '~/utils/firebase'
import {
  createMark,
  forgetMark,
  isMarkOn,
  keepMark,
  readMarks,
} from '~/utils/unsavedMarks'

interface Change {
  mark: string
  /** What was on screen when the server confirmed it. */
  savedOver?: Player
}

/**
 * Shows marks before the server confirms them. A visible mark is either saved
 * or kept in this browser, so it survives a reload.
 */
export default function useCardMarks(player: Player) {
  const { room } = useRoom()
  const [changes, setChanges] = useState<Record<string, Change>>({})
  const [error, setError] = useState(false)
  const shownPlayer = useRef(player)
  shownPlayer.current = player

  // The same cards in a later game are a different game.
  const game = `${room?.id}:${player.id}:${room?.timesPlayed}:${player.tickets}:`

  const isMarked = (ticketId: number, number: number) => {
    const change = changes[`${game}${ticketId}:${number}`]
    // The player only changes when every write from this tab is in it, so the
    // first one after the confirmation decides, even if another device won.
    return change && (!change.savedOver || change.savedOver === player)
      ? isMarkOn(change.mark)
      : (player[ticketId] || []).includes(number)
  }

  const save = async (key: string, mark: string) => {
    const [ticketId, number] = key.slice(game.length).split(':')
    const finish = (change?: Change) => {
      forgetMark(key, mark)
      setChanges(({ [key]: current, ...others }) => {
        const next = current?.mark === mark ? change : current
        return next ? { ...others, [key]: next } : others
      })
    }

    try {
      await player.ref.update({
        [ticketId]: isMarkOn(mark)
          ? FieldValue.arrayUnion(Number(number))
          : FieldValue.arrayRemove(Number(number)),
      })
      finish({ mark, savedOver: shownPlayer.current })
    } catch (error) {
      finish()
      // The player subscription handles removal and replaces the cards.
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'not-found'
      )
        return
      setError(true)
      captureException(error)
    }
  }

  // Marks that an earlier visit to this game could not confirm.
  useLayoutEffect(() => {
    const kept = readMarks(game)
    if (!kept.length) return
    setChanges(current => ({
      ...current,
      ...Object.fromEntries(kept.map(([key, mark]) => [key, { mark }])),
    }))
    kept.forEach(([key, mark]) => void save(key, mark))
  }, [game])

  const getMarked = (ticket: Ticket) =>
    ticket.numbers.filter(
      (number): number is number => !!number && isMarked(ticket.id, number),
    )

  const changeMarked = (ticket: Ticket, selected: number[]) => {
    const marked = getMarked(ticket)
    const tapped = ticket.numbers.find(
      number =>
        !!number && selected.includes(number) !== marked.includes(number),
    )
    if (!tapped) return
    const key = `${game}${ticket.id}:${tapped}`
    const mark = createMark(selected.includes(tapped))
    setError(false)
    // Without a copy, a reload could lose it: show it once the server has it.
    if (keepMark(key, mark))
      setChanges(current => ({ ...current, [key]: { mark } }))
    void save(key, mark)
  }

  return { changeMarked, error, getMarked }
}
