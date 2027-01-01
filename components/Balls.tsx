import { COLORS, colorIndex } from '~/utils/bingoCage/stage'

/** Numbers as the balls of the cage. */
export default function Balls({ numbers }: { numbers: number[] }) {
  return (
    <ul className="cb-balls">
      {numbers.map(number => (
        <li
          className="cb-small-ball"
          key={number}
          style={{ background: COLORS[colorIndex(number)] }}
        >
          <span>{number}</span>
        </li>
      ))}
    </ul>
  )
}
