import classnames from 'classnames'
import { useRouter } from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import { MouseEvent, ReactNode, useEffect, useState } from 'react'
import Banner from '~/components/Banner'
import Feedback, { isWritingFeedback } from '~/components/Feedback'
import Footer from '~/components/Footer'
import Header from '~/components/Header'
import Message from '~/components/Message'
import useRoom from '~/hooks/useRoom'
import pkg from '~/package.json'
import { getNoLocalStorageEventParams } from '~/utils/analyticsEvents'
import { isRoomOld } from '~/utils/isRoomOld'
import { isThereLocalStorageSupport } from '~/utils/isThereLocalStorageSupport'
import Ads from './Ads'
import Container from './Container'
import { logEvent as log } from '~/utils/gtag'

const version = pkg.version
const CONTENT_ID = 'content'

// Without changing the address, which analytics and the language menu read.
const skipToContent = (event: MouseEvent) => {
  event.preventDefault()
  document.getElementById(CONTENT_ID)?.focus()
}

interface Props {
  /** Full-width sections below the content. */
  bands?: ReactNode
  children: ReactNode
  /** The page has its own main heading, so the brand is not one. */
  hasOwnTitle?: boolean
  /** Without our manual ad, for screens with no content of their own. */
  hideAds?: boolean
  hideFeedback?: boolean
  /** Less space above, so that the cage and the cards fit on one screen. */
  isGame?: boolean
  loading?: boolean
  type?: 'medium' | 'large'
}

export default function Layout({
  bands,
  children,
  hasOwnTitle = false,
  hideAds = false,
  hideFeedback = false,
  isGame = false,
  loading = false,
  type = 'medium',
}: Props) {
  const [localStorageSupport, setLocalStorageSupport] = useState(true)
  const { lang, t } = useTranslation()
  const { room } = useRoom()
  const router = useRouter()
  const showFeedback =
    !hideFeedback &&
    // The room context keeps the last room after leaving it.
    router.pathname.startsWith('/room/') &&
    localStorageSupport &&
    room &&
    !room.locked &&
    !isRoomOld(room) &&
    // The content pushes the field down when it arrives, but whoever is writing
    // keeps it.
    (!loading || isWritingFeedback())
  const isStaging = process.env.URL?.toString()
    .split('.')
    .includes('cduran')

  useEffect(() => {
    if (!isThereLocalStorageSupport()) {
      setLocalStorageSupport(false)
      log('no_local_storage_support', getNoLocalStorageEventParams(lang))
    }
  }, [])

  const renderContent = () => {
    if (localStorageSupport) {
      return children
    }

    return (
      <Message type="error">{t('common:no-local-storage-support')}</Message>
    )
  }

  return (
    <div className="cb-layout flex flex-col min-h-screen">
      <a
        className="cb-skip-link"
        href={`#${CONTENT_ID}`}
        onClick={skipToContent}
      >
        {t('common:skip-to-content')}
      </a>
      {isStaging && <Banner>{t('common:staging', { version })}</Banner>}
      <Header isHeading={!hasOwnTitle} />
      {!hideAds && <Ads />}
      <main
        className="cb-layout-main flex-auto min-h-650px"
        id={CONTENT_ID}
        tabIndex={-1}
      >
        <div
          className={classnames([
            'cb-page-content',
            isGame && 'cb-page-content--game',
          ])}
        >
          <Container size={type}>{renderContent()}</Container>
        </div>
        {bands}
        {showFeedback && <Feedback />}
      </main>
      <Footer />
    </div>
  )
}
