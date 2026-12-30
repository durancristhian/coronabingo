import classnames from 'classnames'
import React, { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
  /** Its title has the id `${id}-title`. */
  id: string
}

/** A section as wide as the screen, below the content of the page. */
export default function Band({ children, className, id }: Props) {
  return (
    <section aria-labelledby={`${id}-title`} className="cb-band">
      <div className={classnames('cb-band-content', className)}>{children}</div>
    </section>
  )
}
