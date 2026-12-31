/* eslint-disable @typescript-eslint/no-var-requires */
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')

const root = path.resolve(__dirname, '../..')

test('locale validator accepts the texts and names a nested key missing in one language', t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'coronabingo-locales-'))
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }))
  for (const source of [
    'i18n.json',
    'locales',
    'scripts/validate-locales.ts',
  ]) {
    fs.cpSync(path.join(root, source), path.join(fixture, source), {
      recursive: true,
    })
  }
  const validate = () =>
    spawnSync(
      process.execPath,
      [
        require.resolve('ts-node/dist/bin'),
        '--project',
        path.join(root, 'tsconfig.scripts.json'),
        path.join(fixture, 'scripts/validate-locales.ts'),
      ],
      { cwd: fixture, encoding: 'utf8', timeout: 30_000 },
    )
  const valid = validate()
  assert.equal(valid.status, 0, valid.stderr)

  const file = path.join(fixture, 'locales/en/playerId.json')
  const texts = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete texts.dreams['45']
  fs.writeFileSync(file, JSON.stringify(texts))
  const invalid = validate()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /playerId\.json\.dreams\.45/)
})
