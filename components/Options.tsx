import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, ReactNode, useState } from 'react'
import BackgroundCells from '~/components/BackgroundCells'
import Celebrations from '~/components/Celebrations'
import Modal from '~/components/Modal'
import OptionButton from '~/components/OptionButton'
import Pato from '~/components/Pato'
import Replay from '~/components/Replay'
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
  /** Someone claimed bingo, so there is no game left to lose. */
  isOver: boolean
  room: Room
}

/** Read out with the dialog's name, because it cannot be undone. */
const replayDescriptionId = 'replay-description'

interface Option {
  buttonId: string
  color: 'green' | 'red' | 'yellow'
  content: ReactNode
  descriptionId?: string
  Icon: React.ComponentType<{ className?: string }>
  label: string
  title?: ReactNode
}

export default function Options({ isAdmin, isOver, room }: Props) {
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
    },
  ]

  if (isAdmin) {
    options.push(
      {
        buttonId: 'celebrations',
        color: 'yellow',
        content: <Celebrations room={room} />,
        Icon: FaceSmileIcon,
        label: t('playerId:celebrations'),
      },
      {
        buttonId: 'sounds',
        color: 'yellow',
        content: <Pato extraSounds={isActive} room={room} />,
        Icon: SpeakerWavesIcon,
        label: t('playerId:sounds'),
        title: (
          // Hidden extra: announcing it as a control would only mislead.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <span onClick={incrementInteractions}>{t('playerId:sounds')}</span>
        ),
      },
      {
        buttonId: 'reboot-game',
        color: isOver ? 'green' : 'red',
        content: <Replay descriptionId={replayDescriptionId} room={room} />,
        descriptionId: replayDescriptionId,
        Icon: ArrowRotateLeftIcon,
        label: t('playerId:replay.title'),
      },
    )
  }

  return (
    <Fragment>
      <div className="flex gap-2 justify-center items-center">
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
        ({ buttonId, content, descriptionId, label, title }) =>
          buttonId === openId && (
            <Modal
              aria={{ describedby: descriptionId }}
              contentLabel={label}
              isOpen
              key={buttonId}
              onRequestClose={() => setOpenId(undefined)}
              title={title || label}
            >
              {content}
            </Modal>
          ),
      )}
    </Fragment>
  )
}
