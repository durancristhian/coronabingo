import useTranslation from 'next-translate/useTranslation'
import { Fragment, useState } from 'react'
import Button from '~/components/Button'
import RoomCodeCell from '~/components/RoomCodeCell'
import { ArrowIntoBracketIcon } from '~/components/icons'
import useRoomCode from '~/hooks/useRoomCode'
import useToast from '~/hooks/useToast'
import { Emojis } from '~/interfaces/custom/Emojis'
import { getRoomCodeSubmittedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { CODES, ROOM_CODE_LENGTH } from '~/utils/roomCodes'

interface Props {
  roomCode: string
}

export default function RoomCode({ roomCode }: Props) {
  const [emojiCode, setEmojiCode] = useState<(keyof Emojis | null)[]>(
    Array(ROOM_CODE_LENGTH).fill(null),
  )
  const { createToast } = useToast()
  const { login } = useRoomCode()
  const { t, lang } = useTranslation()

  const onClick = (emoji: keyof Emojis | null) => {
    const picked = emojiCode.includes(emoji)
    const index = emojiCode.indexOf(picked ? emoji : null)
    const next = picked ? null : emoji

    setEmojiCode(emojiCode.map((e, i) => (i === index ? next : e)))
  }

  const submitCode = () => {
    const matches = roomCode === emojiCode.toString()
    createToast(
      matches ? 'common:room-code.success' : 'common:room-code.error',
      matches ? 'success' : 'error',
      2000,
    )
    log(
      'room_code_submitted',
      getRoomCodeSubmittedEventParams(lang, matches ? 'correct' : 'wrong'),
    )
    if (matches) login()
  }

  return (
    <Fragment>
      <p className="mb-4 text-center">{t('common:room-code.title')}</p>
      <div className="flex flex-wrap justify-between">
        {CODES.map((emoji, index) => {
          const isChecked = emojiCode.includes(emoji)

          return (
            <RoomCodeCell
              emoji={emoji}
              index={index}
              isChecked={isChecked}
              key={emoji}
              onClick={onClick}
            />
          )
        })}
      </div>
      <div className="flex flex-wrap justify-between my-8">
        {emojiCode.map((emoji, index) => {
          return (
            <RoomCodeCell
              emoji={emoji}
              index={index}
              isChecked={false}
              key={index}
              onClick={onClick}
            />
          )
        })}
      </div>
      <Button
        color="green"
        id="submit-code"
        disabled={emojiCode.some(e => !Boolean(e))}
        className="w-full"
        onClick={submitCode}
        iconLeft={<ArrowIntoBracketIcon />}
      >
        {t('common:room-code.submit')}
      </Button>
    </Fragment>
  )
}
