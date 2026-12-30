import classnames from 'classnames'
import React, { KeyboardEvent, MouseEvent, ReactNode } from 'react'

/** What each color means is in .better-web-ui.md. */
const BUTTON_COLORS = {
  green: 'cb-button--green',
  quiet: 'cb-button--quiet',
  red: 'cb-button--red',
  yellow: 'cb-button--yellow',
}

/** Shared with links that look like buttons. */
export const buttonClassName = (
  color: keyof typeof BUTTON_COLORS,
  className?: string,
) =>
  classnames([
    'cb-button',
    'h-12 px-4 py-2 text-center',
    'duration-150 ease-in-out transition',
    BUTTON_COLORS[color],
    className,
  ])

interface Props {
  /** Unavailable for a moment: unlike `disabled`, it keeps the focus. */
  'aria-disabled'?: boolean
  'aria-label': string
  children?: ReactNode
  className?: string
  color?: keyof typeof BUTTON_COLORS
  disabled?: boolean
  iconLeft: ReactNode
  iconRight?: ReactNode
  id: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void
  type?: 'submit' | 'button'
}

export default function Button({
  'aria-label': ariaLabel,
  children,
  className,
  color = 'yellow',
  disabled,
  iconLeft,
  iconRight = null,
  id,
  onClick,
  type = 'button',
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      aria-label={ariaLabel}
      id={id}
      type={type}
      className={buttonClassName(color, className)}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="cb-button-content">
        {iconLeft}
        {children && <span className="min-w-0">{children}</span>}
        {iconRight}
      </span>
    </button>
  )
}
