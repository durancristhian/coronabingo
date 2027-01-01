import useTranslation from 'next-translate/useTranslation'
import Head from 'next/head'
import Box from '~/components/Box'
import ButtonLink from '~/components/ButtonLink'
import Heading from '~/components/Heading'
import HomeLink from '~/components/HomeLink'
import { TrayArrowDownIcon } from '~/components/icons'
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
        <Heading type="h1">{t('common:not-found.title')}</Heading>
        <p className="mt-4">{t('common:not-found.description')}</p>
        <div className="flex flex-wrap gap-4 mt-8">
          <HomeLink />
          <ButtonLink
            color="yellow"
            href={publicPath(printableKitPath, lang)}
            iconLeft={<TrayArrowDownIcon />}
          >
            {t('common:printable-kit')}
          </ButtonLink>
        </div>
      </Box>
    </Layout>
  )
}
