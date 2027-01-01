import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Message from '~/components/Message'
import NewGame from '~/components/NewGame'
import { scrollToTop } from '~/utils/scrollToTop'
import { Translation } from './fixtures'

vi.mock('~/utils/scrollToTop', () => ({ scrollToTop: vi.fn() }))

const view = (playNumber: number) => (
  <Translation>
    <NewGame playNumber={playNumber} />
    <button id="next-number">Next number</button>
    <textarea aria-label="Comment" />
    <Message closeLabel="Close" onClose={() => undefined} type="information">
      No connection
    </Message>
  </Translation>
)

test('a new game moves the focus to the draw, unless someone is using a control', () => {
  const { rerender } = render(view(1))
  screen.getByRole('textbox').focus()
  rerender(view(2))
  expect(screen.getByRole('textbox')).toHaveFocus()
  expect(scrollToTop).not.toHaveBeenCalled()

  // A notice about the connection leaves by itself, and its button with it.
  screen.getByRole('button', { name: 'Close' }).focus()
  rerender(view(3))
  expect(screen.getByRole('button', { name: 'Next number' })).toHaveFocus()
  expect(scrollToTop).toHaveBeenCalledTimes(1)
})
