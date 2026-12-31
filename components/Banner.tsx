import classnames from 'classnames'
import React, { ReactNode } from 'react'
import Container from '~/components/Container'

interface Props {
  children: ReactNode
  type?: 'information' | 'emphasis' | 'error'
}

export default function Banner({ children, type = 'information' }: Props) {
  return (
    <div
      className={classnames([
        'cb-banner',
        `cb-banner--${type}`,
        'px-4 py-2',
        type === 'information' && 'bg-yellow-200',
        type === 'emphasis' && 'bg-purple-200',
        type === 'error' && 'bg-red-200',
      ])}
    >
      <Container size="large">
        <div className="flex items-center justify-center">{children}</div>
      </Container>
    </div>
  )
}
