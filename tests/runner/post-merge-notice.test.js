const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const { husky } = require('../../package.json')

test('a merge asks for setup only when it changes dependencies or Node', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'coronabingo-merge-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  // Git sets its own variables when a hook runs these tests.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  )
  const run = (command, args) => {
    const result = spawnSync(command, args, {
      cwd: root,
      env,
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  const git = (...args) =>
    run('git', [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@localhost',
      ...args,
    ])
  const commit = file => {
    fs.writeFileSync(path.join(root, file), `${Math.random()}`)
    git('add', file)
    git('commit', '--quiet', '-m', file)
  }
  const noticeAfterMerging = file => {
    git('switch', '--quiet', '-c', `change-${file}`)
    commit(file)
    git('switch', '--quiet', 'main')
    git('merge', '--quiet', '--ff-only', `change-${file}`)
    return run('sh', ['-c', husky.hooks['post-merge']])
  }

  git('init', '--quiet', '--initial-branch=main')
  commit('README.md')
  assert.equal(noticeAfterMerging('page.tsx'), '')
  for (const file of ['.nvmrc', 'package.json', 'package-lock.json']) {
    assert.match(noticeAfterMerging(file), /bash scripts\/setup-worktree\.sh/)
  }
})
