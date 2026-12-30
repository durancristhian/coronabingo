import Trans from 'next-translate/Trans'
import useTranslation from 'next-translate/useTranslation'
import React, { useState } from 'react'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import { buttonClassName } from '~/components/Button'
import Heading from '~/components/Heading'
import { PlusIcon, TrayArrowDownIcon } from '~/components/icons'
import Layout from '~/components/Layout'
import { getPrintKitDownloadedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import printKits from '~/utils/printKits.json'
import { donationUrl, printKitUrl, publicPath } from '~/utils/publicContent'

export default function PrintableKit() {
  const { t, lang } = useTranslation('printableKit')
  const [downloaded, setDownloaded] = useState(false)
  const en = lang === 'en'
  const steps = t<string[]>('how-to-play.steps', {}, { returnObjects: true })

  return (
    <Layout hasOwnTitle>
      <h1 className="cb-home-intro">{t('title')}</h1>
      <p className="cb-home-description">{t('intro')}</p>
      <div className="my-8">
        <Box>
          <Heading textAlign="center" type="h2">
            {t('downloads.title')}
          </Heading>
          <ul className="cb-kit-downloads mt-4">
            {printKits[en ? 'en' : 'es'].map(({ cards, file, sheets }) => (
              <li key={file}>
                <a
                  className={buttonClassName('yellow', 'cb-kit-link w-full')}
                  href={printKitUrl(file)}
                  download={`coronabingo-${cards}.pdf`}
                  onClick={() => {
                    setDownloaded(true)
                    log(
                      'print_kit_downloaded',
                      getPrintKitDownloadedEventParams(lang, cards),
                    )
                  }}
                >
                  <TrayArrowDownIcon />
                  <span>{t('downloads.button', { cards, sheets })}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="cb-kit-thanks" role="status">
            {downloaded && (
              <Trans
                i18nKey="printableKit:downloads.thanks"
                components={[
                  <Anchor key="donate" href={donationUrl} id="kit-donate">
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
      <div className="cb-home-help">
        <section className="cb-home-section">
          <Heading type="h2">{t('online.title')}</Heading>
          <p>{t('online.description')}</p>
          <p>
            <a
              className={buttonClassName('green', 'cb-kit-link')}
              href={publicPath('/', lang)}
            >
              <PlusIcon />
              <span>{t('online.button')}</span>
            </a>
          </p>
        </section>
        <section className="cb-home-section">
          <Heading type="h2">{t('how-to-play.title')}</Heading>
          <ol className="cb-home-steps">
            {steps.map(step => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section className="cb-home-section">
          <Heading type="h2">{t('faq.title')}</Heading>
          <dl className="cb-home-faq">
            {['free', 'paper', 'repeated'].map(question => (
              <div key={question}>
                <dt>{t(`faq.${question}.question`)}</dt>
                <dd>{t(`faq.${question}.answer`)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </Layout>
  )
}
