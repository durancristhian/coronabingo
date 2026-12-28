import { useRouter } from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Container from '~/components/Container'
import Message from '~/components/Message'
import { SpeechBubbleIcon } from '~/components/icons'
import useRoom from '~/hooks/useRoom'
import { getFeedback, setFeedback, useFeedback } from '~/utils/feedbackStore'
import { scrollToTop } from '~/utils/scrollToTop'
import { sendFeedback } from '~/utils/sendFeedback'

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

// Set only when a page change removes the field while someone is typing.
let interruptedSelection: [number, number] | null = null

// Rendered by Layout, outside the page content: when the game starts, the
// content above changes and this field stays mounted, focused and untouched.
export default function Feedback() {
  const { lang, t } = useTranslation()
  const { pathname } = useRouter()
  const { room } = useRoom()
  const { status, text } = useFeedback()
  const field = useRef<HTMLTextAreaElement>(null)
  const wasReady = useRef(room?.readyToPlay)
  const [gameStarted, setGameStarted] = useState(false)

  const readyToPlay = room?.readyToPlay
  const isPlayerPage = pathname === '/room/[roomId]/[playerId]'

  useEffect(() => {
    if (readyToPlay && wasReady.current === false) {
      const isTyping = document.activeElement === field.current
      // The cards push this field down; keep it in view while someone types.
      if (isTyping) field.current?.scrollIntoView({ block: 'center' })
      setGameStarted(isTyping || Boolean(getFeedback().text))
    }
    if (!readyToPlay) setGameStarted(false)
    wasReady.current = readyToPlay
  }, [readyToPlay])

  useBrowserLayoutEffect(() => {
    const element = field.current
    if (element && interruptedSelection) {
      element.focus({ preventScroll: true })
      element.setSelectionRange(...interruptedSelection)
      // Wait for the new page's own scroll to the top.
      window.requestAnimationFrame(() =>
        element.scrollIntoView({ block: 'center' }),
      )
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
      await sendFeedback({ language: lang, text: text.trim() })
      setFeedback({ status: 'sent', text: '' })
      setGameStarted(false)
    } catch {
      setFeedback({ status: 'error' })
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
            htmlFor="feedback-text"
            id="feedback-label"
          >
            {t('common:feedback.question')}
          </label>
          <p className="mt-1">{t('common:feedback.read-by')}</p>
          <textarea
            aria-describedby="feedback-hint"
            className="cb-input cb-feedback-input border-2 mt-2 p-2 w-full"
            id="feedback-text"
            maxLength={1000}
            onChange={event =>
              setFeedback({ status: 'idle', text: event.target.value })
            }
            readOnly={status === 'sending'}
            ref={field}
            rows={3}
            value={text}
          />
          <p className="cb-field-hint mt-1 text-sm" id="feedback-hint">
            {t('common:feedback.hint')}
          </p>
          <div aria-live="polite">
            {gameStarted && isPlayerPage && (
              <p className="mt-4">
                {t('common:feedback.game-started')}{' '}
                <button
                  className="cb-text-link font-medium underline"
                  onClick={() => {
                    field.current?.blur()
                    setGameStarted(false)
                    scrollToTop()
                  }}
                  type="button"
                >
                  {t('common:feedback.go-to-cards')}
                </button>
              </p>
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
          <div className="mt-4">
            <Button
              aria-label={sendLabel}
              iconLeft={<SpeechBubbleIcon />}
              id="feedback-send"
              onClick={send}
            >
              {sendLabel}
            </Button>
          </div>
        </Box>
      </Container>
    </section>
  )
}
