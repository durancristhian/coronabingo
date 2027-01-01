import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { Fragment, useEffect, useRef, useState } from 'react'
import Balls from '~/components/Balls'
import Button from '~/components/Button'
import Checkbox from '~/components/Checkbox'
import { MegaphoneIcon } from '~/components/icons'
import Message from '~/components/Message'
import PeopleScroll from '~/components/PeopleScroll'
import useDelayedTaps from '~/hooks/useDelayedTaps'
import usePendingOperation from '~/hooks/usePendingOperation'
import { PrizeType, Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getPrizeClaimedEventParams } from '~/utils/analyticsEvents'
import { giveUpInTime } from '~/utils/giveUpInTime'
import { logEvent } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'
import { Candidate } from '~/utils/prizes'

interface Props {
  /** In the order their numbers were called. */
  candidates: Candidate[]
  descriptionId: string
  /** Someone already won it, so nobody here was the first. */
  hasWinners: boolean
  onAnnounced: () => void
  room: Room
  turn: number
  type: PrizeType
}

/** The host decides who won, because only they heard who claimed it. */
export default function AnnouncePrize({
  candidates,
  descriptionId,
  hasWinners,
  onAnnounced,
  room,
  turn,
  type,
}: Props) {
  const { lang, t } = useTranslation()
  const numbers = [...new Set(candidates.map(item => item.completedWith))]
  const isTie = numbers.length === 1
  const isOne = candidates.length === 1
  // A tie is clear. Otherwise a hurried tap would announce too many.
  const [chosen, setChosen] = useState(
    isTie ? candidates.map(({ id }) => id) : [],
  )
  const [error, setError] = useState('')
  const { pending, run } = usePendingOperation()
  const acceptsTaps = useDelayedTaps()
  const attempt = useRef<AbortController>()
  const winners = candidates.filter(({ id }) => isOne || chosen.includes(id))

  // Closing the dialog cancels what has not been saved.
  useEffect(() => () => attempt.current?.abort(), [])

  const announce = () =>
    run(async () => {
      if (!winners.length) {
        setError('announce-nobody')
        return
      }
      setError('')
      const current = new AbortController()
      attempt.current = current
      const log = (result: 'error' | 'late' | 'won') =>
        logEvent(
          'prize_claimed',
          getPrizeClaimedEventParams({
            claimedBy: 'host',
            language: lang,
            playNumber: room.timesPlayed,
            prize: type,
            result,
          }),
        )
      try {
        const won = await giveUpInTime(current, signal =>
          roomApi.claimPrize(
            room,
            {
              seen: turn,
              type,
              winners: winners.map(({ id, name, numbers }) => ({
                name,
                numbers,
                playerId: id,
              })),
            },
            signal,
          ),
        )
        if (won !== undefined) log(won ? 'won' : 'late')
        onAnnounced()
      } catch {
        setError('announce-error')
        log('error')
      }
    })

  return (
    <Fragment>
      <div id={descriptionId}>
        {isOne && (
          <p>
            {t('playerId:prizes.completed-with', {
              number: candidates[0].completedWith,
            })}
          </p>
        )}
        {!isTie && <p>{t('playerId:prizes.announce-intro')}</p>}
      </div>
      {!isOne && (
        <PeopleScroll
          count={candidates.length}
          label={t(`playerId:prizes.${type}.who`)}
        >
          {numbers.map((number, index) => (
            <fieldset className="cb-announce-group" key={number}>
              <legend>
                <Balls numbers={[number]} />
                <span>
                  {t(
                    `playerId:prizes.${
                      isTie
                        ? 'completed-same'
                        : index || hasWinners
                        ? 'group'
                        : 'group-first'
                    }`,
                    { number },
                  )}
                </span>
              </legend>
              {candidates
                .filter(({ completedWith }) => completedWith === number)
                .map(({ id, name }) => (
                  <div data-person key={id}>
                    <Checkbox
                      disabled={pending}
                      id={`winner-${id}`}
                      label={name}
                      onChange={value => {
                        setError('')
                        setChosen(current =>
                          value
                            ? [...current, id]
                            : current.filter(item => item !== id),
                        )
                      }}
                      value={chosen.includes(id)}
                    />
                  </div>
                ))}
            </fieldset>
          ))}
        </PeopleScroll>
      )}
      <p className="mt-4">{t('playerId:prizes.announce-warning')}</p>
      {error && (
        <div role="alert" className="mt-4">
          <Message type="error">{t(`playerId:prizes.${error}`)}</Message>
        </div>
      )}
      <div
        className={classnames(['mt-8', !acceptsTaps && 'pointer-events-none'])}
      >
        <Button
          aria-disabled={pending}
          className="w-full"
          color="green"
          iconLeft={<MegaphoneIcon />}
          id="announce-prize"
          onClick={() => void announce()}
          onKeyDown={ignoreHeldEnter}
        >
          {t(`playerId:prizes.${pending ? 'announcing' : 'announce-confirm'}`)}
        </Button>
      </div>
    </Fragment>
  )
}
