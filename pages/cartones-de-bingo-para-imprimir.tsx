import Trans from 'next-translate/Trans'
import useTranslation from 'next-translate/useTranslation'
import { useState } from 'react'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import ButtonLink from '~/components/ButtonLink'
import Faq from '~/components/Faq'
import Heading from '~/components/Heading'
import { PlusIcon, TrayArrowDownIcon } from '~/components/icons'
import Layout from '~/components/Layout'
import {
  getDonationOpenedEventParams,
  getPrintKitDownloadedEventParams,
} from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { loadPageTranslations } from '~/utils/pageTranslations'
import { previewSize, printKitPreviewUrl } from '~/utils/printKitPreviews'
import printKits from '~/utils/printKits.json'
import { donationUrl, printKitUrl, publicPath } from '~/utils/publicContent'

export const getStaticProps = loadPageTranslations('printableKit')

export default function PrintableKit() {
  const { t, lang } = useTranslation('printableKit')
  const [downloaded, setDownloaded] = useState(false)
  const en = lang === 'en'
  const steps = t<string[]>('how-to-play.steps', {}, { returnObjects: true })

  return (
    <Layout
      bands={
        <Faq
          questions={['free', 'paper', 'repeated'].map(id => ({
            answer: t(`faq.${id}.answer`),
            id,
            question: t(`faq.${id}.question`),
          }))}
          title={t('faq.title')}
        />
      }
      hasOwnTitle
    >
      <Heading type="h1">{t('title')}</Heading>
      <p className="cb-home-description">{t('intro')}</p>
      <div className="my-8">
        <Box>
          <Heading type="h2">{t('downloads.title')}</Heading>
          <ul className="cb-kit-downloads mt-4">
            {printKits[en ? 'en' : 'es'].map(({ cards, file, sheets }) => (
              <li key={file}>
                <ButtonLink
                  className="w-full"
                  color="yellow"
                  href={printKitUrl(file)}
                  download={`coronabingo-${cards}.pdf`}
                  onClick={() => {
                    setDownloaded(true)
                    log(
                      'print_kit_downloaded',
                      getPrintKitDownloadedEventParams(lang, cards),
                    )
                  }}
                  iconLeft={<TrayArrowDownIcon />}
                >
                  {t('downloads.button', { cards, sheets })}
                </ButtonLink>
              </li>
            ))}
          </ul>
          <p className="cb-kit-thanks" role="status">
            {downloaded && (
              <Trans
                i18nKey="printableKit:downloads.thanks"
                components={[
                  <Anchor
                    key="donate"
                    href={donationUrl}
                    id="kit-donate"
                    onClick={() =>
                      log(
                        'donation_opened',
                        getDonationOpenedEventParams(lang, 'kit_download'),
                      )
                    }
                  >
                    {t('common:donate')}
                  </Anchor>,
                  <a
                    key="contact"
                    className="cb-text-link font-medium underline"
                    href={publicPath('/contact', lang)}
                  >
                    {t('common:feedback-form')}
                  </a>,
                ]}
              />
            )}
          </p>
        </Box>
      </div>
      <div className="cb-kit-sections">
        <section className="cb-kit-cards">
          <div className="cb-kit-section">
            <Heading type="h2">{t('cards.title')}</Heading>
            <p>{t('cards.description')}</p>
            <p>{t('cards.other-sheets')}</p>
          </div>
          <img
            alt={t('cards.image')}
            className="cb-kit-sheet"
            height={previewSize.height}
            loading="lazy"
            src={printKitPreviewUrl(lang)}
            width={previewSize.width}
          />
        </section>
        <section className="cb-kit-section">
          <Heading type="h2">{t('online.title')}</Heading>
          <p>{t('online.description')}</p>
          <p>
            <ButtonLink
              color="green"
              href={publicPath('/', lang)}
              iconLeft={<PlusIcon />}
            >
              {t('online.button')}
            </ButtonLink>
          </p>
        </section>
        <section className="cb-kit-section">
          <Heading type="h2">{t('how-to-play.title')}</Heading>
          <ol className="cb-kit-steps">
            {steps.map(step => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      </div>
    </Layout>
  )
}
