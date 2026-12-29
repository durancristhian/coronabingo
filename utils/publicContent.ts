import esCommon from '~/locales/es/common.json'
import enCommon from '~/locales/en/common.json'
import esTrust from '~/locales/es/trust.json'
import enTrust from '~/locales/en/trust.json'
import { localizedPath } from '~/utils/localizedPaths'

export const siteOrigin = 'https://coronabingo.com.ar'
export const publicContact = {
  name: 'Cristhian Duran',
  email: 'durancristhiandev@gmail.com',
  profileUrl: 'https://twitter.com/DuranCristhian',
  feedbackUrl: 'https://forms.gle/egSBrsKSFnEgabff7',
  feedbackSubmitUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSfgkxudoGsDI-TDbKEvAqz19JHe09aIiZqZPKAf3sNmKqplfQ/formResponse',
}
export const publicSocialUrl = 'https://twitter.com/corona_bingo'
export const donationUrl = 'https://cafecito.app/durancristhian'
export const trustPaths = ['about', 'contact', 'privacy'] as const
export type TrustPage = typeof trustPaths[number]
export const trustContent = (lang: string) =>
  lang === 'en' ? enTrust : esTrust
export const publicPath = (path: string, lang: string) =>
  `${lang === 'en' ? '/en' : ''}${
    path === '/' ? (lang === 'en' ? '' : '/') : localizedPath(path, lang)
  }`
export const publicUrl = (path: string, lang: string) =>
  `${siteOrigin}${publicPath(path, lang)}`

export function publicLinks(lang: string) {
  const content = trustContent(lang)
  return [
    { label: lang === 'en' ? 'Home' : 'Inicio', url: publicPath('/', lang) },
    ...trustPaths.map(path => ({
      label: content[path].title,
      url: publicPath(`/${path}`, lang),
    })),
    { label: 'Twitter', url: publicSocialUrl },
    { label: publicContact.name, url: publicContact.profileUrl },
    {
      label: `${lang === 'en' ? 'Email' : 'Correo'}: ${publicContact.email}`,
      url: `mailto:${publicContact.email}`,
    },
    {
      label: lang === 'en' ? 'Send feedback' : 'Enviar comentarios',
      url: publicContact.feedbackUrl,
    },
  ]
}

export const printKitUrl = (file: string) => `/print-kits/${file}`

export function applicationSchema(lang: string) {
  const common = lang === 'en' ? enCommon : esCommon
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${siteOrigin}/#application`,
    name: 'Coronabingo',
    description: common['seo-home-description'],
    url: publicUrl('/', lang),
    applicationCategory: 'GameApplication',
    operatingSystem: 'Web browser',
    inLanguage: ['es', 'en'],
    keywords:
      lang === 'en'
        ? 'online bingo, bingo with friends'
        : 'bingo online, bingo con amigos',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
    creator: {
      '@type': 'Person',
      name: publicContact.name,
      url: publicContact.profileUrl,
      email: publicContact.email,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'support',
        email: publicContact.email,
        availableLanguage: ['es', 'en'],
        url: publicUrl('/contact', lang),
      },
    },
    sameAs: [publicSocialUrl],
  }
}
