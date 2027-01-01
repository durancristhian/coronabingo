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
import { getBestChance, isPrizeOpen, PRIZE_TYPES } from '~/utils/prizes'

const ICONS = { bingo: <TrophyIcon />, line: <CardRowIcon /> }
/** Naming more would repeat the card. */
const NAMED_NUMBERS = 2

interface Answer {
  id: number
  key: string
  on?: string
  type?: PrizeType
  values?: Record<string, number>
}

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
  // Any change in the numbers ends what was said about them.
  const numbersShown = revealed.join()
  // The next ball can show while a claim is on its way.
  const latest = useRef(numbersShown)
  latest.current = numbersShown
  const [checking, setChecking] = useState<PrizeType>()
  const locked = useRef(false)
  // The room takes a moment to bring back a claim this device saved.
  const [saved, setSaved] = useState<{ on: string; type: PrizeType }>()
  // The key, because the language can change while it shows.
  const [answer, setAnswer] = useState<Answer>({ id: 0, key: '' })
  const tickets = getTickets(player.tickets, room.ticketsVersion)
  if (!tickets) return null

  const reply = (
    type: PrizeType,
    key: string,
    values?: Record<string, number>,
  ) =>
    setAnswer(({ id }) => ({
      id: id + 1,
      key,
      on: latest.current,
      type,
      values,
    }))

  const hasWon = (type?: PrizeType) =>
    prizes.some(prize => prize.type === type && prize.playerId === player.id)

  const explainMissing = (type: PrizeType, missing: number[]) => {
    const isLong = missing.length > NAMED_NUMBERS
    reply(type, `${type}.${isLong ? 'missing-many' : 'missing'}`, {
      count: missing.length,
      first: missing[0],
      second: missing[1],
    })
  }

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
      explainMissing(type, missing)
      log('not_yet')
      return
    }

    locked.current = true
    setChecking(type)
    setAnswer(({ id }) => ({ id, key: '' }))
    try {
      const won = await giveUpInTime(new AbortController(), signal =>
        roomApi.claimPrize(
          room,
          {
            seen: revealed,
            type,
            winners: [{ name: player.name, numbers, playerId: player.id }],
          },
          signal,
        ),
      )
      if (won) setSaved({ on: numbersShown, type })
      if (won === false) reply(type, 'late')
      if (won !== undefined) log(won ? 'won' : 'late')
    } catch {
      reply(type, 'claim-error')
      log('error')
    } finally {
      locked.current = false
      setChecking(undefined)
    }
  }

  return (
    <Box className="mt-4">
      <h2 className="visually-hidden">{t('playerId:prizes.title')}</h2>
      <div className="cb-claims">
        {PRIZE_TYPES.map(type => {
          const winners = prizes.filter(prize => prize.type === type)
          const isMine =
            hasWon(type) || (saved?.type === type && saved.on === numbersShown)
          const isOpen = isPrizeOpen(prizes, type, revealed)
          const isShared = isOpen && !isMine && !!winners.length
          const isChecking = checking === type
          let hint = isShared ? 'shared-hint' : 'hint'
          if (isMine) hint = 'yours'
          else if (!isOpen) hint = winners.length ? 'over' : 'closed-by-bingo'

          return (
            <div key={type}>
              <Button
                aria-describedby={`claim-${type}-hint`}
                // One at a time: the bingo would close a line still being checked.
                aria-disabled={isMine || !isOpen || !!checking}
                className="w-full"
                color={isShared ? 'yellow' : 'green'}
                iconLeft={ICONS[type]}
                id={`claim-${type}`}
                onClick={() => {
                  if (!isMine && isOpen && !checking) void claim(type)
                }}
                onKeyDown={ignoreHeldEnter}
              >
                {isChecking ? (
                  // Smaller, to fit next to the icon in the narrowest column.
                  <span className="text-sm">
                    {t('playerId:prizes.checking')}
                  </span>
                ) : (
                  t(
                    isShared
                      ? 'playerId:prizes.me-too'
                      : `playerId:prizes.${type}.claim`,
                  )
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
          {PRIZE_TYPES.map(type => {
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
        {answer.key && answer.on === numbersShown && !hasWon(answer.type) && (
          // A new node, so the same answer to another tap is read out again.
          <div className="mt-4" key={answer.id}>
            <Message
              type={answer.key === 'claim-error' ? 'error' : 'information'}
            >
              {t(`playerId:prizes.${answer.key}`, answer.values)}
            </Message>
          </div>
        )}
      </div>
    </Box>
  )
}
