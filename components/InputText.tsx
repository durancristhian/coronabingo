import classnames from 'classnames'
import React, { FocusEvent, ReactNode, Ref } from 'react'

interface Props {
  autoComplete?: string
  disabled?: boolean
  error?: string
  hint?: string | ReactNode
  id: string
  inputRef?: Ref<HTMLInputElement>
  label: string
  onBlur?: (ev: FocusEvent<HTMLInputElement>) => void
  onFocus?: (ev: FocusEvent<HTMLInputElement>) => void
  onChange?: (value: string) => void
  readonly?: boolean
  type?: string
  value: string
}

export default function InputText({
  autoComplete,
  disabled,
  error,
  hint = '',
  id,
  inputRef,
  label,
  onBlur,
  onFocus,
  onChange,
  readonly,
  type = 'text',
  value,
}: Props) {
  const describedBy = classnames({
    [`${id}-error`]: !!error,
    [`${id}-hint`]: !!hint,
  })

  return (
    <div className="cb-field my-4">
      <label htmlFor={id} className="cb-field-label flex flex-col">
        <span className="cb-field-label-text">{label}</span>
        <input
          aria-describedby={describedBy || undefined}
          aria-invalid={error ? true : undefined}
          type={type}
          className={classnames([
            'cb-input',
            'border-2 border-gray-300 h-12 mt-1 p-2 rounded',
            'hover:border-gray-500',
            'duration-150 ease-in-out transition',
            readonly && 'cb-input--readonly bg-gray-200',
            'disabled:opacity-50',
          ])}
          id={id}
          ref={inputRef}
          value={value}
          onBlur={event => onBlur && onBlur(event)}
          onChange={event => onChange && onChange(event.target.value)}
          onFocus={event => onFocus && onFocus(event)}
          disabled={disabled}
          readOnly={readonly}
          autoComplete={autoComplete || 'off'}
        />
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
        <p
          id={`${id}-hint`}
          className="cb-field-hint mt-1 text-gray-800 text-sm"
        >
          {hint}
        </p>
      )}
    </div>
  )
}
