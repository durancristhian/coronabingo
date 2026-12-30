import classnames from 'classnames'
import React from 'react'

const COLORS = {
  green: 'bg-green-300',
  red: 'bg-red-300',
  yellow: 'bg-yellow-300',
}

interface Props {
  color: keyof typeof COLORS
  Icon: React.ComponentType<{ className?: string }>
  id: string
  label: string
  onClick: () => void
}

/** Opens a dialog with one of the options of the game. */
export default function OptionButton({
  color,
  Icon,
  id,
  label,
  onClick,
}: Props) {
  return (
    <button
      aria-haspopup="dialog"
      aria-label={label}
      className={classnames([
        'cb-option-button',
        'block h-12 rounded-full w-12',
        'duration-150 ease-in-out transition',
        COLORS[color],
      ])}
      id={id}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className="m-auto text-2xl md:text-3xl" />
    </button>
  )
}
