import classnames from 'classnames'
import { KeyboardEvent, MouseEvent, ReactNode } from 'react'

/** What each color means is in .better-web-ui.md. */
const BUTTON_COLORS = {
  green: 'cb-button--green',
  quiet: 'cb-button--quiet',
  red: 'cb-button--red',
  yellow: 'cb-button--yellow',
}

export type ButtonColor = keyof typeof BUTTON_COLORS

/** Shared with ButtonLink. */
export const buttonClassName = (color: ButtonColor, className?: string) =>
  classnames([
    'cb-button',
    'px-4 py-2 text-center',
    'duration-150 ease-in-out transition',
    BUTTON_COLORS[color],
    className,
  ])

interface BaseProps {
  /** Unavailable for a moment: unlike `disabled`, it keeps the focus. */
  'aria-disabled'?: boolean
  'aria-haspopup'?: 'dialog'
  className?: string
  color?: ButtonColor
  disabled?: boolean
  iconLeft: ReactNode
  iconRight?: ReactNode
  id: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  onFocus?: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void
  type?: 'submit' | 'button'
}

/** A button with only an icon needs a name for screen readers. */
type Props = BaseProps &
  ({ 'aria-label': string; children?: ReactNode } | { children: ReactNode })

export default function Button({
  children,
  className,
  color = 'yellow',
  iconLeft,
  iconRight = null,
  type = 'button',
  ...rest
}: Props) {
  return (
    <button {...rest} type={type} className={buttonClassName(color, className)}>
      <span className="cb-button-content">
        {iconLeft}
        {children && <span className="min-w-0">{children}</span>}
        {iconRight}
      </span>
    </button>
  )
}
