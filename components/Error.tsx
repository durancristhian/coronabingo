import useTranslation from 'next-translate/useTranslation'
import Button from '~/components/Button'
import { ArrowsCycleIcon } from '~/components/icons'
import Message from '~/components/Message'

export default function Error() {
  const { t } = useTranslation()

  return (
    <Message
      actions={
        <Button
          id="reload"
          iconLeft={<ArrowsCycleIcon />}
          onClick={() => {
            window.location.reload()
          }}
        >
          {t('common:reload')}
        </Button>
      }
      type="error"
    >
      {t('common:error')}
    </Message>
  )
}
