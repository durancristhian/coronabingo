/* eslint-disable @typescript-eslint/no-var-requires */
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')

const root = path.resolve(__dirname, '../..')

const catalogs = ['tickets.json', 'tickets-v2.json', 'tickets-metadata.json']

/** Runs the real command on a copy of the catalogs, after changing one. */
function validate(t, name, change) {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'coronabingo-cards-'))
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }))
  // Run an unchanged copy of the real entrypoint without touching the catalog.
  const script = path.join(fixture, 'scripts/validate-tickets.ts')
  for (const source of [
    'scripts/validate-tickets.ts',
    'scripts/ticket-catalog.ts',
    'scripts/ticket-generator.ts',
    'utils/cardAllocation.ts',
    'interfaces/custom/Ticket.ts',
    ...catalogs.map(catalog => `public/${catalog}`),
  ]) {
    const destination = path.join(fixture, source)
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    fs.copyFileSync(path.join(root, source), destination)
  }
  if (change) {
    const file = path.join(fixture, 'public', name)
    const cards = JSON.parse(fs.readFileSync(file, 'utf8'))
    change(cards)
    fs.writeFileSync(file, JSON.stringify(cards))
  }
  const result = spawnSync(
    process.execPath,
    [
      require.resolve('ts-node/dist/bin'),
      '--project',
      path.join(root, 'tsconfig.scripts.json'),
      script,
    ],
    { cwd: fixture, encoding: 'utf8', timeout: 30_000 },
  )
  assert.ifError(result.error)
  assert.equal(result.signal, null)
  return result
}

test('card validator accepts both catalogs', t => {
  const result = validate(t)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Both ticket catalogs have valid counts/)
  assert.equal(result.stderr, '')
})

test('card validator fails for excessive overlap and preserves diagnostics', t => {
  const result = validate(t, 'tickets.json', cards => {
    const numbers = cards[0].filter(Boolean)
    const others = Array.from({ length: 90 }, (_, i) => i + 1)
      .filter(number => !numbers.includes(number))
      .slice(0, 4)
    cards[1] = [...numbers.slice(0, 11), ...others]
  })
  assert.match(result.stderr, /AssertionError/)
  assert.match(result.stderr, /Cards sharing more than 10 numbers/)
  assert.match(result.stderr, /1 and 2: 11/)
  assert.equal(result.status, 1)
})

test('card validator rejects valid cards that are not the published ones', t => {
  const result = validate(t, 'tickets-v2.json', cards => {
    cards.push(...cards.splice(0, 6))
  })
  assert.match(result.stderr, /Our own cards must never change/)
  assert.equal(result.status, 1)
})
