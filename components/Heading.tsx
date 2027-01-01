import classnames from 'classnames'
import { ReactNode } from 'react'

// Whole names: the published styles leave out the ones put together here.
const SIZES = {
  large: 'cb-heading--large',
  medium: 'cb-heading--medium',
  small: 'cb-heading--small',
}

const SIZE_BY_TYPE = {
  h1: 'large',
  h2: 'medium',
  h3: 'small',
  p: 'small',
} as const

interface Props {
  children: ReactNode
  id?: string
  /** Only for a title that weighs less than its level, as in the footer. */
  size?: keyof typeof SIZES
  /** `p` is for a notice, which is no section of the page. */
  type: keyof typeof SIZE_BY_TYPE
}

export default function Heading({ children, id, size, type }: Props) {
  const Type = type

  return (
    <Type
      className={classnames(['cb-heading', SIZES[size || SIZE_BY_TYPE[type]]])}
      id={id}
    >
      {children}
    </Type>
  )
}
