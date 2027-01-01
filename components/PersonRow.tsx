import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { ReactNode } from 'react'
import Badge from '~/components/Badge'

interface Props {
  action: ReactNode
  /** What else there is to say about the person, after the name. */
  children?: ReactNode
  'data-testid'?: string
  isHost: boolean
  name: string
}

/** Goes inside a `cb-list`. */
export default function PersonRow({
  action,
  children,
  isHost,
  name,
  ...rest
}: Props) {
  const { t } = useTranslation()

  return (
    <div
      {...rest}
      className={classnames([
        'cb-list-row cb-player-row',
        'border-b-2 border-gray-300 flex items-center justify-between py-2',
        isHost && 'cb-player-row--host',
      ])}
    >
      <div className="cb-player-details flex flex-auto items-center">
        <p className="cb-player-name">{name}</p>
        {isHost && <Badge>{t('roomId:is-admin')}</Badge>}
        {children}
      </div>
      <div className="cb-player-actions">{action}</div>
    </div>
  )
}
