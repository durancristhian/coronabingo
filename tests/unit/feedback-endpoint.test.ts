import { NextApiRequest, NextApiResponse } from 'next'
import { beforeEach, expect, test, vi } from 'vitest'

const form = vi.fn()

interface RequestOptions {
  address?: string
  body?: unknown
  host?: string
  method?: string
  origin?: string
}

async function post({
  address = '10.0.0.1',
  body = { text: 'Letras más grandes' },
  host = 'coronabingo.com.ar',
  method = 'POST',
  origin = `https://${host}`,
}: RequestOptions = {}) {
  const { default: handler } = await import('~/pages/api/feedback')
  const end = vi.fn()
  const status = vi.fn(() => ({ end }))
  await handler(
    ({
      body,
      headers: { host, origin, 'x-forwarded-for': address },
      method,
    } as unknown) as NextApiRequest,
    ({ setHeader: vi.fn(), status } as unknown) as NextApiResponse,
  )
  return (status.mock.calls as unknown[][])[0][0]
}

const deliveredText = () =>
  form.mock.calls[0][1].body.get('entry.967853299') as string

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('fetch', form.mockReset().mockResolvedValue({ status: 200 }))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

test('Production delivers only the trimmed comment', async () => {
  expect(await post({ body: { text: '  Más música  ', room: 'x' } })).toBe(204)
  expect([...form.mock.calls[0][1].body.keys()]).toEqual(['entry.967853299'])
  expect(deliveredText()).toBe('Más música')
})

test('Comments from other hosts are labelled as tests', async () => {
  await post({ host: 'coronabingo-abc.vercel.app' })
  expect(deliveredText()).toBe('[prueba] Letras más grandes')
})

test.each([302, 400, 401, 500])(
  'A form answering %i is never reported as delivered',
  async status => {
    form.mockResolvedValue({ status })
    expect(await post()).toBe(502)
  },
)

test('An unreachable form is a failure', async () => {
  form.mockRejectedValue(new Error('timeout'))
  expect(await post()).toBe(502)
})

test('Invalid requests never reach the form', async () => {
  expect(await post({ method: 'GET' })).toBe(405)
  expect(await post({ origin: 'https://example.com' })).toBe(403)
  expect(await post({ origin: '' })).toBe(403)
  expect(await post({ body: { text: '   ' } })).toBe(400)
  expect(await post({ body: { text: 'a'.repeat(1001) } })).toBe(400)
  expect(await post({ body: { text: ['a'] } })).toBe(400)
  expect(await post({ body: null })).toBe(400)
  expect(form).not.toHaveBeenCalled()
})

test('Repeated submissions stop per address and recover later', async () => {
  vi.useFakeTimers()
  for (let i = 0; i < 30; i++) expect(await post()).toBe(204)
  expect(await post()).toBe(429)
  expect(await post({ address: '10.0.0.2' })).toBe(204)
  vi.advanceTimersByTime(10 * 60 * 1000 + 1)
  expect(await post()).toBe(204)
})
