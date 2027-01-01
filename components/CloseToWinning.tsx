import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { useState } from 'react'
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
import { getCandidates, isPrizeOpen } from '~/utils/prizes'

const PRIZES: PrizeType[] = ['line', 'bingo']
const ANNOUNCE_DESCRIPTION = 'announce-description'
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
  const [turn] = revealed
  const [openPrize, setOpenPrize] = useState<PrizeType>()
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
    const isOpen = isPrizeOpen(prizes, type, [turn, room.selectedNumbers[0]])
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
  const candidates = openPrize ? sections[openPrize].ready : []

  return (
    <Box>
      <Heading type="h2">
        {t(`playerId:prizes.${isOver ? 'winners-title' : 'near-title'}`)}
      </Heading>
      <p className="text-gray-600 text-sm">{t('playerId:prizes.only-you')}</p>
      {PRIZES.filter(type => isShown[type]).map(type => {
        const { oneAway, ready, winners } = sections[type]
        const name = <strong>{t(`playerId:prizes.${type}.name`)}:</strong>
        const text = `playerId:prizes.${type}`

        return (
          <div className="cb-near-section" id={`near-${type}`} key={type}>
            {!!winners.length && (
              <div>
                <p>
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
                <p>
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
                  turn={turn}
                >
                  <Button
                    className="w-full"
                    iconLeft={
                      <MegaphoneIcon className="cb-attention-icon" key={turn} />
                    }
                    id={`announce-${type}`}
                    onClick={() => setOpenPrize(type)}
                  >
                    {t(`${text}.announce`)}
                  </Button>
                </Attention>
              </div>
            )}
            {!winners.length && (oneAway || !ready.length) && (
              <p className={classnames([!!ready.length && 'cb-near-more'])}>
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
      {openPrize && !!candidates.length && (
        <Modal
          aria={{ describedby: ANNOUNCE_DESCRIPTION }}
          isOpen
          onRequestClose={() => setOpenPrize(undefined)}
          {...(title => ({ contentLabel: title, title }))(
            candidates.length === 1
              ? t(`playerId:prizes.${openPrize}.announce-one`, {
                  name: candidates[0].name,
                })
              : t(
                  `playerId:prizes.${openPrize}.${
                    sections[openPrize].winners.length ? 'who-else' : 'who'
                  }`,
                ),
          )}
        >
          <AnnouncePrize
            candidates={candidates}
            descriptionId={ANNOUNCE_DESCRIPTION}
            hasWinners={!!sections[openPrize].winners.length}
            onAnnounced={() => setOpenPrize(undefined)}
            room={room}
            turn={turn}
            type={openPrize}
          />
        </Modal>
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
