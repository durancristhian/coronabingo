import classnames from 'classnames'
import React, { MouseEvent } from 'react'

/** The brands keep their own colors. */
const COLORS = {
  telegram: 'bg-telegram text-white',
  whatsapp: 'bg-whatsapp text-white',
  yellow: 'bg-yellow-300',
}

interface Props {
  color: keyof typeof COLORS
  id: string
  Icon?: React.ComponentType<{ className?: string }>
  label?: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
}

export default function RoundedButton({
  color,
  id,
  Icon,
  label,
  onClick,
}: Props) {
  return (
    <button
      className={classnames([
        'cb-rounded-action',
        'flex flex-col items-center justify-center mx-2 p-1 rounded text-center',
        'duration-150 ease-in-out transition',
      ])}
      onClick={onClick}
      id={id}
    >
      <div
        className={classnames([
          'cb-rounded-action-icon',
          'h-16 flex items-center justify-center p-2 rounded-full w-16',
          COLORS[color],
        ])}
      >
        {Icon && <Icon className="text-3xl" />}
      </div>
      {label && <p className="cb-rounded-action-label mt-2">{label}</p>}
    </button>
  )
}
