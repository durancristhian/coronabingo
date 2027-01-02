const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')

const root = path.resolve(__dirname, '../..')

test('a cached build publishes the classes of the current source', t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'coronabingo-css-'))
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }))
  for (const source of [
    'i18n.json',
    'next.config.js',
    'package-lock.json',
    'postcss.config.js',
    'scripts/postcss-content-dependencies.js',
    'tailwind.config.js',
    'tsconfig.json',
    'utils/printKits.json',
  ]) {
    fs.cpSync(path.join(root, source), path.join(fixture, source))
  }
  fs.symlinkSync(
    path.join(root, 'node_modules'),
    path.join(fixture, 'node_modules'),
  )
  const write = (name, content) => {
    const file = path.join(fixture, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }
  const publishedClasses = () => {
    const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
    for (const name of ['NODE_ENV', 'UI_TESTS', 'FIRESTORE_EMULATOR_HOST']) {
      delete env[name]
    }
    const result = spawnSync(
      process.execPath,
      [
        require.resolve('next/dist/bin/next'),
        'build',
        '--webpack',
        '--experimental-build-mode=compile',
      ],
      { cwd: fixture, encoding: 'utf8', env, timeout: 60_000 },
    )
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const folder = path.join(fixture, '.next/static/css')
    const css = fs
      .readdirSync(folder)
      .filter(name => name.endsWith('.css'))
      .map(name => fs.readFileSync(path.join(folder, name), 'utf8'))
      .join('')
    return css.match(/\.cursor-[\w-]+/g).sort()
  }

  write('styles.css', "@import 'tailwindcss/utilities';")
  write(
    'pages/_app.tsx',
    "import '../styles.css'\nexport default function App() { return null }",
  )
  write('components/Changed.tsx', "export default 'cursor-auto'")
  write('components/Removed.tsx', "export default 'cursor-text'")
  write('utils/backgroundCell.ts', "export default 'cursor-move'")
  assert.deepEqual(publishedClasses(), [
    '.cursor-auto',
    '.cursor-move',
    '.cursor-text',
  ])

  write('components/Changed.tsx', "export default 'cursor-default'")
  fs.rmSync(path.join(fixture, 'components/Removed.tsx'))
  write('components/folder/Added.tsx', "export default 'cursor-wait'")
  write('utils/backgroundCell.ts', "export default 'cursor-pointer'")
  assert.deepEqual(publishedClasses(), [
    '.cursor-default',
    '.cursor-pointer',
    '.cursor-wait',
  ])

  const config = fs.readFileSync(
    path.join(fixture, 'postcss.config.js'),
    'utf8',
  )
  write('postcss.config.js', config.replace("'./utils/backgroundCell.ts',", ''))
  assert.deepEqual(publishedClasses(), ['.cursor-default', '.cursor-wait'])
})
