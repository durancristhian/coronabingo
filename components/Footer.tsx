import useTranslation from 'next-translate/useTranslation'
import React, { ReactNode } from 'react'
import Anchor from '~/components/Anchor'
import { XIcon } from '~/components/BrandIcons'
import { CupSteamIcon, SpeechBubbleIcon } from '~/components/icons'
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
      <h2 className="cb-footer-title" id={id}>
        {title}
      </h2>
      <ul className="cb-footer-list">{children}</ul>
    </nav>
  )
}

export default function Footer() {
  const { t, lang } = useTranslation()

  const page = (path: string, label: string) => (
    <li key={path}>
      <a className="cb-text-link" href={publicPath(path, lang)}>
        {label}
      </a>
    </li>
  )

  return (
    <footer className="cb-footer">
      <div className="cb-footer-content">
        <div className="cb-footer-about">
          <p className="cb-footer-brand">Coronabingo</p>
          <p className="mt-1">{t('common:tagline')}</p>
          <p className="cb-footer-credit">
            <span>{t('common:made-by')}</span>
            <Anchor href={publicContact.profileUrl} id="my-twitter">
              {publicContact.name}
            </Anchor>
          </p>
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
            <Anchor href={donationUrl} id="donate">
              <CupSteamIcon />
              <span>{t('common:donate')}</span>
            </Anchor>
          </li>
        </Group>
      </div>
    </footer>
  )
}
