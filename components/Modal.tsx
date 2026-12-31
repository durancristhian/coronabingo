import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { ReactNode } from 'react'
import ReactModal from 'react-modal'
import Box from '~/components/Box'
import Heading from '~/components/Heading'
import { XIcon } from '~/components/icons'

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
        <div className="cb-modal-header text-lg md:text-xl">
          <Heading type="h2">{title}</Heading>
          <button
            type="button"
            onClick={rest.onRequestClose}
            className={classnames([
              'cb-modal-close',
              'text-lg',
              'duration-150 ease-in-out transition',
            ])}
            id="close-modal"
            aria-label={t('common:close')}
            title={t('common:close')}
          >
            <XIcon />
          </button>
        </div>
        <div className="cb-modal-body">{children}</div>
      </Box>
    </ReactModal>
  )
}
