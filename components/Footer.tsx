import useTranslation from 'next-translate/useTranslation'
import { useRouter } from 'next/router'
import { ReactNode } from 'react'
import Anchor from '~/components/Anchor'
import { XIcon } from '~/components/BrandIcons'
import Heading from '~/components/Heading'
import { CupSteamIcon, SpeechBubbleIcon } from '~/components/icons'
import {
  getDonationOpenedEventParams,
  getLanguageChangedEventParams,
} from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { printableKitPath } from '~/utils/localizedPaths'
import {
  donationUrl,
  publicContact,
  publicPath,
  publicSocialUrl,
  trustContent,
  trustPaths,
} from '~/utils/publicContent'

interface GroupProps {
  children: ReactNode
  id: string
  title: string
}

function Group({ children, id, title }: GroupProps) {
  return (
    <nav aria-labelledby={id}>
      <Heading id={id} size="small" type="h2">
        {title}
      </Heading>
      <ul className="cb-footer-list mt-1">{children}</ul>
    </nav>
  )
}

const publicPages = [
  '/',
  printableKitPath,
  ...trustPaths.map(path => `/${path}`),
]

export default function Footer() {
  const { t, lang } = useTranslation()
  const router = useRouter()
  const otherLanguage = lang === 'en' ? 'es' : 'en'

  const page = (path: string, label: string) => (
    <li key={path}>
      <a className="cb-text-link" href={publicPath(path, lang)}>
        {label}
      </a>
    </li>
  )

  return (
    <footer className="cb-footer">
      <div className="cb-footer-content max-w-6xl mx-auto">
        <div className="cb-footer-about">
          <p className="cb-footer-brand">Coronabingo</p>
          <p className="mt-1">{t('common:tagline')}</p>
          <p className="cb-footer-credit">
            <span>{t('common:made-by')}</span>
            <Anchor href={publicContact.profileUrl} id="my-twitter">
              {publicContact.name}
            </Anchor>
          </p>
          {/* The menu in the header is not a link, so search engines cannot follow it. */}
          {publicPages.includes(router.pathname) && (
            <a
              className="cb-text-link underline"
              href={publicPath(router.pathname, otherLanguage)}
              hrefLang={otherLanguage}
              lang={otherLanguage}
              onClick={() =>
                log(
                  'language_changed',
                  getLanguageChangedEventParams({
                    fromLanguage: lang,
                    pathname: router.pathname,
                    toLanguage: otherLanguage,
                  }),
                )
              }
            >
              {t('common:other-language')}
            </a>
          )}
        </div>
        <Group id="footer-play" title={t('common:footer-play')}>
          {page('/', t('common:create-room'))}
          {page(printableKitPath, t('common:printable-kit'))}
        </Group>
        <Group id="footer-project" title={t('common:footer-project')}>
          {trustPaths.map(path =>
            page(`/${path}`, trustContent(lang)[path].title),
          )}
        </Group>
        <Group id="footer-participate" title={t('common:footer-participate')}>
          <li>
            <Anchor href={publicContact.feedbackUrl} id="feedback-form">
              <SpeechBubbleIcon />
              <span>{t('common:feedback-form')}</span>
            </Anchor>
          </li>
          <li>
            <Anchor href={publicSocialUrl} id="coronabingo-twitter">
              <XIcon />
              <span>{t('common:coronabingo-twitter')}</span>
            </Anchor>
          </li>
          <li>
            <Anchor
              href={donationUrl}
              id="donate"
              onClick={() =>
                log(
                  'donation_opened',
                  getDonationOpenedEventParams(lang, 'footer'),
                )
              }
            >
              <CupSteamIcon />
              <span>{t('common:donate')}</span>
            </Anchor>
          </li>
        </Group>
      </div>
    </footer>
  )
}
