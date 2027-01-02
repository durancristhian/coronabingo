import { ReactNode } from 'react'

interface Props {
  children: ReactNode
  href: string
  id: string
  onClick?: () => void
}

export default function Anchor({ children, href, id, onClick }: Props) {
  return (
    <a
      id={id}
      href={href}
      onClick={onClick}
      target="_blank"
      rel="noopener noreferrer"
      className="cb-text-link font-medium underline inline-block"
    >
      {children}
    </a>
  )
}
