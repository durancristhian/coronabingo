import { COLORS, colorIndex } from '~/utils/bingoCage/stage'

/** A number as a ball of the cage. */
export function Ball({ number }: { number: number }) {
  return (
    <span
      className="cb-small-ball"
      style={{ background: COLORS[colorIndex(number)] }}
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
