import React, { ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Its title has the id `${id}-title`. */
  id: string
}

/** A section as wide as the screen, below the content of the page. */
export default function Band({ children, id }: Props) {
  return (
    <section aria-labelledby={`${id}-title`} className="cb-band">
      <div className="cb-band-content max-w-6xl mx-auto">{children}</div>
    </section>
  )
}
