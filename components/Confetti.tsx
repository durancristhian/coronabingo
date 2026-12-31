import classnames from 'classnames'
import React, { memo } from 'react'
import { ConfettiType } from '~/interfaces/custom/ConfettiType'

// Four classes, repeated over the 20 pieces.
const confettiType = {
  confetti: ['confetti-1', 'confetti-2', 'confetti-3', 'confetti-1'],
  pallbearers: ['pallbearer-1', 'pallbearer-2', 'pallbearer-3', 'pallbearer-4'],
}

export const confettiTypes: Exclude<ConfettiType, ''>[] = [
  'confetti',
  'pallbearers',
  'balloons',
]

interface Props {
  type: ConfettiType
}

export default memo(function Confetti({ type }: Props) {
  if (!type) return null

  if (type !== 'balloons') {
    const classes = confettiType[type]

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
  }

  const randomInteger = (min: number, max: number) => {
    return Math.floor(Math.random() * (max - min + 1)) + min
  }

  const balloons = [...Array(25).keys()]

  return (
    <div className="balloons-container">
      {balloons.map(b => (
        <div
          key={b}
          className="balloon"
          style={
            {
              '--x': randomInteger(0, 100),
              '--h': randomInteger(0, 360),
              '--s': randomInteger(15, 50),
              '--d': randomInteger(1, 10),
              '--delay': randomInteger(0, 10),
            } as React.CSSProperties
          }
        >
          <div className="balloon__handle"></div>
        </div>
      ))}
    </div>
  )
})
