import classnames from 'classnames'
import React, { ReactNode } from 'react'

const COLORS = {
  lilac: 'cb-band--lilac',
  shell: 'cb-band--shell',
}

interface Props {
  children: ReactNode
  className?: string
  color: keyof typeof COLORS
  /** Its title has the id `${id}-title`. */
  id: string
}

/** A section as wide as the screen, below the content of the page. */
export default function Band({ children, className, color, id }: Props) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={classnames('cb-band', COLORS[color])}
    >
      <div className={classnames('cb-band-content', className)}>{children}</div>
    </section>
  )
}
