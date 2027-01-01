import classnames from 'classnames'
import { ReactNode } from 'react'

interface Props {
  active: boolean
  children: ReactNode
  /** Never stops, instead of lasting a few seconds. */
  lasting?: boolean
  /** Starts again with each new one. */
  turn?: number
}

/** A ring around the button that matters most at this moment. */
export default function Attention({ active, children, lasting, turn }: Props) {
  return (
    <div
      className={classnames(['cb-attention', active && 'cb-attention--active'])}
    >
      {children}
      {active && (
        <span
          aria-hidden="true"
          className={classnames([
            'cb-attention-ring',
            lasting && 'cb-attention-ring--lasting',
          ])}
          key={turn}
        />
      )}
    </div>
  )
}
