import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { OUTPUTS, readIllustrations } from '~/scripts/illustrations'
import { PICTURES_VERSION } from '~/utils/backgroundCell'

const read = (file: string) => readFileSync(file, 'utf8')

test.each(Object.entries(OUTPUTS))(
  'the published %s are the ones drawn in their source',
  (source, folder) => {
    const drawings = readIllustrations(
      read(`design/illustrations/${source}.txt`),
    )
    expect(drawings.length).toBeGreaterThan(0)
    expect(
      drawings
        .filter(([name, svg]) => read(`${folder}/${name}.svg`) !== svg)
        .map(([name]) => name),
    ).toEqual([])
  },
)

test('the stylesheets ask for the current version of the pictures', () => {
  const pictures = ['background-cell', 'styles'].flatMap(
    name =>
      read(`public/css/${name}.css`).match(
        /\/(background-cells|cursor)\/[^']+/g,
      ) || [],
  )
  expect(pictures).toHaveLength(4)
  for (const picture of pictures) {
    expect(picture).toMatch(new RegExp(`\\?v=${PICTURES_VERSION}$`))
  }
})

test.each([
  ['an unknown color', 'a:\nX c 1 2 3', 'a: unknown color'],
  ['an unknown shape', 'a:\nR z 1 2', 'a: unknown shape'],
  ['a missing number', 'a:\nR c 1 2', 'a: wrong numbers'],
  ['an open group', 'a:\n@scale(.9)\nR c 1 2 3', 'a: a group is not closed'],
  ['a repeated name', 'a:\nR c 1 2 3\na:', 'a is there twice'],
])('%s stops the generator', (_, source, message) => {
  expect(() => readIllustrations(source)).toThrow(message)
})
