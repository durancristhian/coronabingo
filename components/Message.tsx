import classnames from 'classnames'
import { ReactNode } from 'react'
import {
  InfoCircleIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  TrophyIcon,
  XIcon,
} from '~/components/icons'
import { MessageType } from '~/interfaces/custom/Message'

const ICONS = {
  error: <ThumbDownIcon />,
  information: <InfoCircleIcon />,
  prize: <TrophyIcon />,
  success: <ThumbUpIcon />,
}

const COLORS = {
  error: 'bg-red-200 border-red-600',
  information: 'bg-yellow-200 border-orange-600',
  prize: 'cb-message--prize',
  success: 'bg-green-200 border-green-600',
}

interface Props {
  children: ReactNode
  closeLabel?: string
  /** Instead of the one of its type. */
  icon?: ReactNode
  /** Adds a close button, which needs its label. */
  onClose?: () => void
  type: MessageType
}

export default function Message({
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
        'border-l-2 flex items-center p-4',
        COLORS[type],
      ])}
    >
      <div
        aria-hidden="true"
        className={`cb-message-icon cb-message-icon--${type} mr-4`}
      >
        {icon || ICONS[type]}
      </div>
      {children}
      {onClose && (
        <button
          aria-label={closeLabel}
          className="cb-message-close"
          onClick={onClose}
          title={closeLabel}
          type="button"
        >
          <XIcon />
        </button>
      )}
    </div>
  )
}
