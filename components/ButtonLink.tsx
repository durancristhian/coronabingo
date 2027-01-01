import classnames from 'classnames'
import Link from 'next/link'
import { ComponentPropsWithoutRef, ReactNode } from 'react'
import { buttonClassName, ButtonColor } from '~/components/Button'

interface Props extends ComponentPropsWithoutRef<'a'> {
  /** Next's Link, to move inside the app without loading it again. */
  as?: 'a' | typeof Link
  children: ReactNode
  color: ButtonColor
  href: string
  iconLeft?: ReactNode
}

/** A link that looks like a Button. */
export default function ButtonLink({
  as: Element = 'a',
  children,
  className,
  color,
  iconLeft,
  ...rest
}: Props) {
  return (
    <Element
      {...rest}
      className={buttonClassName(
        color,
        classnames(['cb-button-link', className]),
      )}
    >
      <span className="cb-button-content">
        {iconLeft}
        <span className="min-w-0">{children}</span>
      </span>
    </Element>
  )
}
