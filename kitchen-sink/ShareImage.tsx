import useTranslation from 'next-translate/useTranslation'
import { useEffect, useRef } from 'react'
import Badge from '~/components/Badge'
import Box from '~/components/Box'
import Cells from '~/components/Cells'
import Heading from '~/components/Heading'
import { Drum } from '~/utils/bingoCage/physics'
import { createRenderer } from '~/utils/bingoCage/renderer'
import { arrange } from '~/utils/bingoCage/stage'
import { getTickets } from '~/utils/getTickets'
import css from './KitchenSink.module.css'

const TEXTS = {
  en: { tag: 'Free, no sign-up', title: "Let's play bingo!" },
  es: { tag: 'Gratis y sin registro', title: '¿Jugamos al bingo?' },
}
const [CARD] = getTickets('28', 2) || []
const MARKED = [21, 30, 48, 70, 84]

/** Half of the published image, which is taken at twice the pixels. */
const WIDTH = 600
const HEIGHT = 315
/** In the same pixels. */
const CAGE = { cx: 452, cy: 92, end: WIDTH, k: 114 }

const nothing = () => undefined

/** The same balls in the same place every time. */
function withFixedLuck(draw: () => void) {
  const { random } = Math
  let seed = 7
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  try {
    draw()
  } finally {
    Math.random = random
  }
}

/** What a link of the app shows in a chat, made with the app's own pieces. */
export default function ShareImage() {
  const { lang, t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const { tag, title } = TEXTS[lang === 'en' ? 'en' : 'es']

  useEffect(() => {
    void document.fonts.ready.then(() => {
      const target = canvas.current
      const context = target?.getContext('2d')
      if (!target || !context) return
      withFixedLuck(() => {
        const drum = new Drum(arrange(WIDTH, false).scene, MARKED)
        // The last ball is on the card already.
        drum.shown = null
        drum.spin()
        for (let i = 0; i < 62; i++) drum.advance(1 / 60)
        const { fontFamily } = getComputedStyle(document.body)
        const renderer = createRenderer(target, context, fontFamily)
        renderer.resize(WIDTH, HEIGHT, 2, CAGE)
        renderer.render(drum)
      })
      target.dataset.ready = 'true'
    })
  }, [])

  return (
    <div className={css.shareImage}>
      <canvas ref={canvas} />
      <div className={css.shareText}>
        <p className="text-xl">
          <span className="cb-brand">Coronabingo</span>
        </p>
        <div className={css.shareTitle}>
          <Heading type="h1">{title}</Heading>
        </div>
        <div className={css.shareTag}>
          <Badge>{tag}</Badge>
        </div>
      </div>
      <div className={css.shareCard}>
        <Box>
          <p className="font-semibold uppercase">
            {t('common:ticket', { count: 1, ticketId: CARD.id })}
          </p>
          <div className="cb-ticket-grid border-l-2 border-gray-900 flex flex-wrap mt-2">
            <Cells
              onSelectNumber={nothing}
              selectedNumbers={MARKED}
              ticketNumbers={CARD.numbers}
            />
          </div>
        </Box>
      </div>
    </div>
  )
}
