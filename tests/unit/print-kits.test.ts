import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { localizedPath, printableKitPath } from '~/utils/localizedPaths'
import printKits from '~/utils/printKits.json'
import { publicPath } from '~/utils/publicContent'
import { publicMarkdown } from '~/utils/publicMarkdown'

const counts = [
  [12, 4],
  [24, 6],
  [54, 11],
  [102, 19],
  [504, 86],
  [1440, 242],
]

test.each(['es', 'en'] as const)('%s kits are the listed files', lang => {
  expect(printKits[lang].map(kit => [kit.cards, kit.sheets])).toEqual(counts)
  for (const { cards, file } of printKits[lang]) {
    const digest = createHash('sha256')
      .update(readFileSync(`public/print-kits/${file}`))
      .digest('hex')
    expect(file).toBe(`kit-${lang}-${cards}.${digest.slice(0, 12)}.pdf`)
  }
})

test.each(['es', 'en'] as const)(
  '%s Markdown links only the kits of its language',
  lang => {
    const markdown = publicMarkdown(localizedPath(printableKitPath, lang), lang)
    expect(markdown.match(/https:\S+\/print-kits\/[^)]+/g)).toEqual(
      printKits[lang].map(
        ({ file }) => `https://coronabingo.com.ar/print-kits/${file}`,
      ),
    )
    expect(markdown).not.toMatch(/\{\{|<\d>|undefined/)
    expect(markdown.match(/^- \d+: \S/gm)).toHaveLength(90)
    expect(publicMarkdown('/', lang)).toContain(
      `](${publicPath(printableKitPath, lang)})`,
    )
    expect(publicMarkdown('/', lang)).toContain(
      '[Google Meet](https://meet.google.com/)',
    )
  },
)
