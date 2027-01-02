import classnames from 'classnames'
import { ComponentType, KeyboardEvent } from 'react'

const COLORS = {
  green: 'bg-green-300',
  red: 'bg-red-300',
  yellow: 'bg-yellow-300',
}

interface Props {
  /** Unavailable for a moment: unlike `disabled`, it keeps the focus. */
  'aria-disabled'?: boolean
  'aria-haspopup'?: 'dialog'
  color: keyof typeof COLORS
  Icon: ComponentType<{ className?: string }>
  id: string
  label: string
  onClick: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void
}

/** One of the options of the game: most of them open a dialog. */
export default function OptionButton({
  color,
  Icon,
  id,
  label,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      aria-label={label}
      className={classnames([
        'cb-option-button',
        'h-12 w-12',
        'duration-150 ease-in-out transition',
        COLORS[color],
      ])}
      id={id}
      title={label}
      type="button"
    >
      <Icon className="m-auto text-2xl md:text-3xl" />
    </button>
  )
}
