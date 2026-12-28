/*
  PROTOTYPE: throwaway code to choose how players leave written feedback.
  Three variants on the real room screens, switchable with ?variant=A|B|C:
    A  Open field between games.
    B  Rating first, then the open field.
    C  Always at hand: a button that opens a dialog, also during the game.
  Nothing is sent or stored. The bar at the bottom shows what would be sent.
*/
import Link from 'next/link'
import { useRouter } from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, useSyncExternalStore } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import Message from '~/components/Message'
import Modal from '~/components/Modal'
import {
  ChevronsLeftIcon,
  ChevronsRightIcon,
  SpeechBubbleIcon,
  XIcon,
} from '~/components/icons'

export const feedbackPrototypeEnabled = process.env.UI_TESTS === '1'

type Moment = 'waiting' | 'setup' | 'game'
type Status = 'idle' | 'sent' | 'dismissed'

interface Store {
  open: boolean
  rating: string
  sent: string
  status: Status
  text: string
}

const initialStore: Store = {
  open: false,
  rating: '',
  sent: '',
  status: 'idle',
  text: '',
}

// Module state survives client navigation, so a draft outlives the wait.
let store = initialStore
const listeners = new Set<() => void>()
const update = (changes: Partial<Store>) => {
  store = { ...store, ...changes }
  listeners.forEach(listener => listener())
}
const useStore = () =>
  useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => store,
    () => initialStore,
  )

const VARIANTS = {
  A: 'Campo abierto entre partidas',
  B: 'Primero una valoración, después el texto',
  C: 'Siempre a mano, en una ventana',
}
type Variant = keyof typeof VARIANTS
const variantKeys = Object.keys(VARIANTS) as Variant[]

const useVariant = (): Variant => {
  const value = String(useRouter().query.variant || 'A').toUpperCase()
  return variantKeys.includes(value as Variant) ? (value as Variant) : 'A'
}

const COPY = {
  es: {
    askGame: '¿Qué cambiarías de Coronabingo?',
    askSetup: '¿Cómo te resultó preparar y dirigir el bingo?',
    close: 'Ahora no',
    draft: 'Guardamos lo que escribiste. Puedes terminarlo cuando quieras.',
    finish: 'Terminar mi comentario',
    hint:
      'No pedimos tu nombre ni tu correo. No escribas datos personales ni links de la sala.',
    open: 'Dejar un comentario',
    placeholder: 'Escribe lo que quieras',
    rate: '¿Cómo la pasaste jugando?',
    rateSetup: '¿Cómo te fue dirigiendo el bingo?',
    ratings: ['Muy mal', 'Más o menos', 'Bien', 'Muy bien'],
    readBy:
      'Coronabingo lo hace una sola persona. Tu comentario le llega directo.',
    send: 'Enviar',
    thanks: '¡Gracias! Tu comentario ya llegó.',
    why: '¿Nos cuentas por qué?',
  },
  en: {
    askGame: 'What would you change about Coronabingo?',
    askSetup: 'How was it to set up and host the bingo?',
    close: 'Not now',
    draft: 'We kept what you wrote. You can finish it whenever you like.',
    finish: 'Finish my comment',
    hint:
      'We don’t ask for your name or email. Please leave out personal details and room links.',
    open: 'Leave a comment',
    placeholder: 'Write anything you like',
    rate: 'How was the game?',
    rateSetup: 'How did hosting the bingo go?',
    ratings: ['Very bad', 'So-so', 'Good', 'Very good'],
    readBy:
      'Coronabingo is made by one person. Your comment goes straight to them.',
    send: 'Send',
    thanks: 'Thank you! Your comment has arrived.',
    why: 'Can you tell us why?',
  },
}

const useCopy = () => COPY[useTranslation().lang === 'en' ? 'en' : 'es']

function CommentField({
  label,
  moment,
  onClose,
}: {
  label: string
  moment: Moment
  onClose: () => void
}) {
  const copy = useCopy()
  const { lang } = useTranslation()
  const { rating, text } = useStore()

  const send = () => {
    update({
      open: false,
      sent: JSON.stringify({
        comentario: text.trim(),
        ...(rating && { valoracion: rating }),
        momento: moment,
        idioma: lang,
      }),
      status: 'sent',
      text: '',
    })
  }

  return (
    <Fragment>
      <div className="cb-field">
        <label htmlFor="feedback-text" className="cb-field-label flex flex-col">
          <span className="cb-field-label-text">{label}</span>
          <textarea
            className="cb-input border-2 mt-1 p-2 rounded focus:outline-none"
            id="feedback-text"
            maxLength={1000}
            onChange={event => update({ text: event.target.value })}
            placeholder={copy.placeholder}
            rows={3}
            style={{ resize: 'vertical' }}
            value={text}
          />
        </label>
        <p className="cb-field-hint italic mt-1 text-xs md:text-sm">
          {copy.hint}
        </p>
      </div>
      <div className="flex flex-wrap mt-4" style={{ gap: '0.75rem' }}>
        <Button
          aria-label={copy.send}
          color="green"
          disabled={!text.trim()}
          iconLeft={<SpeechBubbleIcon />}
          id="feedback-send"
          onClick={send}
        >
          {copy.send}
        </Button>
        <Button
          aria-label={copy.close}
          iconLeft={<XIcon />}
          id="feedback-close"
          onClick={onClose}
        >
          {copy.close}
        </Button>
      </div>
    </Fragment>
  )
}

const Thanks = () => {
  const copy = useCopy()
  return (
    <div role="status">
      <Message type="success">{copy.thanks}</Message>
    </div>
  )
}

const dismiss = () => update({ open: false, status: 'dismissed', text: '' })

// The game started while someone was still writing: never lose the draft.
function PendingDraft() {
  const copy = useCopy()
  const { open, text } = useStore()
  if (!text.trim() && !open) return null
  return (
    <Box className="mt-8">
      {open ? (
        <CommentField label={copy.askGame} moment="game" onClose={dismiss} />
      ) : (
        <Fragment>
          <p className="mb-4">{copy.draft}</p>
          <Button
            aria-label={copy.finish}
            iconLeft={<SpeechBubbleIcon />}
            id="feedback-finish"
            onClick={() => update({ open: true })}
          >
            {copy.finish}
          </Button>
        </Fragment>
      )}
    </Box>
  )
}

function VariantA({ moment }: { moment: Moment }) {
  const copy = useCopy()
  const { status } = useStore()
  if (status === 'dismissed') return null
  if (status === 'sent') return moment === 'game' ? null : <Thanks />
  if (moment === 'game') return <PendingDraft />
  return (
    <Box>
      <p className="mb-4">{copy.readBy}</p>
      <CommentField
        label={moment === 'setup' ? copy.askSetup : copy.askGame}
        moment={moment}
        onClose={dismiss}
      />
    </Box>
  )
}

function VariantB({ moment }: { moment: Moment }) {
  const copy = useCopy()
  const { rating, status } = useStore()
  if (status === 'dismissed') return null
  if (status === 'sent') return moment === 'game' ? null : <Thanks />
  if (moment === 'game') return <PendingDraft />
  return (
    <Box>
      <fieldset>
        <legend className="mb-4">
          <Heading type="h3">
            {moment === 'setup' ? copy.rateSetup : copy.rate}
          </Heading>
        </legend>
        <div className="flex flex-wrap" style={{ gap: '0.5rem 1.25rem' }}>
          {copy.ratings.map(option => (
            <label
              key={option}
              className="flex items-center"
              style={{ gap: '0.5rem', minHeight: '2.75rem' }}
            >
              <input
                checked={rating === option}
                name="feedback-rating"
                onChange={() => update({ rating: option })}
                style={{ height: '1.25rem', width: '1.25rem' }}
                type="radio"
              />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      {rating && (
        <div className="mt-4">
          <CommentField label={copy.why} moment={moment} onClose={dismiss} />
        </div>
      )}
    </Box>
  )
}

function VariantC({ moment }: { moment: Moment }) {
  const copy = useCopy()
  const { open, status, text } = useStore()
  return (
    <div className="mt-8 text-center">
      {status === 'sent' ? (
        <Thanks />
      ) : (
        <Button
          aria-label={text.trim() ? copy.finish : copy.open}
          iconLeft={<SpeechBubbleIcon />}
          id="feedback-open"
          onClick={() => update({ open: true })}
        >
          {text.trim() ? copy.finish : copy.open}
        </Button>
      )}
      <Modal
        className="modal"
        contentLabel={copy.open}
        id="modal-feedback"
        isOpen={open}
        onRequestClose={() => update({ open: false })}
        overlayClassName="overlay"
        title={copy.open}
      >
        <div className="text-left">
          <p className="mb-4">{copy.readBy}</p>
          <CommentField
            label={moment === 'setup' ? copy.askSetup : copy.askGame}
            moment={moment}
            onClose={() => update({ open: false })}
          />
        </div>
      </Modal>
    </div>
  )
}

export function FeedbackPrototype({ moment }: { moment: Moment }) {
  const variant = useVariant()
  if (!feedbackPrototypeEnabled) return null
  const Selected = { A: VariantA, B: VariantB, C: VariantC }[variant]
  return (
    <div className={moment === 'game' ? '' : 'mt-8'}>
      <Selected moment={moment} />
    </div>
  )
}

const SCENES = [
  {
    href: '/room/demo-espera/ana',
    label: 'Espera',
    route: '/room/[roomId]/[playerId]',
    roomId: 'demo-espera',
  },
  {
    href: '/room/demo-preparar/admin',
    label: 'Preparar sala',
    route: '/room/[roomId]/admin',
    roomId: 'demo-preparar',
  },
  {
    href: '/room/demo-partida/ana',
    label: 'Jugando',
    route: '/room/[roomId]/[playerId]',
    roomId: 'demo-partida',
  },
]

export function FeedbackPrototypeBar() {
  const router = useRouter()
  const variant = useVariant()
  const { sent } = useStore()
  if (!feedbackPrototypeEnabled) return null

  const go = (step: number) => {
    const index = variantKeys.indexOf(variant)
    const next =
      variantKeys[(index + step + variantKeys.length) % variantKeys.length]
    update(initialStore)
    void router.replace(
      { pathname: router.pathname, query: { ...router.query, variant: next } },
      undefined,
      { scroll: false, shallow: true },
    )
  }

  return (
    <aside
      aria-label="Demo de comentarios"
      style={{
        background: '#253149',
        borderRadius: 16,
        bottom: 8,
        color: '#fff',
        fontSize: 14,
        left: '50%',
        maxWidth: 'calc(100vw - 16px)',
        padding: '8px 12px',
        position: 'fixed',
        transform: 'translateX(-50%)',
        width: 460,
        zIndex: 90,
      }}
    >
      <style>{'nextjs-portal { display: none }'}</style>
      <div className="flex items-center justify-between">
        <button
          aria-label="Variante anterior"
          onClick={() => go(-1)}
          style={{ padding: 10 }}
        >
          <ChevronsLeftIcon />
        </button>
        <strong className="text-center">
          {variant}. {VARIANTS[variant]}
        </strong>
        <button
          aria-label="Variante siguiente"
          onClick={() => go(1)}
          style={{ padding: 10 }}
        >
          <ChevronsRightIcon />
        </button>
      </div>
      <div className="flex justify-center" style={{ gap: 16 }}>
        {SCENES.map(scene => (
          <Link
            key={scene.href}
            href={`${scene.href}?variant=${variant}`}
            style={{
              fontWeight: router.query.roomId === scene.roomId ? 700 : 400,
              padding: '4px 0',
              textDecoration:
                router.query.roomId === scene.roomId ? 'underline' : 'none',
            }}
          >
            {scene.label}
          </Link>
        ))}
        <button
          onClick={() => update(initialStore)}
          style={{ padding: '4px 0' }}
        >
          Reiniciar demo
        </button>
      </div>
      {sent && (
        <p className="mt-1" style={{ overflowWrap: 'anywhere' }}>
          Se enviaría: {sent}
        </p>
      )}
    </aside>
  )
}
