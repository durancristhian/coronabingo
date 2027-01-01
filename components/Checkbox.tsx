import classnames from 'classnames'
import { Fragment } from 'react'

interface Props {
  badge?: string
  disabled?: boolean
  hint?: string
  id: string
  label: string
  onChange: (value: boolean) => void
  value: boolean
}

export default function Checkbox({
  badge,
  disabled,
  hint = '',
  id,
  label,
  onChange,
  value,
}: Props) {
  return (
    <Fragment>
      <label
        htmlFor={id}
        className={classnames([
          'cb-checkbox flex items-center',
          // The hint goes up into the row: taps there still reach the checkbox.
          hint && 'relative',
          disabled ? 'cursor-not-allowed text-gray-800' : 'cursor-pointer',
        ])}
      >
        <input
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="cb-checkbox-input block p-2 duration-150 ease-in-out transition"
          type="checkbox"
          id={id}
          checked={value}
          onChange={event => onChange(event.target.checked)}
          disabled={disabled}
        />
        <span
          className={classnames(['flex-auto pl-4', hint ? 'py-3' : 'py-2'])}
        >
          {label}
          {badge && (
            <Fragment>
              {' '}
              <span className="cb-badge border-2 font-medium px-2 py-1 text-sm">
                {badge}
              </span>
            </Fragment>
          )}
        </span>
      </label>
      {hint && (
        <p
          id={`${id}-hint`}
          className={classnames([
            'cb-field-hint cb-checkbox-hint text-gray-800 text-sm',
            // The badge is taller than its line of text.
            badge ? '-mt-1' : '-mt-2',
          ])}
        >
          {hint}
        </p>
      )}
    </Fragment>
  )
}
