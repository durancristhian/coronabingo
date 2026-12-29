import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { ReactNode, RefObject, useEffect, useRef, useState } from 'react'
import Anchor from '~/components/Anchor'
import Heading from '~/components/Heading'
import LastNumbers from '~/components/LastNumbers'
import {
  COLORS,
  colorIndex,
  dreamSize,
  textArea,
} from '~/utils/bingoCage/stage'
import dreamIllustrations from '~/utils/dreamIllustrations'

interface Props {
  canvasRef: RefObject<HTMLCanvasElement>
  children?: ReactNode
  /** Shows the plain numbers instead of the cage. */
  failed: boolean
  height: number
  hideNumbersMeaning: boolean
  revealed: number[]
}

export default function BingoCage({
  canvasRef,
  children,
  failed,
  height,
  hideNumbersMeaning,
  revealed,
}: Props) {
  const { t } = useTranslation()
  const [last, ...previous] = revealed
  const dream = last && !hideNumbersMeaning ? t(`playerId:dreams.${last}`) : ''
  // Opening the page is not news: only later changes are announced.
  const [announcement, setAnnouncement] = useState({ id: 0, text: '' })
  const announced = useRef(revealed)

  useEffect(() => {
    const before = announced.current
    announced.current = revealed
    if (before.join() === revealed.join()) return
    let text = t('playerId:number-called', { number: last })
    if (!last) text = t('playerId:no-numbers')
    else if (before.includes(last)) {
      text = t('playerId:number-corrected', { number: last })
    } else if (dream) {
      text = t('playerId:number-called-meaning', {
        meaning: dream,
        number: last,
      })
    }
    setAnnouncement(({ id }) => ({ id: id + 1, text }))
  }, [revealed])

  return (
    <section>
      <p className="visually-hidden" role="status">
        {/* A new node, so repeating the same text is announced too. */}
        <span key={announcement.id}>{announcement.text}</span>
      </p>
      {failed ? (
        <div>
          <div className="mb-4">
            <Heading textAlign="center" type="h2">
              {t('playerId:last-numbers')}
            </Heading>
          </div>
          <LastNumbers
            hideNumbersMeaning={hideNumbersMeaning}
            selectedNumbers={revealed}
          />
        </div>
      ) : (
        <div
          className={classnames('cb-cage', { 'cb-cage--large': height > 200 })}
          style={{ height }}
        >
          <h2 className="visually-hidden">{t('common:bingo-spinner')}</h2>
          <canvas ref={canvasRef} aria-hidden="true" />
          <div className="cb-cage-meaning" style={textArea(height)}>
            {last && (
              <p>
                <span className="visually-hidden" data-testid="called-number">
                  {last}
                </span>{' '}
                <strong>{dream}</strong>
              </p>
            )}
            {dream && (
              <Anchor
                href="https://es.wikipedia.org/wiki/Quiniela_(Argentina)"
                id="quiniela"
              >
                {t('playerId:dreams-link')}
              </Anchor>
            )}
          </div>
          {dream && (
            <span
              className="cb-dream-illustration cb-cage-dream"
              style={{ width: dreamSize(height) }}
            >
              <img
                src={dreamIllustrations[last]}
                alt=""
                width={48}
                height={48}
              />
            </span>
          )}
        </div>
      )}
      {children}
      {!failed && !last && (
        <p className="cb-cage-empty text-gray-600">
          {t('playerId:no-numbers')}
        </p>
      )}
      {!failed && last && (
        <ol
          className="cb-cage-previous"
          aria-label={t('playerId:previous-numbers')}
          // Scrolls sideways: Safari cannot reach it with the keyboard otherwise.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          {previous.map(n => (
            <li key={n} style={{ background: COLORS[colorIndex(n)] }}>
              <span data-testid="called-number">{n}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
