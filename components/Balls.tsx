import classnames from 'classnames'
import { COLORS, colorIndex } from '~/utils/bingoCage/colors'

const sizes = {
  small: 'cb-small-ball',
  medium: 'cb-medium-ball',
  large: 'cb-large-ball',
}

interface Props {
  /** Only for balls that are not a drawn number: those go by their ten. */
  color?: string
  number: number
  size?: keyof typeof sizes
}

/** A number as a ball of the cage. */
export function Ball({
  number,
  color = COLORS[colorIndex(number)],
  size = 'small',
}: Props) {
  return (
    <span
      className={classnames('cb-ball', sizes[size])}
      style={{ background: color }}
    >
      <span>{number}</span>
    </span>
  )
}

export default function Balls({ numbers }: { numbers: number[] }) {
  return (
    <ul className="cb-balls">
      {numbers.map(number => (
        <li key={number}>
          <Ball number={number} />
        </li>
      ))}
    </ul>
  )
}
