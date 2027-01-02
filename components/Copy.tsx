import useTranslation from 'next-translate/useTranslation'
import { useRouter } from 'next/router'
import { Fragment, useState } from 'react'
import CopyToClipboard from 'react-copy-to-clipboard'
import { TelegramIcon, WhatsAppIcon } from '~/components/BrandIcons'
import Button from '~/components/Button'
import Modal from '~/components/Modal'
import RoundedButton from '~/components/RoundedButton'
import { NodesIcon, SquaresStackedIcon } from '~/components/icons'
import useToast from '~/hooks/useToast'
import { AnalyticsShareMethod } from '~/interfaces/analytics/Events'
import { getRoomSharedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'

interface Props {
  content: string
}

export default function Share({ content }: Props) {
  const [showModal, setShowModal] = useState(false)
  const { createToast } = useToast()
  const { t, lang } = useTranslation()
  const { pathname } = useRouter()

  const finish = (method: AnalyticsShareMethod) => {
    setShowModal(false)
    log('room_shared', getRoomSharedEventParams(lang, pathname, method))
  }

  const shareOnWhatsApp = () => {
    finish('whatsapp')

    window.open(`https://api.whatsapp.com/send?text=${content}`)
  }

  const shareOnTelegram = () => {
    finish('telegram')

    window.open(`https://t.me/share/url?url=${content}`)
  }

  const showToast = () => {
    finish('copy')

    createToast('common:copied', 'information', 2000)
  }

  return (
    <Fragment>
      <Button
        id="open-share-modal"
        onClick={() => setShowModal(true)}
        iconLeft={<NodesIcon />}
      >
        {t('common:share-link')}
      </Button>
      <Modal
        contentLabel={t('common:share-link')}
        isOpen={showModal}
        onRequestClose={() => setShowModal(false)}
        title={t('common:share-link')}
      >
        <div className="flex flex-wrap items-center justify-center">
          <CopyToClipboard text={content}>
            <RoundedButton
              id="copy-to-clipboard"
              Icon={SquaresStackedIcon}
              color="yellow"
              label={t('common:copy')}
              onClick={showToast}
            />
          </CopyToClipboard>
          <RoundedButton
            id="share-whatsapp"
            Icon={WhatsAppIcon}
            color="whatsapp"
            label={t('common:whatsapp-share')}
            onClick={shareOnWhatsApp}
          />
          <RoundedButton
            id="share-telegram"
            Icon={TelegramIcon}
            color="telegram"
            label={t('common:telegram-share')}
            onClick={shareOnTelegram}
          />
        </div>
      </Modal>
    </Fragment>
  )
}
