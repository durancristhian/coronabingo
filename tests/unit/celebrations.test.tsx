import React from 'react'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Celebrations from '~/components/Celebrations'
import Confetti from '~/components/Confetti'
import { roomFixture, Translation } from './fixtures'

test('inactive celebrations announce the action they perform', () => {
  render(
    <Translation>
      <Celebrations room={roomFixture({ confettiType: 'confetti' })} />
    </Translation>,
  )
  expect(
    screen.getByRole('button', { name: 'Show balloons' }),
  ).toHaveTextContent('Show balloons')
  expect(screen.getByRole('button', { name: 'Hide confetti' })).toBeEnabled()
})

for (const type of ['confetti', 'pallbearers'] as const) {
  test(`${type}: each piece takes its own place, whatever comes before it`, () => {
    const { container } = render(
      <div>
        <h2>Title</h2>
        <div>Cards</div>
        <Confetti type={type} />
      </div>,
    )
    const pieces = [...container.querySelectorAll('.confetti-base')]
    expect(pieces).toHaveLength(20)
    // confetti.css places them by their position among their siblings.
    pieces.forEach((piece, index) => {
      expect(piece.matches(`:nth-child(${index + 1})`)).toBe(true)
    })
  })
}
