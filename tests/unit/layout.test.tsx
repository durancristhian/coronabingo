import { render, screen } from '@testing-library/react'
import React from 'react'
import { expect, test, vi } from 'vitest'
import Layout from '~/components/Layout'
import { logEvent } from '~/utils/gtag'
import { Translation } from './fixtures'

vi.mock('~/utils/gtag', () => ({ logEvent: vi.fn() }))

const page = () => (
  <Translation>
    <Layout>Content</Layout>
  </Translation>
)

test('blocked storage is reported once, however many updates arrive', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked')
  })
  const view = render(page())
  view.rerender(page())
  view.rerender(page())

  expect(screen.getByText(/can't save game data/)).toBeVisible()
  expect(logEvent).toHaveBeenCalledTimes(1)
  expect(logEvent).toHaveBeenCalledWith(
    'no_local_storage_support',
    expect.objectContaining({ ui_language: 'en' }),
  )
})
