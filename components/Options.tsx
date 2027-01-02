import useTranslation from 'next-translate/useTranslation'
import React, { Fragment, ReactNode, useState } from 'react'
import BackgroundCells from '~/components/BackgroundCells'
import ConfettiButton from '~/components/ConfettiButton'
import Modal from '~/components/Modal'
import OptionButton from '~/components/OptionButton'
import Replay from '~/components/Replay'
import { ArrowRotateLeftIcon, GearIcon } from '~/components/icons'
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
}

export default function Options({ isAdmin, isOver, room }: Props) {
  const { t } = useTranslation()
  const [openId, setOpenId] = useState<string>()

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
    options.push({
      buttonId: 'reboot-game',
      color: isOver ? 'green' : 'red',
      content: <Replay descriptionId={replayDescriptionId} room={room} />,
      descriptionId: replayDescriptionId,
      Icon: ArrowRotateLeftIcon,
      label: t('playerId:replay.title'),
    })
  }

  return (
    <Fragment>
      <div className="flex gap-2 justify-center items-center">
        {/* Who draws real balls may also hear who won out loud. */}
        {isAdmin && !room.bingoSpinner && <ConfettiButton room={room} />}
        {options.map(({ buttonId, color, Icon, label }) => (
          <OptionButton
            aria-haspopup="dialog"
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
        ({ buttonId, content, descriptionId, label }) =>
          buttonId === openId && (
            <Modal
              aria={{ describedby: descriptionId }}
              contentLabel={label}
              isOpen
              key={buttonId}
              onRequestClose={() => setOpenId(undefined)}
              title={label}
            >
              {content}
            </Modal>
          ),
      )}
    </Fragment>
  )
}
