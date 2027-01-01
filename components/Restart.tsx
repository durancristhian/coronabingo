import useTranslation from 'next-translate/useTranslation'
import { Fragment } from 'react'
import Button from '~/components/Button'
import Message from '~/components/Message'
import { ArrowRotateLeftIcon } from '~/components/icons'
import useRestart from '~/hooks/useRestart'
import { Room } from '~/interfaces/models/Room'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  room: Room
}

export default function Restart({ room }: Props) {
  const { t } = useTranslation()
  const { error, inProgress, restart } = useRestart(room)

  return (
    <Fragment>
      <p>{t('playerId:restart.description')}</p>
      {error && (
        <div role="alert" className="mt-4">
          <Message type="error">{t('playerId:restart.error')}</Message>
        </div>
      )}
      <div className="mt-8 text-center">
        <Button
          id="confirm"
          onClick={restart}
          onKeyDown={ignoreHeldEnter}
          color="red"
          aria-disabled={inProgress}
          iconLeft={<ArrowRotateLeftIcon />}
        >
          {t('playerId:restart.confirm')}
        </Button>
      </div>
    </Fragment>
  )
}
