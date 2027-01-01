import { ReactNode } from 'react'

interface Props {
  children: ReactNode
}

/** A short tag next to a name or a text. */
export default function Badge({ children }: Props) {
  return (
    <span className="cb-badge border-2 font-medium px-2 py-1 text-sm">
      {children}
    </span>
  )
}
