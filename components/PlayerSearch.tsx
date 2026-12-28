import useTranslation from 'next-translate/useTranslation'
import React, { KeyboardEvent, useRef } from 'react'
import { XIcon } from '~/components/icons'

interface Props {
  onChange: (value: string) => void
  results: number
  value: string
}

export default function PlayerSearch({ onChange, results, value }: Props) {
  const { t } = useTranslation()
  const field = useRef<HTMLInputElement>(null)

  const clear = () => {
    onChange('')
    field.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') clear()
    // The on-screen keyboard covers the results.
    if (
      event.key === 'Enter' &&
      window.matchMedia('(pointer: coarse)').matches
    ) {
      field.current?.blur()
    }
  }

  return (
    <div className="cb-field my-4">
      <label className="cb-field-label-text" htmlFor="player-search">
        {t('common:player-search.label')}
      </label>
      <div className="mt-1 relative">
        <input
          autoComplete="off"
          autoCorrect="off"
          className="cb-input cb-search-input border-2 h-12 p-2 w-full"
          enterKeyHint="done"
          id="player-search"
          onChange={event => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          ref={field}
          spellCheck={false}
          type="text"
          value={value}
        />
        {value && (
          <button
            aria-label={t('common:player-search.clear')}
            className="cb-search-clear"
            id="clear-player-search"
            onClick={clear}
            type="button"
          >
            <XIcon />
          </button>
        )}
      </div>
      <div role="status">
        {value.trim() && (
          <p className="mt-2 text-sm">
            {results
              ? t('common:player-search.results', { count: results })
              : t('common:player-search.no-results')}
          </p>
        )}
      </div>
    </div>
  )
}
