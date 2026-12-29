import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ToastContainer } from 'react-toastify'
import { beforeEach, expect, test, vi } from 'vitest'
import DownloadSpreadsheet from '~/components/DownloadSpreadsheet'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { rememberPreparedRoom } from '~/utils/preparedRooms'
import { roomFixture, Translation } from './fixtures'

const exporter = vi.hoisted(() => vi.fn())
vi.mock('zipcelx', () => ({ default: exporter }))

const guest = { id: 'guest', name: 'Guest', tickets: '3,4' } as Player
const host = { id: 'host', name: 'Host', tickets: '1,2' } as Player
const room = roomFixture({
  name: 'Export room',
  adminId: 'host',
  readyToPlay: true,
})

const tree = (players = [guest, host], changes: Partial<Room> = {}) => (
  <Translation>
    <DownloadSpreadsheet room={{ ...room, ...changes }} players={players} />
    <ToastContainer />
  </Translation>
)
const button = () => screen.queryByRole('button', { name: 'Download' })

beforeEach(() => {
  window.localStorage.clear()
  exporter.mockReset().mockResolvedValue(undefined)
})

test('the download appears only when it can include everyone', async () => {
  rememberPreparedRoom(room.id)
  const view = render(tree())
  expect(await screen.findByRole('button', { name: 'Download' })).toBeVisible()

  view.rerender(tree([guest]))
  expect(button()).not.toBeInTheDocument()
  view.rerender(tree([guest, host, { ...guest, id: 'new', tickets: '' }]))
  expect(button()).not.toBeInTheDocument()
  view.rerender(tree([guest, host], { readyToPlay: false }))
  expect(button()).not.toBeInTheDocument()

  view.rerender(tree())
  expect(button()).toBeVisible()
})

test('a browser that did not prepare the room never offers the download', async () => {
  rememberPreparedRoom('another-room')
  render(tree())
  await act(() => new Promise(resolve => setTimeout(resolve, 50)))
  expect(button()).not.toBeInTheDocument()
})

test('the file lists every player under the same columns', async () => {
  rememberPreparedRoom(room.id)
  render(tree())
  fireEvent.click(await screen.findByRole('button', { name: 'Download' }))
  const base = `${window.location.origin}/en/room/room-a`
  const row = (...values: string[]) =>
    values.map(value => ({ value, type: 'string' }))
  expect(exporter).toHaveBeenCalledTimes(1)
  expect(exporter).toHaveBeenCalledWith({
    filename: 'Export room',
    sheet: {
      data: [
        row('Room', 'Export room'),
        row('Link', base),
        [
          { value: 'Players', type: 'string' },
          { value: 2, type: 'number' },
        ],
        row('Host', 'Host'),
        row(''),
        row('Name', 'Cards', '', 'Link'),
        row('Guest', '3', '4', `${base}/guest`),
        row('Host', '1', '2', `${base}/host`),
      ],
    },
  })
})

test('a failed download says so and can be retried', async () => {
  rememberPreparedRoom(room.id)
  exporter.mockRejectedValueOnce(new Error('No memory'))
  render(tree())
  fireEvent.click(await screen.findByRole('button', { name: 'Download' }))
  expect(
    await screen.findByText("We couldn't download the spreadsheet. Try again."),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Download' }))
  await waitFor(() => expect(exporter).toHaveBeenCalledTimes(2))
})
