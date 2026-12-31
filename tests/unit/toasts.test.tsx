import React from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import { toast, ToastContainer } from 'react-toastify'
import { beforeEach, expect, test, vi } from 'vitest'
import useToast from '~/hooks/useToast'
import { Translation } from './fixtures'

beforeEach(() => {
  vi.useFakeTimers()
})

function setup() {
  render(<ToastContainer />)
  return renderHook(() => useToast(), { wrapper: Translation }).result.current
}

const wait = (milliseconds: number) =>
  act(async () => vi.advanceTimersByTimeAsync(milliseconds))

test('an error closes by itself after ten seconds', async () => {
  const { createToast } = setup()
  const id = createToast('admin:error', 'error')
  await wait(9900)
  expect(toast.isActive(id)).toBe(true)
  await wait(200)
  expect(toast.isActive(id)).toBe(false)
})

test('a saving message waits for its result, which then closes by itself', async () => {
  const { createToast, updateToast } = setup()
  const id = createToast('admin:saving', 'information')
  await wait(60000)
  updateToast('admin:error', 'error', id)
  await wait(9900)
  expect(toast.isActive(id)).toBe(true)
  expect(screen.getByText(/We couldn.t/)).toBeVisible()
  await wait(200)
  expect(toast.isActive(id)).toBe(false)
})

test('a message with its own time keeps it', async () => {
  const { createToast } = setup()
  const id = createToast('common:copied', 'information', 2000)
  await wait(1900)
  expect(toast.isActive(id)).toBe(true)
  await wait(200)
  expect(toast.isActive(id)).toBe(false)
})
