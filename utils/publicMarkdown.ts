// Only for the server: these texts would grow the JavaScript of every page.
import esHome from '~/locales/es/index.json'
import enHome from '~/locales/en/index.json'
import esKit from '~/locales/es/printableKit.json'
import enKit from '~/locales/en/printableKit.json'
import esPlayer from '~/locales/es/playerId.json'
import enPlayer from '~/locales/en/playerId.json'
import { localizedPath, printableKitPath } from '~/utils/localizedPaths'
import printKits from '~/utils/printKits.json'
import {
  printKitUrl,
  publicLinks,
  publicPath,
  siteOrigin,
  trustContent,
  TrustPage,
} from '~/utils/publicContent'

function printableKitMarkdown(lang: string, links: string) {
  const en = lang === 'en'
  const kit = en ? enKit : esKit
  const { free, paper, repeated } = kit.faq
  return [
    `# ${kit.title}`,
    kit.intro,
    `## ${kit.downloads.title}`,
    printKits[en ? 'en' : 'es']
      .map(({ cards, file, sheets }) => {
        const label = kit.downloads.button
          .replace('{{cards}}', String(cards))
          .replace('{{sheets}}', String(sheets))
        return `- [${label}](${siteOrigin}${printKitUrl(file)})`
      })
      .join('\n'),
    `## ${kit.online.title}`,
    kit.online.description,
    `[${kit.online.button}](${publicPath('/', lang)})`,
    `## ${kit['how-to-play'].title}`,
    kit['how-to-play'].steps
      .map((step, index) => `${index + 1}. ${step}`)
      .join('\n'),
    `## ${kit.meanings.title}`,
    kit.meanings.description,
    Object.entries((en ? enPlayer : esPlayer).dreams)
      .map(([number, meaning]) => `- ${number}: ${meaning}`)
      .join('\n'),
    `## ${kit.faq.title}`,
    ...[free, paper, repeated].map(
      ({ answer, question }) => `### ${question}\n\n${answer}`,
    ),
    links,
    '',
  ].join('\n\n')
}

export function publicMarkdown(path: string, lang: string) {
  const en = lang === 'en'
  const links = publicLinks(lang)
    .map(link => `- [${link.label}](${link.url})`)
    .join('\n')
  if (path === localizedPath(printableKitPath, lang)) {
    return printableKitMarkdown(lang, links)
  }
  if (path !== '/') {
    const page = trustContent(lang)[path.slice(1) as TrustPage]
    return `# ${page.title}\n\n${page.paragraphs.join('\n\n')}\n\n${links}\n`
  }
  const home = en ? enHome : esHome
  const steps = Object.values(home['how-to-play']).filter(
    value => typeof value !== 'string',
  ) as { title: string; description: string }[]
  // Translations mark the only link of an answer as `<0>label</0>`.
  const faqLinks: Record<string, string> = {
    printable: publicPath(printableKitPath, lang),
    remote: 'https://meet.google.com/',
  }
  return [
    '# Coronabingo',
    home.intro,
    home.description,
    `## ${home['how-to-play'].title}`,
    ...steps.map(step => `### ${step.title}\n\n${step.description}`),
    `## ${home.faq.title}`,
    ...(['free', 'join', 'draw', 'remote', 'printable'] as const).map(name => {
      const { answer, question } = home.faq[name]
      return `### ${question}\n\n${answer.replace(
        /<0>(.*?)<\/0>/,
        `[$1](${faqLinks[name]})`,
      )}`
    }),
    links,
    '[Agent instructions](/llms.txt)',
    '',
  ].join('\n\n')
}
