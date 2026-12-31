import React from 'react'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Celebrations from '~/components/Celebrations'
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
