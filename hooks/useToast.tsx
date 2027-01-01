import useTranslation from 'next-translate/useTranslation'
import { toast, ToastId } from 'react-toastify'
import Message from '~/components/Message'
import { MessageType } from '~/interfaces/custom/Message'

const RESULT_VISIBLE_FOR = 10000

const toastConfig = {
  // The library closes with a CSS animation this app does not ship, and which
  // reduced motion would end at once. The timer below closes them instead.
  autoClose: false as const,
  closeButton: false,
  hideProgressBar: true,
  position: toast.POSITION.BOTTOM_LEFT,
}

interface ClosableToastProps {
  onClose: () => void
  translationKey: string
}

/** Translates by itself, because the language can change while it shows. */
function ClosableToast({ onClose, translationKey }: ClosableToastProps) {
  const { t } = useTranslation()

  return (
    <div className="w-full">
      <Message
        closeLabel={t('common:close')}
        onClose={onClose}
        type="information"
      >
        {t(translationKey)}
      </Message>
    </div>
  )
}

export default function useToast() {
  const { t } = useTranslation()

  const renderToast = (translationKey: string, messageType: MessageType) => (
    <div className="w-full">
      <Message type={messageType}>{t(translationKey)}</Message>
    </div>
  )

  const dismissAfter = (
    toastId: ToastId,
    messageType: MessageType,
    milliseconds?: number,
  ) => {
    // Something still being saved: it stays until its result replaces it.
    if (messageType === 'information' && milliseconds === undefined) return
    setTimeout(() => toast.dismiss(toastId), milliseconds ?? RESULT_VISIBLE_FOR)
  }

  const createToast = (
    translationKey: string,
    messageType: MessageType,
    dismissAfterMs?: number,
  ) => {
    const toastId = toast(renderToast(translationKey, messageType), toastConfig)
    dismissAfter(toastId, messageType, dismissAfterMs)
    return toastId
  }

  const updateToast = (
    translationKey: string,
    messageType: MessageType,
    toastId: ToastId,
    dismissAfterMs?: number,
  ) => {
    toast.update(toastId, {
      render: renderToast(translationKey, messageType),
    })
    dismissAfter(toastId, messageType, dismissAfterMs)
  }

  /** For a state that can last: it stays until it ends or someone closes it. */
  const createClosableToast = (translationKey: string) => {
    const toastId = toast(
      <ClosableToast
        onClose={() => toast.dismiss(toastId)}
        translationKey={translationKey}
      />,
      toastConfig,
    )
    return toastId
  }

  return {
    createClosableToast,
    createToast,
    dismissToast: toast.dismiss,
    updateToast,
  }
}
