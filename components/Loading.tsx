import useTranslation from 'next-translate/useTranslation'
import { COLORS, INK } from '~/utils/bingoCage/colors'

interface Props {
  detail?: string
  message?: string
}

const BALLS = [
  [31, 60],
  [65, 60],
  [48, 67],
  [40, 50],
  [56, 50],
]

/** The balls have no number, so that none looks like a called one. */
function TurningCage() {
  return (
    <svg
      aria-hidden="true"
      className="cb-loading-cage"
      fill="none"
      height={96}
      stroke={INK}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={3}
      viewBox="0 0 96 96"
      width={96}
    >
      <path d="M10 46v38M86 46v38" strokeWidth={7} />
      <path d="M10 46v38M86 46v38" stroke={COLORS[1]} strokeWidth={2.5} />
      <path d="M4 88h88" />
      <circle className="cb-loading-cage-back" cx={48} cy={46} r={32} />
      {BALLS.map(([x, y], index) => (
        <circle
          className="cb-loading-ball"
          cx={x}
          cy={y}
          fill={COLORS[index]}
          key={index}
          r={7.5}
          // Spread over the 1.8 seconds of a jump and its fall.
          style={{ animationDelay: `${index * -0.37}s` }}
        />
      ))}
      <g strokeWidth={2}>
        <circle className="cb-loading-wire" cx={48} cy={46} r={32} />
        <circle className="cb-loading-wire" cx={48} cy={46} r={32} />
        <circle className="cb-loading-wire" cx={48} cy={46} r={32} />
      </g>
      <circle cx={48} cy={46} r={32} />
      <circle cx={14} cy={46} fill={COLORS[0]} r={4} />
      <circle cx={82} cy={46} fill={COLORS[0]} r={4} />
    </svg>
  )
}

export default function Loading({ detail, message }: Props) {
  const { t } = useTranslation()
  const msg = message || t('common:loading')

  return (
    <div className="cb-loading flex flex-col items-center justify-center text-center">
      <TurningCage />
      <p className="mt-4">{msg}</p>
      {detail && <p className="mt-2">{detail}</p>}
    </div>
  )
}
