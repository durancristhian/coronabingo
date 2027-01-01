const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const {
  findRunningTool,
  launchedByT3,
  preserveEnvironment,
  readSetupRecord,
  setupInputs,
  setupProblem,
  validateRuntime,
  verifyArtifact,
  writeSetupRecord,
} = require('../../scripts/worktree-setup')

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coronabingo-setup-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return root
}

test('copies env once with private permissions and preserves subsequent local edits', t => {
  const root = fixture(t)
  const source = path.join(root, 'approved-env')
  const destination = path.join(root, '.env')
  fs.writeFileSync(source, 'PRIVATE=source\n')
  preserveEnvironment(root, source)
  assert.equal(fs.statSync(destination).mode & 0o777, 0o600)
  fs.writeFileSync(destination, 'PRIVATE=local\n')
  fs.unlinkSync(source)
  preserveEnvironment(root, source)
  assert.equal(fs.readFileSync(destination, 'utf8'), 'PRIVATE=local\n')
})

test('refuses missing and symlinked sources without creating a destination', t => {
  const root = fixture(t)
  const source = path.join(root, 'approved-env')
  assert.throws(() => preserveEnvironment(root, source), /source .env/)
  fs.symlinkSync(path.join(root, 'absent'), source)
  assert.throws(() => preserveEnvironment(root, source), /source .env/)
  assert.equal(fs.existsSync(path.join(root, '.env')), false)
})

test('refuses destination symlinks including dangling links', t => {
  const root = fixture(t)
  fs.symlinkSync(path.join(root, 'absent'), path.join(root, '.env'))
  assert.throws(() => preserveEnvironment(root, 'unused'), /regular file/)
})

test('setup installs the Node version when nvm has none to activate', t => {
  const root = fixture(t)
  const script = path.join(root, 'scripts/setup-worktree.sh')
  fs.mkdirSync(path.dirname(script))
  fs.copyFileSync(
    path.join(__dirname, '../../scripts/setup-worktree.sh'),
    script,
  )
  fs.writeFileSync(
    path.join(root, 'scripts/worktree-setup.js'),
    "console.log('setup ran')",
  )
  fs.writeFileSync(path.join(root, '.nvmrc'), '0.0.0\n')
  // Like nvm.sh, which returns 3 when it cannot activate an installed version.
  fs.writeFileSync(
    path.join(root, 'nvm.sh'),
    '[[ "${1:-}" == --no-use ]] || return 3\nnvm() { echo "nvm $1"; }\n',
  )
  const { status, stdout } = spawnSync('bash', [script], {
    env: { ...process.env, NVM_DIR: root },
    encoding: 'utf8',
  })
  assert.equal(status, 0)
  assert.match(stdout, /^nvm install\n[^]*setup ran\n$/)
})

test('accepts the expected emulator artifact and rejects missing, corrupt or stale files', async t => {
  const root = fixture(t)
  const file = path.join(root, 'emulator.jar')
  const metadata = {
    expectedSize: 3,
    expectedChecksumSHA256:
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  }
  assert.equal(await verifyArtifact(file, metadata), false)
  fs.writeFileSync(file, 'abc')
  assert.equal(await verifyArtifact(file, metadata), true)
  fs.writeFileSync(file, 'xyz')
  assert.equal(await verifyArtifact(file, metadata), false)
  fs.writeFileSync(file, 'different-version')
  assert.equal(await verifyArtifact(file, metadata), false)
})

function preparedWorktree(t) {
  const root = fixture(t)
  fs.writeFileSync(path.join(root, '.nvmrc'), '24.21.0\n')
  fs.writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ packageManager: 'npm@11.19.0' }),
  )
  fs.writeFileSync(path.join(root, 'package-lock.json'), '{"lock":1}')
  fs.mkdirSync(path.join(root, 'node_modules'))
  fs.writeFileSync(
    path.join(root, 'node_modules', '.package-lock.json'),
    '{"installed":1}',
  )
  fs.writeFileSync(path.join(root, '.env'), 'PRIVATE=local\n')
  const record = { ...setupInputs(root) }
  const probes = {
    nodeVersion: '24.21.0',
    npmVersion: '11.19.0',
    javaMajor: 25,
    chromiumReady: true,
    emulatorReady: true,
  }
  return { root, record, probes }
}

test('rejects runtime drift against repository runtime files', t => {
  const { root } = preparedWorktree(t)
  validateRuntime(root, '24.21.0', '11.19.0')
  assert.throws(() => validateRuntime(root, '26.0.0', '11.19.0'), /Use Node/)
  assert.throws(() => validateRuntime(root, '24.21.0', '12.0.0'), /Use Node/)
})

test('writes a setup record and reads it back', t => {
  const root = fixture(t)
  assert.equal(readSetupRecord(root), null)
  writeSetupRecord(root, { launchedBy: 'T3' })
  assert.deepEqual(readSetupRecord(root), { launchedBy: 'T3' })
})

test('attributes setup to T3 only for its own worktree path', t => {
  const root = fixture(t)
  assert.equal(launchedByT3(root, { T3CODE_WORKTREE_PATH: root }), true)
  assert.equal(launchedByT3(root, { T3CODE_WORKTREE_PATH: '' }), false)
  assert.equal(launchedByT3(root, {}), false)
  assert.equal(launchedByT3(root, { T3CODE_WORKTREE_PATH: os.tmpdir() }), false)
})

test('check passes only while setup inputs and tooling still match', t => {
  const { root, record, probes } = preparedWorktree(t)
  assert.equal(setupProblem(root, record, probes), null)
  assert.match(setupProblem(root, null, probes), /Setup has not completed/)
  assert.match(
    setupProblem(root, record, { ...probes, nodeVersion: '26.0.0' }),
    /Use Node 24.21.0/,
  )
  assert.match(
    setupProblem(root, record, { ...probes, javaMajor: 24 }),
    /Java 25\+/,
  )
  assert.match(
    setupProblem(root, record, { ...probes, chromiumReady: false }),
    /Chromium is missing/,
  )
  assert.match(
    setupProblem(root, record, { ...probes, emulatorReady: false }),
    /Firestore emulator/,
  )
  fs.writeFileSync(path.join(root, 'package-lock.json'), '{"lock":2}')
  assert.match(setupProblem(root, record, probes), /package-lock.json changed/)
  fs.writeFileSync(path.join(root, 'package-lock.json'), '{"lock":1}')
  fs.rmSync(path.join(root, 'node_modules'), { recursive: true })
  assert.match(setupProblem(root, record, probes), /node_modules no longer/)
  fs.mkdirSync(path.join(root, 'node_modules'))
  fs.writeFileSync(
    path.join(root, 'node_modules', '.package-lock.json'),
    '{"installed":1}',
  )
  assert.equal(setupProblem(root, record, probes), null)
  fs.rmSync(path.join(root, '.env'))
  fs.symlinkSync(path.join(root, 'package.json'), path.join(root, '.env'))
  assert.match(setupProblem(root, record, probes), /\.env is missing/)
})

test('finds a server of this checkout, not of another or other programs', async t => {
  const root = fixture(t)
  const other = fixture(t)
  const start = async (cwd, file) => {
    fs.mkdirSync(path.join(cwd, path.dirname(file)), { recursive: true })
    fs.writeFileSync(
      path.join(cwd, file),
      'console.log(1); setInterval(() => {}, 1000)',
    )
    const child = spawn(process.execPath, [file, 'dev'], { cwd })
    t.after(() => child.kill())
    await new Promise(resolve => child.stdout.once('data', resolve))
    return child
  }
  await start(other, 'node_modules/next/dist/bin/next')
  await start(root, 'node_modules/typescript/lib/tsserver.js')
  assert.equal(findRunningTool(root), null)
  const server = await start(root, 'node_modules/next/dist/bin/next')
  assert.match(findRunningTool(root), new RegExp(`^process ${server.pid} `))
})
