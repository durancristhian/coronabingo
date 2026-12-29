import Trans from 'next-translate/Trans'
import useTranslation from 'next-translate/useTranslation'
import React, { useState } from 'react'
import sheetsEn from '~/assets/print-kits/sheets-en.webp'
import sheetsEs from '~/assets/print-kits/sheets-es.webp'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import { buttonClassName } from '~/components/Button'
import Heading from '~/components/Heading'
import { TrayArrowDownIcon } from '~/components/icons'
import Layout from '~/components/Layout'
import { getPrintKitDownloadedEventParams } from '~/utils/analyticsEvents'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import dreamIllustrations from '~/utils/dreamIllustrations'
import { logEvent as log } from '~/utils/gtag'
import printKits from '~/utils/printKits.json'
import { donationUrl, printKitUrl, publicPath } from '~/utils/publicContent'

export default function PrintableKit() {
  const { t, lang } = useTranslation('printableKit')
  const [downloaded, setDownloaded] = useState(false)
  const en = lang === 'en'
  const steps = t<string[]>('how-to-play.steps', {}, { returnObjects: true })

  return (
    <Layout>
      <Heading>{t('title')}</Heading>
      <p className="cb-home-description">{t('intro')}</p>
      <img
        className="cb-kit-sheets"
        src={en ? sheetsEn : sheetsEs}
        alt={t('sheets-alt')}
        width={1240}
        height={561}
      />
      <Box>
        <Heading type="h2">{t('downloads.title')}</Heading>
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
      <div className="cb-home-help">
        <section className="cb-home-section">
          <Heading type="h2">{t('online.title')}</Heading>
          <p>{t('online.description')}</p>
          <p>
            <a
              className={buttonClassName('green', 'cb-kit-link')}
              href={publicPath('/', lang)}
            >
              {t('online.button')}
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
          <Heading type="h2">{t('meanings.title')}</Heading>
          <p>{t('meanings.description')}</p>
          <ul className="cb-kit-meanings">
            {TICKET_NUMBERS.map(number => (
              <li key={number}>
                <span className="cb-dream-illustration">
                  <img
                    src={dreamIllustrations[number]}
                    alt=""
                    loading="lazy"
                    width={48}
                    height={48}
                  />
                </span>
                <span>
                  <strong>{number}</strong> {t(`playerId:dreams.${number}`)}
                </span>
              </li>
            ))}
          </ul>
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
