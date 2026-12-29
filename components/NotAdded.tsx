import useTranslation from 'next-translate/useTranslation'
import React from 'react'
import Message from '~/components/Message'

interface Props {
  names: string[]
}

export default function NotAdded({ names }: Props) {
  const { t } = useTranslation()

  if (!names.length) return null

  return (
    <div role="alert" className="mb-4">
      <Message type="error">
        {t('admin:players.add-error', { names: names.join(', ') })}
      </Message>
    </div>
  )
}
