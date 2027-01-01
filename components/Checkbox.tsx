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
        <span className="flex-auto pl-4 py-2">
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
          className="cb-field-hint mt-2 text-gray-800 text-sm"
        >
          {hint}
        </p>
      )}
    </Fragment>
  )
}
