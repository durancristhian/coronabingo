import useTranslation from 'next-translate/useTranslation'
import { toast } from 'sonner'
import Message from '~/components/Message'
import { MessageType } from '~/interfaces/custom/Message'

type ToastId = string | number

const RESULT_VISIBLE_FOR = 10000

interface ClosableToastProps {
  onClose: () => void
  translationKey: string
}

/** Translates by itself, because the language can change while it shows. */
function ClosableToast({ onClose, translationKey }: ClosableToastProps) {
  const { t } = useTranslation()

  return (
    <Message
      closeLabel={t('common:close')}
      onClose={onClose}
      type="information"
    >
      {t(translationKey)}
    </Message>
  )
}

/** The library would stop its own timers after a touch. */
const dismissAfter = (
  toastId: ToastId,
  messageType: MessageType,
  milliseconds?: number,
) => {
  // Something still being saved: it stays until its result replaces it.
  if (messageType === 'information' && milliseconds === undefined) return
  setTimeout(() => toast.dismiss(toastId), milliseconds ?? RESULT_VISIBLE_FOR)
}

export default function useToast() {
  const { t } = useTranslation()

  const createToast = (
    translationKey: string,
    messageType: MessageType,
    dismissAfterMs?: number,
    id?: ToastId,
  ) => {
    const toastId = toast.custom(
      () => (
        // A new node for each text: React cannot update one that a browser
        // translator replaced.
        <div key={translationKey}>
          <Message type={messageType}>{t(translationKey)}</Message>
        </div>
      ),
      { id },
    )
    dismissAfter(toastId, messageType, dismissAfterMs)
    return toastId
  }

  const updateToast = (
    translationKey: string,
    messageType: MessageType,
    toastId: ToastId,
    dismissAfterMs?: number,
  ) => {
    createToast(translationKey, messageType, dismissAfterMs, toastId)
  }

  /** With content of its own, which translates itself and can close it. */
  const showToast = (
    render: (close: () => void) => JSX.Element,
    onClose?: () => void,
  ) =>
    toast.custom(id => render(() => toast.dismiss(id)), {
      onDismiss: onClose,
    })

  /** For a state that can last: it stays until it ends or someone closes it. */
  const createClosableToast = (translationKey: string) =>
    showToast(close => (
      <ClosableToast onClose={close} translationKey={translationKey} />
    ))

  return {
    createClosableToast,
    createToast,
    dismissToast: (toastId: ToastId) => {
      toast.dismiss(toastId)
    },
    showToast,
    updateToast,
  }
}
