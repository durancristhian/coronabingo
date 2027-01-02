import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef, useState } from 'react'
import Balls from '~/components/Balls'
import Confetti from '~/components/Confetti'
import Heading from '~/components/Heading'
import { CardRowIcon, TrophyIcon } from '~/components/icons'
import Message from '~/components/Message'
import useToast from '~/hooks/useToast'
import { Prize, PrizeType, Room } from '~/interfaces/models/Room'
import { hasHostConfetti } from '~/utils/hostConfetti'
import { joinNames } from '~/utils/joinNames'
import { prefersReducedMotion } from '~/utils/prefersReducedMotion'
import {
  getLostPrizes,
  isPrizeOpen,
  LostPrize,
  PRIZE_TYPES,
} from '~/utils/prizes'

const VISIBLE_FOR = 8000
/** Time to read each other winner. */
const MORE_PER_WINNER = 2000
const CONFETTI_FOR = 6000

interface NoticeProps {
  onClose: () => void
  winners: Prize[]
}

function PrizeNotice({ onClose, winners }: NoticeProps) {
  const { t } = useTranslation()
  // Both at once when a corrected number brings them back.
  const groups = PRIZE_TYPES.map(type => ({
    people: winners.filter(winner => winner.type === type),
    type,
  })).filter(({ people }) => people.length)

  return (
    <Message
      closeLabel={t('common:close')}
      icon={
        groups.some(({ type }) => type === 'bingo') ? (
          <TrophyIcon />
        ) : (
          <CardRowIcon />
        )
      }
      onClose={onClose}
      type="prize"
    >
      <div className="cb-prize-notice">
        {groups.map(({ people, type }, index) => (
          <div className={index ? 'mt-4' : undefined} key={type}>
            <Heading type="p">
              {people.length > 1
                ? t(`playerId:prizes.${type}.shared`)
                : t(`playerId:prizes.${type}.won`, { name: people[0].name })}
            </Heading>
            {people.map(winner => (
              <div key={winner.playerId}>
                {people.length > 1 && (
                  <p className="font-semibold mt-2">{winner.name}</p>
                )}
                {/* A whole card would fill the screen. */}
                {type === 'line' && <Balls numbers={winner.numbers} />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Message>
  )
}

interface LostNoticeProps {
  lost: LostPrize[]
  onClose: () => void
  /** The one that was removed. */
  number: number
}

function LostNotice({ lost, number, onClose }: LostNoticeProps) {
  const { lang, t } = useTranslation()
  let reopened = ''
  if (lost.every(({ reopens }) => reopens)) {
    reopened = t('playerId:prizes.reopened', { count: lost.length })
  } else if (lost.some(({ reopens }) => reopens)) {
    // Someone keeps the line: an open line means that there is no bingo.
    reopened = t('playerId:prizes.bingo.reopened')
  }

  return (
    <Message
      closeLabel={t('common:close')}
      onClose={onClose}
      type="information"
    >
      <div className="cb-prize-notice">
        {lost.map(({ names, type }) => (
          <Heading key={type} type="p">
            {t(`playerId:prizes.${type}.lost`, {
              names: joinNames(names, lang),
            })}
          </Heading>
        ))}
        <p>
          {t('playerId:prizes.number-removed', { number })} {reopened}
        </p>
      </div>
    </Message>
  )
}

/** For everyone but the host, who has the button. */
function NextGameNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()

  return (
    <Message
      closeLabel={t('common:close')}
      icon={
        <span className="cb-waiting-balls">
          <i />
          <i />
          <i />
        </span>
      }
      onClose={onClose}
      type="prize"
    >
      <div>
        <Heading type="p">{t('playerId:prizes.next-game')}</Heading>
        <p>{t('playerId:prizes.next-game-detail')}</p>
      </div>
    </Message>
  )
}

interface Props {
  isAdmin: boolean
  prizes: Prize[]
  revealed: number[]
  room: Room
}

type News = { id: number } & (
  | { kind: 'won'; types: PrizeType[] }
  | { kind: 'lost'; lost: LostPrize[]; number: number }
)

const keyOf = ({ playerId, type }: Prize) => `${type}:${playerId}`

/**
 * Tells everyone who won, or that a corrected number took a prize away, and then
 * that the host is deciding what comes next. One notice at a time: a shared
 * prize replaces the first one. Opening the page is not news: only later changes
 * are announced, also when calling the number again brings the prize back.
 */
export default function PrizeNotices({
  isAdmin,
  prizes,
  revealed,
  room,
}: Props) {
  const { dismissToast, showToast } = useToast()
  const told = useRef(prizes)
  const lastId = useRef(0)
  const [news, setNews] = useState<News>()
  /** The news it celebrates, which can be closed before. */
  const [celebrating, setCelebrating] = useState(0)
  const winners = prizes.filter(
    ({ type }) => news?.kind === 'won' && news.types.includes(type),
  )
  // Their own notice comes first, in the next render.
  const isNew = (prize: Prize) =>
    !told.current.some(known => keyOf(known) === keyOf(prize))
  const hasNews = prizes.some(isNew)
  const isWaiting =
    !isAdmin &&
    !hasNews &&
    prizes.some(({ type }) => type === 'bingo') &&
    isPrizeOpen(prizes, 'bingo', revealed)

  useEffect(() => {
    const before = told.current
    const added = prizes.filter(isNew)
    told.current = prizes
    if (added.length) {
      const types = added.map(({ type }) => type)
      setNews({ id: ++lastId.current, kind: 'won', types })
      return
    }
    const lost = getLostPrizes(before, prizes)
    const number = before
      .flatMap(({ numbers }) => numbers)
      .find(value => !revealed.includes(value))
    if (lost.length && number) {
      setNews({ id: ++lastId.current, kind: 'lost', lost, number })
    }
  }, [prizes.map(keyOf).join()])

  useEffect(() => {
    if (!news) return
    const timer = window.setTimeout(
      () => setNews(undefined),
      VISIBLE_FOR + MORE_PER_WINNER * Math.max(0, winners.length - 1),
    )
    if (news.kind === 'lost') setCelebrating(0)
    else if (!prefersReducedMotion()) setCelebrating(news.id)
    return () => window.clearTimeout(timer)
  }, [news])

  const hostConfetti = hasHostConfetti(room)
  useEffect(() => {
    if (!celebrating) return
    // The host's own takes over, and hiding it must leave none falling.
    if (hostConfetti) return setCelebrating(0)
    const timer = window.setTimeout(() => setCelebrating(0), CONFETTI_FOR)
    return () => window.clearTimeout(timer)
  }, [celebrating, hostConfetti])

  let shown = isWaiting ? 'waiting' : ''
  if (news && (news.kind === 'lost' || winners.length))
    shown = `news:${news.id}`

  useEffect(() => {
    if (!shown) return
    let replaced = false
    const toastId = showToast(
      close => {
        if (shown === 'waiting') return <NextGameNotice onClose={close} />
        if (news?.kind !== 'lost') {
          return <PrizeNotice onClose={close} winners={winners} />
        }
        const { lost, number } = news
        return <LostNotice lost={lost} number={number} onClose={close} />
      },
      () => {
        if (!replaced) setNews(undefined)
      },
    )
    return () => {
      replaced = true
      dismissToast(toastId)
    }
  }, [shown])

  return celebrating && !hostConfetti ? <Confetti /> : null
}
