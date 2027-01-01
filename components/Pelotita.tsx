import { useEffect, useRef } from 'react'
import { Ball } from '~/components/Balls'
import { prefersReducedMotion } from '~/utils/prefersReducedMotion'

interface Props {
  index: number
  number: number
}

/** The latest number is the big one: the earlier ones shrink. */
const getTransform = (index: number) =>
  `translateX(${index === 0 ? 0 : '10px'}) rotate(0deg) scale(${
    index === 0 ? 1 : 0.75
  })`

export default function Pelotita({ index, number }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !element.animate || prefersReducedMotion()) return

    const from = {
      opacity: index === 0 ? 0 : 1,
      transform: `translateX(-50px) rotate(${
        index === 0 ? '-360deg' : '0'
      }) scale(${index > 1 ? 0.75 : 1})`,
    }
    const to = { opacity: 1, transform: getTransform(index) }
    const animation = element.animate([from, to], {
      // renature friction: stopping time = initialVelocity / (mu * gravity).
      duration: (2 / (0.2 * 9.80665)) * 1000,
      // Constant deceleration follows 2t - t².
      easing: 'cubic-bezier(0.333333, 0.666667, 0.666667, 1)',
    })

    return () => animation.cancel()
  }, [index])

  return (
    <div
      data-testid="called-number"
      ref={ref}
      style={{ transform: getTransform(index) }}
    >
      <Ball number={number} size="large" />
    </div>
  )
}
