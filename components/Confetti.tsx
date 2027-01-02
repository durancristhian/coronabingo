import classnames from 'classnames'
import { memo } from 'react'

// Three colors, repeated over the 20 pieces.
const classes = ['confetti-1', 'confetti-2', 'confetti-3', 'confetti-1']

export default memo(function Confetti() {
  return (
    <div>
      {[...Array(20).keys()].map(i => (
        <div
          className={classnames(['confetti-base', classes[i % 4]])}
          key={i}
        />
      ))}
    </div>
  )
})
