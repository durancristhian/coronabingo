import { expect, test } from 'vitest'
import enHome from '~/locales/en/index.json'
import esHome from '~/locales/es/index.json'
import ticketsMetadata from '~/public/tickets-metadata.json'
import { homeFaqQuestions } from '~/utils/homeFaq'
import { publicMarkdown } from '~/utils/publicMarkdown'

test.each([
  ['es', esHome],
  ['en', enHome],
] as const)('%s Markdown answers every home question', (lang, home) => {
  expect([...homeFaqQuestions, 'title'].sort()).toEqual(
    Object.keys(home.faq).sort(),
  )
  const markdown = publicMarkdown('/', lang)
  for (const id of homeFaqQuestions)
    expect(markdown).toContain(`### ${home.faq[id].question}\n\n`)
  expect(markdown).not.toMatch(/\{\{|<\d>|undefined/)
})

test.each(['es', 'en'])('%s takes the player limit from the cards', lang => {
  const { maxPlayers } = ticketsMetadata
  expect(publicMarkdown('/', lang)).toMatch(
    lang === 'es'
      ? `De 2 a ${maxPlayers} en cada sala`
      : `From 2 to ${maxPlayers} in each room`,
  )
})
