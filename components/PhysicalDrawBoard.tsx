import useTranslation from 'next-translate/useTranslation'
import { Fragment, useEffect, useRef, useState } from 'react'
import Button from '~/components/Button'
import { TrashCanIcon } from '~/components/icons'
import Message from '~/components/Message'
import Modal from '~/components/Modal'
import SelectedNumbers from '~/components/SelectedNumbers'
import { same } from '~/hooks/useBingoCage'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { joinNames } from '~/utils/joinNames'
import { getLostPrizes, getPrizes } from '~/utils/prizes'

/**
 * Well over what a slow connection needs to save one tap or to bring it back.
 * After it, the board shows what the room says.
 */
const TRUST_FOR = 10000

interface Tap {
  number: number
  /** What the tap asked for, so that sending it twice changes nothing. */
  called: boolean
}

const without = (numbers: number[], number: number) =>
  numbers.filter(n => n !== number)

/**
 * Where the host records the balls of a physical cage. Taps show at once and
 * are saved one by one, in order: the order is part of what everyone sees.
 * Mount one per game, so nothing shown outlives it.
 */
export default function PhysicalDrawBoard({ room }: { room: Room }) {
  const { lang, t } = useTranslation()
  const inRoom = room.selectedNumbers || []
  const [unsaved, setUnsaved] = useState<Tap[]>([])
  // What the last tap left in the room, and the lists it had before.
  const [saved, setSaved] = useState<{ numbers: number[]; older: number[][] }>()
  const [error, setError] = useState(false)
  // The called number whose removal waits for an answer.
  const [removing, setRemoving] = useState<number>()
  // The first one is being saved. Hiding a tap does not take it out of here.
  const queue = useRef<Tap[]>([])
  const overdue = useRef(0)
  const latest = useRef(inRoom)
  // Lists the room brought while the current save was on its way.
  const brought = useRef<number[][]>([])
  if (!same(latest.current, inRoom)) {
    latest.current = inRoom
    brought.current.push(inRoom)
  }

  // New numbers go first, so a room with only the end of our list is older.
  // Any other difference is newer.
  const isRoomBehind =
    !!saved &&
    !same(inRoom, saved.numbers) &&
    [
      saved.numbers.slice(saved.numbers.length - inRoom.length),
      ...saved.older,
    ].some(numbers => same(inRoom, numbers))

  // Once the room catches up or moves on, only the room decides. Not in an
  // effect, which could run late and forget a save confirmed meanwhile.
  if (saved && !isRoomBehind) setSaved(undefined)

  // The room never brings our list if another host undoes it at once.
  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(
      () => setSaved(current => (current === saved ? undefined : current)),
      TRUST_FOR,
    )
    return () => window.clearTimeout(timer)
  }, [saved])

  const called = unsaved.reduce(
    (numbers, tap) =>
      tap.called ? [...numbers, tap.number] : without(numbers, tap.number),
    saved && isRoomBehind ? saved.numbers : inRoom,
  )

  /** A lost connection may say nothing for a minute: stop showing it as called. */
  const waitForSave = () => {
    window.clearTimeout(overdue.current)
    overdue.current = 0
    if (!queue.current.length) return
    overdue.current = window.setTimeout(() => {
      overdue.current = 0
      setUnsaved([])
      setError(true)
    }, TRUST_FOR)
  }

  const showSaved = (tap: Tap, before: number[], numbers: number[]) => {
    setUnsaved(current => current.filter(item => item !== tap))
    if (
      [latest.current, ...brought.current].some(list => same(list, numbers))
    ) {
      setSaved(undefined)
      return
    }
    const older = [before]
    if (same(without(latest.current, tap.number), numbers)) {
      older.push(latest.current)
    }
    setSaved(last => ({
      numbers,
      older: last ? [...last.older, last.numbers, ...older] : older,
    }))
  }

  const save = async () => {
    let failed = false
    try {
      while (queue.current.length) {
        const [tap] = queue.current
        const before = latest.current
        brought.current = []
        const numbers = await roomApi.changeCalledNumber(
          room,
          tap.number,
          tap.called,
        )
        // The room is no longer in this game.
        if (!numbers) break
        queue.current.shift()
        showSaved(tap, before, numbers)
        waitForSave()
      }
    } catch {
      failed = true
    }
    if (queue.current.length) {
      queue.current = []
      setUnsaved([])
      waitForSave()
    }
    setError(failed)
  }

  const record = (tap: Tap) => {
    setError(false)
    setUnsaved(current => [...current, tap])
    queue.current.push(tap)
    if (!overdue.current) waitForSave()
    if (queue.current.length === 1) void save()
  }

  /** A new number takes one tap. Removing one asks first: everyone loses it. */
  const onSelectNumber = (number: number) => {
    if (called.includes(number)) setRemoving(number)
    else record({ number, called: true })
  }

  const lost = removing
    ? getLostPrizes(
        getPrizes(room, called),
        getPrizes(room, without(called, removing)),
      )
    : []

  return (
    <Fragment>
      {error && (
        <div role="alert" className="mb-4">
          <Message type="error">{t('playerId:draw-error')}</Message>
        </div>
      )}
      <SelectedNumbers
        onSelectNumber={onSelectNumber}
        selectedNumbers={called}
      />
      {removing && (
        <Modal
          aria={{ describedby: 'remove-number-description' }}
          contentLabel={t('playerId:remove-number.title', { number: removing })}
          isOpen
          onRequestClose={() => setRemoving(undefined)}
          title={t('playerId:remove-number.title', { number: removing })}
        >
          <div id="remove-number-description">
            <p>{t('playerId:remove-number.description')}</p>
            {!!lost.length && (
              <div className="mt-4">
                <Message type="information">
                  <div className="cb-prize-notice">
                    {lost.map(({ names, reopens, type }) => (
                      <p key={type}>
                        {t(
                          `playerId:prizes.${type}.${
                            reopens ? 'will-reopen' : 'will-be-lost'
                          }`,
                          { names: joinNames(names, lang) },
                        )}
                      </p>
                    ))}
                  </div>
                </Message>
              </div>
            )}
          </div>
          <div className="mt-8 text-center">
            <Button
              id="remove-number"
              onClick={() => {
                setRemoving(undefined)
                record({ number: removing, called: false })
              }}
              color="red"
              iconLeft={<TrashCanIcon />}
            >
              {t('playerId:remove-number.confirm', { number: removing })}
            </Button>
          </div>
        </Modal>
      )}
    </Fragment>
  )
}
