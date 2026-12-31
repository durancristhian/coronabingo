import useTranslation from 'next-translate/useTranslation'
import Head from 'next/head'
import React from 'react'
import Box from '~/components/Box'
import { buttonClassName } from '~/components/Button'
import Heading from '~/components/Heading'
import Layout from '~/components/Layout'
import { printableKitPath } from '~/utils/localizedPaths'
import { publicPath } from '~/utils/publicContent'

export default function NotFound() {
  const { t, lang } = useTranslation()

  return (
    <Layout hasOwnTitle hideAds>
      <Head>
        <title>{`404: ${t('common:not-found.title')} | Coronabingo`}</title>
      </Head>
      <Box>
        <Heading>{t('common:not-found.title')}</Heading>
        <p className="mt-4">{t('common:not-found.description')}</p>
        <div className="flex flex-wrap gap-4 mt-8">
          <a
            className={buttonClassName('green', 'cb-kit-link')}
            href={publicPath('/', lang)}
          >
            {t('common:not-found.home')}
          </a>
          <a
            className={buttonClassName('yellow', 'cb-kit-link')}
            href={publicPath(printableKitPath, lang)}
          >
            {t('common:printable-kit')}
          </a>
        </div>
      </Box>
    </Layout>
  )
}
