import { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
}

export default function Box({ children, className = '' }: Props) {
  return <div className={`cb-box ${className}`}>{children}</div>
}
