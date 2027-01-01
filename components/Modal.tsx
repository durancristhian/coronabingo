import useTranslation from 'next-translate/useTranslation'
import { ReactNode } from 'react'
import ReactModal from 'react-modal'
import Box from '~/components/Box'
import CloseButton from '~/components/CloseButton'
import Heading from '~/components/Heading'

ReactModal.setAppElement('#__next')

const defaults = { className: 'modal', overlayClassName: 'overlay' }

interface Props extends ReactModal.Props {
  children: ReactNode
  title: ReactNode
}

export default function Modal({ children, title, ...rest }: Props) {
  const { t } = useTranslation()

  return (
    <ReactModal {...defaults} {...rest}>
      <Box className="cb-modal-panel">
        <div className="cb-modal-header">
          <Heading type="h2">{title}</Heading>
          <CloseButton
            boxed
            id="close-modal"
            label={t('common:close')}
            onClick={rest.onRequestClose}
          />
        </div>
        <div className="cb-modal-body">{children}</div>
      </Box>
    </ReactModal>
  )
}
