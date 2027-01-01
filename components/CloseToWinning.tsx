import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef, useState } from 'react'
import AnnouncePrize from '~/components/AnnouncePrize'
import Attention from '~/components/Attention'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import {
  ArrowRotateLeftIcon,
  CheckIcon,
  MegaphoneIcon,
} from '~/components/icons'
import Modal from '~/components/Modal'
import PeopleScroll from '~/components/PeopleScroll'
import Replay from '~/components/Replay'
import usePlayersInPlay from '~/hooks/usePlayersInPlay'
import { Prize, PrizeType, Room } from '~/interfaces/models/Room'
import { getTickets } from '~/utils/getTickets'
import { getCandidates, isPrizeOpen, PRIZE_TYPES } from '~/utils/prizes'

const REPLAY_DESCRIPTION = 'next-game-description'

interface Props {
  prizes: Prize[]
  revealed: number[]
  room: Room
}

/**
 * Only the host sees it: who can already claim, and how many people are one
 * number away. It never mentions the host, whose own card is a surprise too.
 */
export default function CloseToWinning({ prizes, revealed, room }: Props) {
  const { t } = useTranslation()
  const [newest] = revealed
  const [openPrize, setOpenPrize] = useState<PrizeType>()
  const focused = useRef<PrizeType>()
  const titleRef = useRef<HTMLDivElement>(null)
  const [replaying, setReplaying] = useState(false)
  const players = usePlayersInPlay(room)
  const people = players
    .filter(({ id }) => id !== room.adminId)
    .map(({ id, name, tickets }) => ({
      id,
      name,
      tickets: getTickets(tickets, room.ticketsVersion) || [],
    }))
    .filter(({ tickets }) => tickets.length)

  const read = (type: PrizeType) => {
    const winners = prizes.filter(prize => prize.type === type)
    const isOpen = isPrizeOpen(prizes, type, revealed)
    const { oneAway, ready } = getCandidates(type, people, revealed)
    return {
      // Once someone wins, the next one could no longer claim it.
      oneAway: winners.length || !isOpen ? 0 : oneAway,
      ready: isOpen
        ? ready.filter(
            ({ id }) => !winners.some(({ playerId }) => playerId === id),
          )
        : [],
      winners,
    }
  }
  const sections = { bingo: read('bingo'), line: read('line') }
  const isOver = !!sections.bingo.winners.length
  const isBingoNear = !!(
    sections.bingo.winners.length ||
    sections.bingo.ready.length ||
    sections.bingo.oneAway
  )
  const isShown = {
    bingo: isBingoNear,
    // A line that nobody claimed ends with the bingo.
    line: !isOver || !!sections.line.winners.length,
  }

  // The announce button leaves with its last person: without this, the keyboard
  // would start again from the top.
  useEffect(() => {
    const type = focused.current
    if (openPrize || !type || sections[type].ready.length) return
    focused.current = undefined
    if (document.activeElement === document.body) {
      titleRef.current?.focus({ preventScroll: true })
    }
  })

  return (
    <Box>
      <div ref={titleRef} tabIndex={-1}>
        <Heading type="h2">
          {t(`playerId:prizes.${isOver ? 'winners-title' : 'near-title'}`)}
        </Heading>
      </div>
      <p className="text-gray-600 text-sm">{t('playerId:prizes.only-you')}</p>
      {PRIZE_TYPES.filter(type => isShown[type]).map(type => {
        const { oneAway, ready, winners } = sections[type]
        const name = <strong>{t(`playerId:prizes.${type}.name`)}:</strong>
        const text = `playerId:prizes.${type}`

        return (
          <div className="cb-near-section" id={`near-${type}`} key={type}>
            {/* Each <p> is a new node when its text changes: once a browser
                translator replaces part of it, React cannot update it. */}
            {!!winners.length && (
              <div>
                <p key={winners.length}>
                  {name} {t(`${text}.claimed-by`, { count: winners.length })}
                </p>
                <ul className="cb-claimed">
                  {winners.map(winner => (
                    <li key={winner.playerId}>
                      <CheckIcon />
                      <span>{winner.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!!ready.length && (
              <div>
                <p key={`${ready.length}:${winners.length}`}>
                  {winners.length ? (
                    t(`${text}.also-ready`, { count: ready.length })
                  ) : (
                    <span>
                      {name} {t(`${text}.ready`, { count: ready.length })}
                    </span>
                  )}
                </p>
                <PeopleScroll
                  count={ready.length}
                  label={t(`playerId:prizes.near-title`)}
                >
                  <ul className="cb-near-people">
                    {ready.map(person => (
                      <li data-person key={person.id}>
                        {person.name}
                      </li>
                    ))}
                  </ul>
                </PeopleScroll>
                <Attention
                  // Two at once would say nothing: bingo matters more.
                  active={type === 'bingo' || !sections.bingo.ready.length}
                  turn={newest}
                >
                  <Button
                    className="w-full"
                    iconLeft={
                      <MegaphoneIcon
                        className="cb-attention-icon"
                        key={newest}
                      />
                    }
                    id={`announce-${type}`}
                    onClick={() => {
                      // Safari does not focus a button when it is clicked.
                      focused.current = type
                      setOpenPrize(type)
                    }}
                    onFocus={() => {
                      focused.current = type
                    }}
                  >
                    {t(`${text}.announce`)}
                  </Button>
                </Attention>
              </div>
            )}
            {!winners.length && (oneAway || !ready.length) && (
              <p
                className={classnames([!!ready.length && 'cb-near-more'])}
                key={`${oneAway}:${ready.length}`}
              >
                {!ready.length && name}{' '}
                {oneAway
                  ? t('playerId:prizes.one-away', { count: oneAway })
                  : t('playerId:prizes.nobody-near')}
              </p>
            )}
          </div>
        )
      })}
      {isOver && (
        <div className="cb-near-section">
          <Attention active lasting>
            <Button
              className="w-full"
              color="green"
              iconLeft={<ArrowRotateLeftIcon />}
              id="next-game"
              onClick={() => setReplaying(true)}
            >
              {t('playerId:replay.title')}
            </Button>
          </Attention>
        </div>
      )}
      {openPrize && (
        <AnnouncePrize
          candidates={sections[openPrize].ready}
          hasWinners={!!sections[openPrize].winners.length}
          onClose={() => setOpenPrize(undefined)}
          room={room}
          seen={revealed}
          type={openPrize}
        />
      )}
      {replaying && (
        <Modal
          aria={{ describedby: REPLAY_DESCRIPTION }}
          contentLabel={t('playerId:replay.title')}
          isOpen
          onRequestClose={() => setReplaying(false)}
          title={t('playerId:replay.title')}
        >
          <Replay descriptionId={REPLAY_DESCRIPTION} room={room} />
        </Modal>
      )}
    </Box>
  )
}
