import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef, useState } from 'react'
import Balls from '~/components/Balls'
import Confetti from '~/components/Confetti'
import { CardRowIcon, TrophyIcon } from '~/components/icons'
import Message from '~/components/Message'
import useToast from '~/hooks/useToast'
import { Prize, PrizeType, Room } from '~/interfaces/models/Room'
import { prefersReducedMotion } from '~/utils/prefersReducedMotion'
import { isPrizeOpen } from '~/utils/prizes'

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
  const [{ name, type }] = winners
  const isShared = winners.length > 1

  return (
    <Message
      closeLabel={t('common:close')}
      icon={type === 'line' ? <CardRowIcon /> : <TrophyIcon />}
      onClose={onClose}
      type="prize"
    >
      <div className="cb-prize-notice">
        <p className="cb-prize-title">
          {isShared
            ? t(`playerId:prizes.${type}.shared`)
            : t(`playerId:prizes.${type}.won`, { name })}
        </p>
        {winners.map(winner => (
          <div key={winner.playerId}>
            {isShared && <p className="font-semibold mt-2">{winner.name}</p>}
            {/* A whole card would fill the screen. */}
            {type === 'line' && <Balls numbers={winner.numbers} />}
          </div>
        ))}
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
        <p className="cb-prize-title">{t('playerId:prizes.next-game')}</p>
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

const keyOf = ({ playerId, type }: Prize) => `${type}:${playerId}`

/**
 * Tells everyone who won, and then that the host is deciding what comes next.
 * One notice at a time: a shared prize replaces the first one. Opening the page
 * is not news: only later prizes are announced.
 */
export default function PrizeNotices({
  isAdmin,
  prizes,
  revealed,
  room,
}: Props) {
  const { dismissToast, showToast } = useToast()
  const seen = useRef(new Set(prizes.map(keyOf)))
  const [news, setNews] = useState<{ id: number; type: PrizeType }>()
  /** The news it celebrates, which can be closed before. */
  const [celebrating, setCelebrating] = useState(0)
  const winners = prizes.filter(({ type }) => type === news?.type)
  // Their own notice comes first, in the next render.
  const hasNews = prizes.some(prize => !seen.current.has(keyOf(prize)))
  const isWaiting =
    !isAdmin &&
    !hasNews &&
    prizes.some(({ type }) => type === 'bingo') &&
    isPrizeOpen(prizes, 'bingo', revealed.length)

  useEffect(() => {
    const added = prizes.filter(prize => !seen.current.has(keyOf(prize)))
    if (!added.length) return
    added.forEach(prize => seen.current.add(keyOf(prize)))
    const { type } = added[added.length - 1]
    setNews({ id: seen.current.size, type })
  }, [prizes.map(keyOf).join()])

  useEffect(() => {
    if (!news) return
    const timer = window.setTimeout(
      () => setNews(undefined),
      VISIBLE_FOR + MORE_PER_WINNER * (winners.length - 1),
    )
    if (!prefersReducedMotion()) setCelebrating(news.id)
    return () => window.clearTimeout(timer)
  }, [news])

  useEffect(() => {
    if (!celebrating) return
    const timer = window.setTimeout(() => setCelebrating(0), CONFETTI_FOR)
    return () => window.clearTimeout(timer)
  }, [celebrating])

  let shown = isWaiting ? 'waiting' : ''
  if (news && winners.length) shown = `${news.type}:${news.id}`

  useEffect(() => {
    if (!shown) return
    let replaced = false
    const toastId = showToast(
      close =>
        shown === 'waiting' ? (
          <NextGameNotice onClose={close} />
        ) : (
          <PrizeNotice onClose={close} winners={winners} />
        ),
      () => {
        if (!replaced) setNews(undefined)
      },
    )
    return () => {
      replaced = true
      dismissToast(toastId)
    }
  }, [shown])

  // The host's celebrations come first.
  return celebrating && !room.confettiType ? <Confetti type="confetti" /> : null
}
