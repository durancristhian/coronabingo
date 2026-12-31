import React, { ReactNode } from 'react'

interface Props {
  children: ReactNode
  href: string
  id: string
}

export default function Anchor({ children, href, id }: Props) {
  return (
    <a
      id={id}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="cb-text-link font-medium text-blue-800 underline inline-block"
    >
      {children}
    </a>
  )
}
