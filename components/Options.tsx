import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, ReactNode, useState } from 'react'
import BackgroundCells from '~/components/BackgroundCells'
import Celebrations from '~/components/Celebrations'
import Modal from '~/components/Modal'
import OptionButton from '~/components/OptionButton'
import Pato from '~/components/Pato'
import Restart from '~/components/Restart'
import {
  ArrowRotateLeftIcon,
  FaceSmileIcon,
  GearIcon,
  SpeakerWavesIcon,
} from '~/components/icons'
import useEasterEgg from '~/hooks/useEasterEgg'
import { Room } from '~/interfaces/models/Room'

interface Props {
  isAdmin: boolean
  room: Room
}

interface Option {
  buttonId: string
  color: 'green' | 'red' | 'yellow'
  content: ReactNode
  Icon: React.ComponentType<{ className?: string }>
  label: string
  modalId: string
  title?: ReactNode
}

export default function Options({ isAdmin, room }: Props) {
  const { t } = useTranslation()
  const [openId, setOpenId] = useState<string>()
  const { isActive, incrementInteractions } = useEasterEgg('extraSounds')

  const options: Option[] = [
    {
      buttonId: 'configure-empty-cells',
      color: 'yellow',
      content: <BackgroundCells />,
      Icon: GearIcon,
      label: t('playerId:empty-cells.title'),
      modalId: 'modal-background-cells',
    },
  ]

  if (isAdmin) {
    options.push(
      {
        buttonId: 'celebrations',
        color: 'green',
        content: <Celebrations room={room} />,
        Icon: FaceSmileIcon,
        label: t('playerId:celebrations'),
        modalId: 'modal-celebrations',
      },
      {
        buttonId: 'sounds',
        color: 'green',
        content: <Pato extraSounds={isActive} room={room} />,
        Icon: SpeakerWavesIcon,
        label: t('playerId:sounds'),
        modalId: 'modal-sounds',
        title: (
          // Hidden extra: announcing it as a control would only mislead.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <span onClick={incrementInteractions}>{t('playerId:sounds')}</span>
        ),
      },
      {
        buttonId: 'reboot-game',
        color: 'red',
        content: <Restart room={room} />,
        Icon: ArrowRotateLeftIcon,
        label: t('playerId:replay.reboot-game'),
        modalId: 'modal-restart',
      },
    )
  }

  return (
    <Fragment>
      <div className="cb-options flex justify-center items-center">
        {options.map(({ buttonId, color, Icon, label }) => (
          <OptionButton
            color={color}
            Icon={Icon}
            id={buttonId}
            key={buttonId}
            label={label}
            onClick={() => setOpenId(buttonId)}
          />
        ))}
      </div>
      {options.map(
        ({ buttonId, content, label, modalId, title }) =>
          buttonId === openId && (
            <Modal
              className="modal"
              contentLabel={label}
              id={modalId}
              isOpen
              key={buttonId}
              onRequestClose={() => setOpenId(undefined)}
              overlayClassName="overlay"
              title={title || label}
            >
              {content}
            </Modal>
          ),
      )}
    </Fragment>
  )
}
