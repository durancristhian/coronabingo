import classnames from 'classnames'
import { MouseEvent } from 'react'
import { XIcon } from '~/components/icons'

interface Props {
  /** Only where it is the one control, as in a dialog. */
  boxed?: boolean
  /** Its place in what it closes. */
  className?: string
  id?: string
  label?: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
}

/** Closes, clears or dismisses. */
export default function CloseButton({
  boxed,
  className,
  id,
  label,
  onClick,
}: Props) {
  return (
    <button
      aria-label={label}
      className={classnames([
        'cb-close',
        boxed && 'cb-close--boxed',
        className,
      ])}
      id={id}
      onClick={onClick}
      title={label}
      type="button"
    >
      <XIcon />
    </button>
  )
}
