import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { Fragment } from 'react'
import { ChevronDownIcon } from '~/components/icons'

interface Props {
  'aria-label'?: string
  disabled?: boolean
  error?: string
  hint?: string
  id: string
  label?: string
  onChange?: (value: string) => void
  options: { id: string; name: string }[]
  value: string
}

export default function Select({
  'aria-label': ariaLabel,
  disabled = false,
  error,
  hint = '',
  id,
  label,
  onChange,
  options,
  value,
}: Props) {
  const { t } = useTranslation()
  const describedBy = classnames({
    [`${id}-error`]: !!error,
    [`${id}-hint`]: !!hint,
  })

  return (
    <Fragment>
      <label htmlFor={id} className="flex flex-col">
        {label && <span className="cb-field-label-text mb-1">{label}</span>}
        <div className="relative">
          <select
            aria-describedby={describedBy || undefined}
            aria-invalid={error ? true : undefined}
            id={id}
            aria-label={ariaLabel || label}
            className={classnames([
              'cb-select',
              'appearance-none h-12 p-2 pr-6 w-full',
              'duration-150 ease-in-out transition',
            ])}
            value={value}
            onChange={event => onChange && onChange(event.target.value)}
            disabled={disabled}
          >
            {!value && (
              <option value={''}>{t('common:select-empty-option')}</option>
            )}
            {options.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <div
            className={classnames([
              'absolute right-0 transform -translate-x-1/2 -translate-y-1/2',
              disabled && 'text-gray-800',
            ])}
            style={{
              top: '50%',
            }}
          >
            <span aria-hidden="true">
              <ChevronDownIcon />
            </span>
          </div>
        </div>
      </label>
      {error && (
        <p
          id={`${id}-error`}
          className="cb-field-error mt-1 text-sm"
          role="alert"
        >
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="cb-field-hint mt-1 text-sm">
          {hint}
        </p>
      )}
    </Fragment>
  )
}
