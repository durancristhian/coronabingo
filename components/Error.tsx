import useTranslation from 'next-translate/useTranslation'
import React from 'react'
import Button from './Button'
import { ArrowsCycleIcon } from '~/components/icons'

export default function Error() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-center justify-center text-center">
      <p className="mb-4">{t('common:error')}</p>
      <Button
        id="reload"
        aria-label={t('common:reload')}
        iconLeft={<ArrowsCycleIcon />}
        onClick={() => {
          window.location.reload()
        }}
      >
        {t('common:reload')}
      </Button>
    </div>
  )
}
