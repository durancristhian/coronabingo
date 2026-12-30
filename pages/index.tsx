import classnames from 'classnames'
import Trans from 'next-translate/Trans'
import useTranslation from 'next-translate/useTranslation'
import dynamic from 'next/dynamic'
import React, { Fragment, ReactElement, useState } from 'react'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import Button from '~/components/Button'
import CreateRoom from '~/components/CreateRoom'
import Faq from '~/components/Faq'
import Heading from '~/components/Heading'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Modal from '~/components/Modal'
import News from '~/components/News'
import { PlayCircleIcon } from '~/components/icons'
import { getTutorialEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { printableKitPath } from '~/utils/localizedPaths'
import { publicPath } from '~/utils/publicContent'
import { isReleaseReplaced } from '~/utils/staleRelease'

interface TutorialLoadingProps {
  error?: Error | null
  retry?: () => void
}

function TutorialLoading({ error, retry }: TutorialLoadingProps) {
  const { t } = useTranslation()

  const onRetry = async () => {
    if (await isReleaseReplaced()) window.location.reload()
    else retry?.()
  }

  if (error) {
    return (
      <div className="text-center" role="alert">
        <p>{t('index:tutorial-load-error')}</p>
        <button
          type="button"
          className="mt-4 font-medium text-blue-800 underline"
          onClick={onRetry}
        >
          {t('index:tutorial-retry')}
        </button>
      </div>
    )
  }

  return (
    <div role="status">
      <Loading message={t('index:tutorial-loading')} />
    </div>
  )
}

const TutorialVideo = dynamic(() => import('~/components/TutorialVideo'), {
  loading: TutorialLoading,
})

const steps = [
  { color: 'bg-yellow-300', id: 'prepare' },
  { color: 'bg-green-300', id: 'share' },
  { color: 'bg-red-300', id: 'play' },
]

export default function Index() {
  const { t, lang } = useTranslation()
  const [showModal, setShowModal] = useState(false)
  const openTutorial = () => {
    log('tutorial_opened', getTutorialEventParams(lang))
    setShowModal(true)
  }

  const faqLinks: Record<string, ReactElement> = {
    printable: (
      <a
        key="printable"
        className="cb-text-link font-medium underline"
        href={publicPath(printableKitPath, lang)}
      >
        {t('common:printable-kit')}
      </a>
    ),
    remote: (
      <Anchor key="meet" href="https://meet.google.com/" id="google-hangouts">
        Google Meet
      </Anchor>
    ),
  }

  return (
    <Layout
      bands={
        <Fragment>
          <Faq
            questions={['free', 'join', 'draw', 'remote', 'printable'].map(
              id => ({
                answer: faqLinks[id] ? (
                  <Trans
                    i18nKey={`index:faq.${id}.answer`}
                    components={[faqLinks[id]]}
                  />
                ) : (
                  t(`index:faq.${id}.answer`)
                ),
                id,
                question: t(`index:faq.${id}.question`),
              }),
            )}
            title={t('index:faq.title')}
          />
          <News />
        </Fragment>
      }
      hasOwnTitle
      type="large"
    >
      <div className="cb-home-hero">
        <div>
          <h1 className="cb-home-intro">{t('index:intro')}</h1>
          <p className="cb-home-description">{t('index:description')}</p>
        </div>
        <Box>
          <CreateRoom />
        </Box>
      </div>
      <section aria-labelledby="how-to-play-title" className="cb-how-to-play">
        <h2 className="cb-band-title" id="how-to-play-title">
          {t('index:how-to-play.title')}
        </h2>
        <ol className="cb-steps">
          {steps.map(({ color, id }, index) => (
            <li className="cb-step" key={id}>
              <span
                aria-hidden="true"
                className={classnames('cb-step-ball', color)}
              >
                <span>{index + 1}</span>
              </span>
              <div>
                <Heading type="h3">
                  {t(`index:how-to-play.${id}.title`)}
                </Heading>
                <p className="mt-1">
                  {t(`index:how-to-play.${id}.description`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <Button
          aria-label={t('index:how-to-play-button')}
          id="watch-tutorial"
          onClick={openTutorial}
          iconLeft={<PlayCircleIcon />}
        >
          {t('index:how-to-play-button')}
        </Button>
      </section>
      <Modal
        id="modal-how-to-play"
        isOpen={showModal}
        onRequestClose={() => {
          setShowModal(false)
        }}
        className="modal wide"
        overlayClassName="overlay"
        title={t('index:how-to-play-modal-title')}
        contentLabel={t('index:how-to-play-modal-title')}
      >
        {showModal && <TutorialVideo key={lang} />}
      </Modal>
    </Layout>
  )
}
