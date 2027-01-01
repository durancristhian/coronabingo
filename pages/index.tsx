import Trans from 'next-translate/Trans'
import useTranslation from 'next-translate/useTranslation'
import dynamic from 'next/dynamic'
import { ReactElement, useState } from 'react'
import Anchor from '~/components/Anchor'
import { Ball } from '~/components/Balls'
import Box from '~/components/Box'
import Button from '~/components/Button'
import CreateRoom from '~/components/CreateRoom'
import Faq from '~/components/Faq'
import Heading from '~/components/Heading'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import Modal from '~/components/Modal'
import { ArrowsCycleIcon, PlayCircleIcon } from '~/components/icons'
import { getTutorialEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { homeFaqQuestions, homeFaqValues } from '~/utils/homeFaq'
import { printableKitPath } from '~/utils/localizedPaths'
import { loadPageTranslations } from '~/utils/pageTranslations'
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
      <div role="alert">
        <Message
          actions={
            <Button
              iconLeft={<ArrowsCycleIcon />}
              id="tutorial-retry"
              onClick={onRetry}
            >
              {t('index:tutorial-retry')}
            </Button>
          }
          type="error"
        >
          {t('index:tutorial-load-error')}
        </Message>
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
  { color: 'var(--cb-yellow)', id: 'prepare' },
  { color: 'var(--cb-green)', id: 'share' },
  { color: 'var(--cb-red)', id: 'play' },
]

export const getStaticProps = loadPageTranslations('index')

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
        className="cb-text-link font-medium underline"
        href={publicPath(printableKitPath, lang)}
      >
        {t('common:printable-kit')}
      </a>
    ),
    remote: (
      <Anchor href="https://meet.google.com/" id="google-hangouts">
        Google Meet
      </Anchor>
    ),
  }

  return (
    <Layout
      bands={
        <Faq
          questions={homeFaqQuestions.map(id => ({
            answer: faqLinks[id] ? (
              <Trans
                i18nKey={`index:faq.${id}.answer`}
                components={[faqLinks[id]]}
              />
            ) : (
              t(`index:faq.${id}.answer`, homeFaqValues)
            ),
            id,
            question: t(`index:faq.${id}.question`),
          }))}
          title={t('index:faq.title')}
        />
      }
      hasOwnTitle
      type="large"
    >
      <div className="cb-home-hero">
        <div>
          <Heading type="h1">{t('index:intro')}</Heading>
          <p className="cb-home-description">{t('index:description')}</p>
        </div>
        <Box>
          <CreateRoom />
        </Box>
      </div>
      <section aria-labelledby="how-to-play-title" className="cb-how-to-play">
        <Heading id="how-to-play-title" type="h2">
          {t('index:how-to-play.title')}
        </Heading>
        <ol className="cb-steps">
          {steps.map(({ color, id }, index) => (
            <li className="cb-step" key={id}>
              <span aria-hidden="true">
                <Ball color={color} number={index + 1} size="medium" />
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
          id="watch-tutorial"
          onClick={openTutorial}
          iconLeft={<PlayCircleIcon />}
        >
          {t('index:how-to-play-button')}
        </Button>
      </section>
      <Modal
        isOpen={showModal}
        onRequestClose={() => {
          setShowModal(false)
        }}
        className="modal wide"
        title={t('index:how-to-play.title')}
        contentLabel={t('index:how-to-play.title')}
      >
        {showModal && <TutorialVideo key={lang} />}
      </Modal>
    </Layout>
  )
}
