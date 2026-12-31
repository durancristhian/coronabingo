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
  information: 'bg-yellow-200 border-orange-600',
  success: 'bg-green-200 border-green-600',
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
        className={`cb-message-icon cb-message-icon--${type} mr-4`}
      >
        {ICONS[type]}
      </div>
      {children}
    </div>
  )
}
