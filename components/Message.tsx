import classnames from 'classnames'
import { ReactNode } from 'react'
import CloseButton from '~/components/CloseButton'
import {
  CircleCheckIcon,
  InfoCircleIcon,
  TriangleAlertIcon,
  TrophyIcon,
} from '~/components/icons'
import { MessageType } from '~/interfaces/custom/Message'

const ICONS = {
  error: <TriangleAlertIcon />,
  information: <InfoCircleIcon />,
  prize: <TrophyIcon />,
  success: <CircleCheckIcon />,
}

const COLORS = {
  error: 'bg-red-200 border-red-600',
  information: 'bg-yellow-200 border-orange-600',
  prize: 'cb-message--prize',
  success: 'bg-green-200 border-green-600',
}

interface Props {
  /** What can be done about it: buttons, or links that look like them. */
  actions?: ReactNode
  children: ReactNode
  closeLabel?: string
  /** Instead of the one of its type. */
  icon?: ReactNode
  /** Adds a close button, which needs its label. */
  onClose?: () => void
  type: MessageType
}

export default function Message({
  actions,
  children,
  closeLabel,
  icon,
  onClose,
  type,
}: Props) {
  return (
    <div
      className={classnames([
        'cb-message',
        'border-l-2 flex p-4',
        COLORS[type],
      ])}
    >
      <div
        aria-hidden="true"
        className={`cb-message-icon cb-message-icon--${type} mr-4`}
      >
        {icon || ICONS[type]}
      </div>
      {actions ? (
        <div className="min-w-0">
          <div>{children}</div>
          <div className="flex flex-wrap gap-3 mt-4">{actions}</div>
        </div>
      ) : (
        children
      )}
      {onClose && (
        <CloseButton
          className="cb-message-close"
          label={closeLabel}
          onClick={onClose}
        />
      )}
    </div>
  )
}
