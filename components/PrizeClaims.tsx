import useTranslation from 'next-translate/useTranslation'
import { useRef, useState } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import { CardRowIcon, CheckIcon, TrophyIcon } from '~/components/icons'
import Message from '~/components/Message'
import { AnalyticsClaimResult } from '~/interfaces/analytics/Events'
import { Player } from '~/interfaces/models/Player'
import { Prize, PrizeType, Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getPrizeClaimedEventParams } from '~/utils/analyticsEvents'
import { getTickets } from '~/utils/getTickets'
import { giveUpInTime } from '~/utils/giveUpInTime'
import { logEvent } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'
import { joinNames } from '~/utils/joinNames'
import { getBestChance, isPrizeOpen } from '~/utils/prizes'

const PRIZES: PrizeType[] = ['line', 'bingo']
const ICONS = { bingo: <TrophyIcon />, line: <CardRowIcon /> }
/** Naming more would repeat the card. */
const NAMED_NUMBERS = 2

interface Props {
  player: Player
  prizes: Prize[]
  revealed: number[]
  room: Room
}

/**
 * Where each person says that they won. The buttons look the same whether the
 * card is complete or not: noticing it is part of the game.
 */
export default function PrizeClaims({ player, prizes, revealed, room }: Props) {
  const { lang, t } = useTranslation()
  const [turn] = revealed
  const [checking, setChecking] = useState<PrizeType>()
  const locked = useRef(false)
  // The room takes a moment to bring back a claim this device saved.
  const [saved, setSaved] = useState<{ turn: number; type: PrizeType }>()
  const [answer, setAnswer] = useState({ id: 0, text: '', turn })
  const tickets = getTickets(player.tickets, room.ticketsVersion)
  if (!tickets) return null

  const reply = (text: string) =>
    setAnswer(({ id }) => ({ id: id + 1, text, turn }))

  const explainMissing = (type: PrizeType, missing: number[]) =>
    missing.length > NAMED_NUMBERS
      ? t(`playerId:prizes.${type}.missing-many`, { count: missing.length })
      : t(`playerId:prizes.${type}.missing`, {
          count: missing.length,
          first: missing[0],
          second: missing[1],
        })

  const claim = async (type: PrizeType) => {
    if (locked.current) return
    const log = (result: AnalyticsClaimResult) =>
      logEvent(
        'prize_claimed',
        getPrizeClaimedEventParams({
          claimedBy: 'player',
          language: lang,
          playNumber: room.timesPlayed,
          prize: type,
          result,
        }),
      )
    const { missing, numbers } = getBestChance(type, tickets, revealed)
    if (missing.length) {
      reply(explainMissing(type, missing))
      log('not_yet')
      return
    }

    locked.current = true
    setChecking(type)
    reply('')
    try {
      const won = await giveUpInTime(new AbortController(), signal =>
        roomApi.claimPrize(
          room,
          {
            seen: turn,
            type,
            winners: [{ name: player.name, numbers, playerId: player.id }],
          },
          signal,
        ),
      )
      if (won) setSaved({ turn, type })
      if (won === false) reply(t('playerId:prizes.late'))
      if (won !== undefined) log(won ? 'won' : 'late')
    } catch {
      reply(t('playerId:prizes.claim-error'))
      log('error')
    } finally {
      locked.current = false
      setChecking(undefined)
    }
  }

  return (
    <Box>
      <h2 className="visually-hidden">{t('playerId:prizes.title')}</h2>
      <div className="cb-claims">
        {PRIZES.map(type => {
          const winners = prizes.filter(prize => prize.type === type)
          const isMine =
            winners.some(({ playerId }) => playerId === player.id) ||
            (saved?.type === type && saved.turn === turn)
          const isOpen = isPrizeOpen(prizes, type, [
            turn,
            room.selectedNumbers[0],
          ])
          const isShared = isOpen && !isMine && !!winners.length
          const isChecking = checking === type
          let hint = isShared ? 'shared-hint' : 'hint'
          if (isMine) hint = 'yours'
          else if (!isOpen) hint = winners.length ? 'over' : 'closed-by-bingo'

          return (
            <div key={type}>
              <Button
                aria-describedby={`claim-${type}-hint`}
                aria-disabled={isMine || !isOpen || isChecking}
                className="w-full"
                color={isShared ? 'yellow' : 'green'}
                iconLeft={isChecking ? null : ICONS[type]}
                id={`claim-${type}`}
                onClick={() => {
                  if (!isMine && isOpen) void claim(type)
                }}
                onKeyDown={ignoreHeldEnter}
              >
                {isChecking
                  ? t('playerId:prizes.checking')
                  : t(
                      isShared
                        ? 'playerId:prizes.me-too'
                        : `playerId:prizes.${type}.claim`,
                    )}
              </Button>
              <p className="cb-claim-hint" id={`claim-${type}-hint`}>
                {t(`playerId:prizes.${type}.${hint}`)}
              </p>
            </div>
          )
        })}
      </div>
      {!!prizes.length && (
        <ul className="cb-claimed">
          {PRIZES.map(type => {
            const names = prizes
              .filter(prize => prize.type === type)
              .map(({ name }) => name)

            return (
              !!names.length && (
                <li key={type}>
                  <CheckIcon />
                  <span>
                    {t(`playerId:prizes.${type}.claimed`, {
                      count: names.length,
                      names: joinNames(names, lang),
                    })}
                  </span>
                </li>
              )
            )
          })}
        </ul>
      )}
      <div role="status">
        {answer.text && answer.turn === turn && (
          // A new node, so the same answer to another tap is read out again.
          <div className="mt-4" key={answer.id}>
            <Message type="information">{answer.text}</Message>
          </div>
        )}
      </div>
    </Box>
  )
}
