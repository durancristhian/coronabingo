import classnames from 'classnames'
import React, { KeyboardEvent, MouseEvent, ReactNode } from 'react'

const BUTTON_COLORS = {
  green: ['bg-green-300', 'focus:bg-green-500', 'text-green-800'],
  red: ['bg-red-300', 'focus:bg-red-500', 'text-red-800'],
  yellow: ['bg-yellow-300', 'focus:bg-yellow-500', 'text-yellow-800'],
}

/** Shared with links that look like buttons. */
export const buttonClassName = (
  color: keyof typeof BUTTON_COLORS,
  className?: string,
) =>
  classnames([
    'cb-button',
    `cb-button--${color}`,
    'font-medium h-12 px-4 py-2 rounded text-center uppercase',
    'focus:outline-none focus:shadow-outline',
    'duration-150 ease-in-out transition',
    'disabled:opacity-50',
    className,
    [...BUTTON_COLORS[color]],
  ])

interface Props {
  /** Unavailable for a moment: unlike `disabled`, it keeps the focus. */
  'aria-disabled'?: boolean
  'aria-label': string
  children?: ReactNode
  className?: string
  color?: 'green' | 'red' | 'yellow'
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
      <span className="flex items-center justify-center w-full">
        {iconLeft}
        {children && (
          <span className={classnames(['min-w-0 ml-4', iconRight && 'mr-4'])}>
            {children}
          </span>
        )}
        {iconRight}
      </span>
    </button>
  )
}
