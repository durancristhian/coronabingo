import { readdirSync, readFileSync } from 'fs'
import { expect, it } from 'vitest'

// next.config.js leaves re2js and the Buffer polyfill out of the browser code.
// If a Firebase update fails here, check that listeners, transactions and
// writes still never reach them before changing these expectations.
const dist = 'node_modules/@firebase/firestore/dist'
const common = readdirSync(dist).filter(file =>
  /^common-.*\.esm\.js$/.test(file),
)
const lines = readFileSync(`${dist}/${common[0]}`, 'utf8').split('\n')

const uses = (name: RegExp) => {
  let owner = ''
  return lines.flatMap(line => {
    owner = /^(?:async )?(?:class|function) (\w+)/.exec(line)?.[1] || owner
    return name.test(line) && !/^\s*(\/\/|\*|import)/.test(line)
      ? [`${owner}: ${name.exec(line)?.[0]}`]
      : []
  })
}

it('only pipeline text searches use the regular-expression engine', () => {
  expect(common).toHaveLength(1)
  expect(lines.filter(line => line.includes(`from 're2js'`))).toEqual([
    `import { RE2JS } from 're2js';`,
  ])
  expect(uses(/\bRE2JS\b\.?\w*/)).toEqual([
    '__PRIVATE_CoreLike: RE2JS.compile',
    '__PRIVATE_CoreRegexContains: RE2JS.compile',
    '__PRIVATE_CoreRegexMatch: RE2JS.compile',
  ])
})

it('Firestore only asks whether bytes are a Buffer or a Uint8Array', () => {
  const buffers = lines.filter(
    line => /\bBuffer\b/.test(line) && !/^\s*(\/\/|\*)/.test(line),
  )
  expect(buffers).toHaveLength(1)
  expect(buffers[0]).toMatch(
    /\w+ instanceof Buffer \|\| \w+ instanceof Uint8Array/,
  )
})
