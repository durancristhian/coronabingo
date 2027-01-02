import classnames from 'classnames'
import { FocusEvent, Ref } from 'react'

interface Props {
  disabled?: boolean
  error?: string
  id: string
  inputRef?: Ref<HTMLInputElement>
  label: string
  onBlur?: (ev: FocusEvent<HTMLInputElement>) => void
  onFocus?: (ev: FocusEvent<HTMLInputElement>) => void
  onChange?: (value: string) => void
  value: string
}

export default function InputText({
  disabled,
  error,
  id,
  inputRef,
  label,
  onBlur,
  onFocus,
  onChange,
  value,
}: Props) {
  return (
    <div className="my-4">
      <label htmlFor={id} className="flex flex-col">
        <span className="cb-field-label-text">{label}</span>
        <input
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={error ? true : undefined}
          type="text"
          className={classnames([
            'cb-input',
            'h-12 mt-1 p-2',
            'duration-150 ease-in-out transition',
          ])}
          id={id}
          ref={inputRef}
          value={value}
          onBlur={event => onBlur && onBlur(event)}
          onChange={event => onChange && onChange(event.target.value)}
          onFocus={event => onFocus && onFocus(event)}
          disabled={disabled}
          autoComplete="off"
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
    </div>
  )
}
