import classnames from 'classnames'
import React, { ReactNode } from 'react'
import { InfoCircleIcon, ThumbDownIcon, ThumbUpIcon } from '~/components/icons'
import { MessageType } from '~/interfaces/custom/Message'

const ICONS = {
  error: <ThumbDownIcon />,
  information: <InfoCircleIcon />,
  success: <ThumbUpIcon />,
}

const COLORS = {
  error: 'bg-red-200 border-red-600',
  information: 'bg-orange-200 border-orange-600',
  success: 'bg-green-200 border-green-600',
}

const ICON_COLORS = {
  error: 'cb-message-icon--error',
  information: 'cb-message-icon--information',
  success: 'cb-message-icon--success',
}

interface Props {
  children: ReactNode
  type: MessageType
}

export default function Message({ children, type }: Props) {
  return (
    <div
      className={classnames([
        'cb-message',
        `cb-message--${type}`,
        'border-l-2 flex items-center p-4',
        COLORS[type],
      ])}
    >
      <div
        aria-hidden="true"
        className={classnames(['cb-message-icon', ICON_COLORS[type], 'mr-4'])}
      >
        {ICONS[type]}
      </div>
      {children}
    </div>
  )
}
