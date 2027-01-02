import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Options from '~/components/Options'
import { roomFixture, Translation } from './fixtures'

const names = (isAdmin: boolean, bingoSpinner: boolean) => {
  const { unmount } = render(
    <Translation>
      <Options
        isAdmin={isAdmin}
        isOver={false}
        room={roomFixture({ bingoSpinner })}
      />
    </Translation>,
  )
  const buttons = screen
    .getAllByRole('button')
    .map(button => button.getAttribute('aria-label'))
  unmount()
  return buttons
}

test('only the host of a physical draw can drop confetti', () => {
  const background = 'Empty cell background'
  expect(names(true, false)).toEqual([
    'Show confetti',
    background,
    'Play another game',
  ])
  expect(names(true, true)).toEqual([background, 'Play another game'])
  expect(names(false, false)).toEqual([background])
})
