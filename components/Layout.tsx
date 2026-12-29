import { useRouter } from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { ReactNode, useEffect, useState } from 'react'
import Banner from '~/components/Banner'
import Feedback, { isWritingFeedback } from '~/components/Feedback'
import Footer from '~/components/Footer'
import Header from '~/components/Header'
import useRoom from '~/hooks/useRoom'
import pkg from '~/package.json'
import { getNoLocalStorageEventParams } from '~/utils/analyticsEvents'
import { isRoomOld } from '~/utils/isRoomOld'
import { isThereLocalStorageSupport } from '~/utils/isThereLocalStorageSupport'
import Ads from './Ads'
import Box from './Box'
import Container from './Container'
import { logEvent as log } from '~/utils/gtag'

const version = pkg.version

interface Props {
  children: ReactNode
  hideFeedback?: boolean
  loading?: boolean
  type?: 'medium' | 'large'
}

export default function Layout({
  children,
  hideFeedback = false,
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
    router?.pathname.startsWith('/room/') &&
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
    }
  }, [])

  const renderContent = () => {
    if (localStorageSupport) {
      return children
    }

    log('no_local_storage_support', getNoLocalStorageEventParams(lang))

    return (
      <Box>
        <p className="text-center">{t('common:no-local-storage-support')}</p>
      </Box>
    )
  }

  return (
    <main className="cb-layout bg-gray-200 flex flex-col min-h-screen">
      {isStaging && (
        <Banner type="emphasis">{t('common:staging', { version })}</Banner>
      )}
      <Header />
      <Ads />
      <div className="cb-layout-main flex-auto min-h-650px">
        <div className="cb-page-content px-4 py-8">
          <Container size={type}>{renderContent()}</Container>
          {showFeedback && <Feedback />}
        </div>
      </div>
      <Footer />
    </main>
  )
}
