import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Confetti from '~/components/Confetti'
import ConfettiButton from '~/components/ConfettiButton'
import { Room } from '~/interfaces/models/Room'
import { hasHostConfetti } from '~/utils/hostConfetti'
import { roomFixture, Translation } from './fixtures'

test('the button says what it does and writes it to the room', async () => {
  const update = vi.fn().mockResolvedValue(undefined)
  const ref = ({ update } as unknown) as Room['ref']
  const button = (confettiType: Room['confettiType']) => (
    <Translation>
      <ConfettiButton
        room={roomFixture({ bingoSpinner: false, confettiType, ref })}
      />
    </Translation>
  )
  const { rerender } = render(button(''))
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Show confetti' }))
  })
  expect(update).toHaveBeenLastCalledWith({ confettiType: 'confetti' })

  rerender(button('confetti'))
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Hide confetti' }))
  })
  expect(update).toHaveBeenLastCalledWith({ confettiType: '' })
})

test('only a physical draw shows confetti that its host can stop', () => {
  const saved = (bingoSpinner: boolean, confettiType: string) =>
    hasHostConfetti({
      bingoSpinner,
      confettiType: confettiType as Room['confettiType'],
    })
  expect(saved(false, 'confetti')).toBe(true)
  expect(saved(false, '')).toBe(false)
  // Saved by a tab with an earlier release.
  expect(saved(true, 'confetti')).toBe(false)
  expect(saved(false, 'balloons')).toBe(false)
})

test('each piece takes its own place, whatever comes before it', () => {
  const { container } = render(
    <div>
      <h2>Title</h2>
      <div>Cards</div>
      <Confetti />
    </div>,
  )
  const pieces = [...container.querySelectorAll('.confetti-base')]
  expect(pieces).toHaveLength(20)
  // confetti.css places them by their position among their siblings.
  pieces.forEach((piece, index) => {
    expect(piece.matches(`:nth-child(${index + 1})`)).toBe(true)
  })
})
