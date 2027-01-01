import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef, useState } from 'react'
import { Ball } from '~/components/Balls'
import Button from '~/components/Button'
import Checkbox from '~/components/Checkbox'
import { MegaphoneIcon } from '~/components/icons'
import Message from '~/components/Message'
import Modal from '~/components/Modal'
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

const DESCRIPTION = 'announce-description'
const WARNING = 'announce-warning'

const getNumbers = (candidates: Candidate[]) => [
  ...new Set(candidates.map(({ completedWith }) => completedWith)),
]

interface Props {
  /** In the order their numbers were called. */
  candidates: Candidate[]
  /** Someone already won it, so nobody here was the first. */
  hasWinners: boolean
  onClose: () => void
  room: Room
  /** The numbers on the screen, newest first. */
  seen: number[]
  type: PrizeType
}

/** The host decides who won, because only they heard who claimed it. */
export default function AnnouncePrize({
  candidates,
  hasWinners,
  onClose,
  room,
  seen,
  type,
}: Props) {
  const { lang, t } = useTranslation()
  const { pending, run } = usePendingOperation()
  const acceptsTaps = useDelayedTaps()
  const attempt = useRef<AbortController>()
  const [error, setError] = useState('')
  // The room can bring the winners before the save answers: the dialog does not
  // change until then.
  const shown = useRef({ hasWinners, people: candidates })
  if (!pending) shown.current = { hasWinners, people: candidates }
  const { people } = shown.current
  // Decided on opening. People can claim by themselves meanwhile, and the same
  // tap must never announce someone else.
  const [only] = useState(
    candidates.length === 1 ? candidates[0].id : undefined,
  )
  const [chosen, setChosen] = useState(() =>
    // A tie is clear. Otherwise a hurried tap would announce too many.
    getNumbers(candidates).length === 1 ? candidates.map(({ id }) => id) : [],
  )
  const winners = people.filter(({ id }) => chosen.includes(id))
  const person = people.find(({ id }) => id === only)
  const isEmpty = only ? !person : !people.length
  const numbers = getNumbers(people)
  const isTie = people.length > 1 && numbers.length === 1

  // Closing the dialog cancels what has not been saved.
  useEffect(() => () => attempt.current?.abort(), [])

  useEffect(() => {
    if (isEmpty) onClose()
  }, [isEmpty])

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
              seen,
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
        onClose()
      } catch {
        setError('announce-error')
        log('error')
      }
    })

  if (isEmpty) return null

  const title = person
    ? t(`playerId:prizes.${type}.announce-one`, { name: person.name })
    : t(
        `playerId:prizes.${type}.${
          shown.current.hasWinners ? 'who-else' : 'who'
        }`,
      )

  return (
    <Modal
      aria={{ describedby: `${DESCRIPTION} ${WARNING}` }}
      contentLabel={title}
      isOpen
      onRequestClose={onClose}
      title={title}
    >
      <div id={DESCRIPTION}>
        {person ? (
          <p>
            {t('playerId:prizes.completed-with', {
              number: person.completedWith,
            })}
          </p>
        ) : (
          !isTie && <p>{t('playerId:prizes.announce-intro')}</p>
        )}
      </div>
      {!person && (
        <PeopleScroll
          count={people.length}
          label={t(`playerId:prizes.${type}.who`)}
        >
          {numbers.map((number, index) => (
            <fieldset className="cb-announce-group" key={number}>
              <legend>
                <span aria-hidden="true">
                  <Ball number={number} />
                </span>
                <span>
                  {t(
                    `playerId:prizes.${
                      isTie
                        ? 'completed-same'
                        : index || shown.current.hasWinners
                        ? 'group'
                        : 'group-first'
                    }`,
                    { number },
                  )}
                </span>
              </legend>
              {people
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
      <p className="mt-4" id={WARNING}>
        {t('playerId:prizes.announce-warning')}
      </p>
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
    </Modal>
  )
}
