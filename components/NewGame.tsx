import { useEffect, useRef } from 'react'
import useToast from '~/hooks/useToast'
import { scrollToTop } from '~/utils/scrollToTop'

const VISIBLE_FOR = 5000
// The close button of a toast leaves with it.
const CONTROLS =
  'a, button:not(.cb-message-close), input, select, summary, textarea'

/**
 * Says that the cards on screen belong to another game. Mount it only during
 * a game: after room setup, the wait already told everyone.
 */
export default function NewGame({ playNumber }: { playNumber: number }) {
  const { createToast } = useToast()
  const shown = useRef(playNumber)

  useEffect(() => {
    if (shown.current === playNumber) return
    shown.current = playNumber
    createToast('playerId:replay.started', 'success', VISIBLE_FOR)
    // Whoever is writing a comment or using the header stays there. Checking
    // for the body is not enough: Safari leaves the focus on the page content.
    if (document.activeElement?.matches(CONTROLS)) return
    scrollToTop()
    // Only the host of an online draw has it.
    document.getElementById('next-number')?.focus({ preventScroll: true })
  }, [playNumber])

  return null
}
