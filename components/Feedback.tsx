import useTranslation from 'next-translate/useTranslation'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Container from '~/components/Container'
import Message from '~/components/Message'
import { PlayIcon, SpeechBubbleIcon } from '~/components/icons'
import useRoom from '~/hooks/useRoom'
import { getFeedbackSubmittedEventParams } from '~/utils/analyticsEvents'
import { FEEDBACK_MAX_LENGTH } from '~/utils/feedbackLimits'
import {
  markWriting,
  setFeedback,
  takeWriting,
  useFeedback,
} from '~/utils/feedbackStore'
import { logEvent as log } from '~/utils/gtag'
import { keepInView } from '~/utils/keepInView'
import { publicPath } from '~/utils/publicContent'
import { scrollToTop } from '~/utils/scrollToTop'
import { sendFeedback } from '~/utils/sendFeedback'

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

const FIELD_ID = 'feedback-text'

// Set only when a page change removes the field while someone is typing.
let interruptedSelection: [number, number] | null = null

export const isWritingFeedback = () => document.activeElement?.id === FIELD_ID

// Rendered by Layout, outside the page content: when the game starts, the
// content above changes and this field stays mounted, focused and untouched.
export default function Feedback() {
  const { lang, t } = useTranslation()
  const { room } = useRoom()
  const { status, text } = useFeedback()
  const field = useRef<HTMLTextAreaElement>(null)
  const wasReady = useRef(room?.readyToPlay)
  const [gameStarted, setGameStarted] = useState(false)

  const readyToPlay = room?.readyToPlay
  const roomId = room?.id

  const stopKeeping = useRef<() => void>(undefined)

  useEffect(() => () => stopKeeping.current?.(), [])

  // Whoever was writing during the wait continues where they left off.
  useEffect(() => {
    const element = field.current
    if (!element || !roomId) return
    if (!readyToPlay) {
      setGameStarted(false)
    } else {
      const wasTyping =
        wasReady.current === false && document.activeElement === element
      if (takeWriting(roomId) || wasTyping) {
        element.focus({ preventScroll: true })
        stopKeeping.current = keepInView(element)
        setGameStarted(true)
      }
    }
    wasReady.current = readyToPlay
  }, [readyToPlay, roomId])

  const noteWriting = (value: string) => {
    if (roomId && !readyToPlay) markWriting(value ? roomId : undefined)
  }

  useBrowserLayoutEffect(() => {
    const element = field.current
    if (element && interruptedSelection) {
      element.focus({ preventScroll: true })
      element.setSelectionRange(...interruptedSelection)
      stopKeeping.current = keepInView(element)
    }
    interruptedSelection = null
    return () => {
      if (element && document.activeElement === element) {
        interruptedSelection = [element.selectionStart, element.selectionEnd]
      }
    }
  }, [])

  const send = async () => {
    if (status === 'sending') return
    if (!text.trim()) {
      field.current?.focus()
      return
    }
    setFeedback({ status: 'sending' })
    try {
      await sendFeedback(text.trim())
      setFeedback({ status: 'sent', text: '' })
      markWriting(undefined)
      log('feedback_submitted', getFeedbackSubmittedEventParams(lang, 'sent'))
    } catch {
      setFeedback({ status: 'error' })
      log('feedback_submitted', getFeedbackSubmittedEventParams(lang, 'failed'))
    }
  }

  const sendLabel =
    status === 'sending'
      ? t('common:feedback.sending')
      : t('common:feedback.send')

  return (
    <section className="cb-feedback mt-8" aria-labelledby="feedback-label">
      <Container size="medium">
        <Box>
          <label
            className="cb-field-label-text block"
            htmlFor={FIELD_ID}
            id="feedback-label"
          >
            {t('common:feedback.question')}
          </label>
          <p className="mt-1">{t('common:feedback.read-by')}</p>
          <textarea
            aria-describedby="feedback-hint"
            className="cb-input cb-feedback-input border-2 mt-2 p-2 w-full"
            id={FIELD_ID}
            maxLength={FEEDBACK_MAX_LENGTH}
            onChange={event => {
              noteWriting(event.target.value)
              setFeedback({ status: 'idle', text: event.target.value })
            }}
            readOnly={status === 'sending'}
            ref={field}
            rows={3}
            value={text}
          />
          <p className="cb-field-hint mt-1 text-sm" id="feedback-hint">
            {t('common:feedback.hint')}{' '}
            <Anchor href={publicPath('/privacy', lang)} id="feedback-privacy">
              {t('common:feedback.privacy')}
            </Anchor>
          </p>
          <div aria-live="polite">
            {gameStarted && status !== 'sent' && (
              <p className="mt-4">{t('common:feedback.game-started')}</p>
            )}
            {status === 'sent' && (
              <div className="mt-4">
                <Message type="success">{t('common:feedback.sent')}</Message>
              </div>
            )}
            {status === 'error' && (
              <div className="mt-4">
                <Message type="error">{t('common:feedback.error')}</Message>
              </div>
            )}
          </div>
          <div className="cb-feedback-actions flex flex-wrap mt-4">
            <Button
              aria-label={sendLabel}
              iconLeft={<SpeechBubbleIcon />}
              id="feedback-send"
              onClick={send}
            >
              {sendLabel}
            </Button>
            {gameStarted && (
              <Button
                aria-label={t('common:feedback.go-to-game')}
                color="green"
                iconLeft={<PlayIcon />}
                id="feedback-go-to-game"
                onClick={() => {
                  stopKeeping.current?.()
                  setGameStarted(false)
                  scrollToTop()
                }}
              >
                {t('common:feedback.go-to-game')}
              </Button>
            )}
          </div>
        </Box>
      </Container>
    </section>
  )
}
