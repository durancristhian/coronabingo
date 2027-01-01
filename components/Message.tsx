import classnames from 'classnames'
import { ReactNode } from 'react'
import {
  InfoCircleIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  XIcon,
} from '~/components/icons'
import { MessageType } from '~/interfaces/custom/Message'

const ICONS = {
  error: <ThumbDownIcon />,
  information: <InfoCircleIcon />,
  success: <ThumbUpIcon />,
}

const COLORS = {
  error: 'bg-red-200 border-red-600',
  information: 'bg-yellow-200 border-orange-600',
  success: 'bg-green-200 border-green-600',
}

interface Props {
  children: ReactNode
  /** Adds a close button, for a toast: a click anywhere on one closes it. */
  closeLabel?: string
  type: MessageType
}

export default function Message({ children, closeLabel, type }: Props) {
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
        {ICONS[type]}
      </div>
      {children}
      {closeLabel && (
        <button
          aria-label={closeLabel}
          className="cb-message-close"
          title={closeLabel}
          type="button"
        >
          <XIcon />
        </button>
      )}
    </div>
  )
}
