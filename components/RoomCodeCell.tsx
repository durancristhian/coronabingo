import classnames from 'classnames'
import Emoji from '~/components/Emoji'
import { CheckIcon } from '~/components/icons'
import { Emojis } from '~/interfaces/custom/Emojis'

interface Props {
  emoji: keyof Emojis | null
  index: number
  isChecked: boolean
  onClick: (emoji: keyof Emojis | null) => void
}

export default function RoomCodeCell({
  emoji,
  index,
  isChecked,
  onClick,
}: Props) {
  return (
    <div className="w-30">
      <fieldset disabled={!emoji}>
        <label
          className={classnames([
            'cb-room-code-cell',
            isChecked && 'cb-room-code-cell--checked',
            !emoji && 'cb-room-code-cell--empty',
            'bg-gray-100 block border-2 border-gray-300 flex items-center justify-center h-24 py-4 relative rounded text-center text-xl md:text-2xl',
            'duration-150 ease-in-out transition',
            emoji && 'cursor-pointer',
            index > 2 && 'mt-4',
          ])}
        >
          <input
            type="checkbox"
            className="visually-hidden"
            onChange={() => onClick(emoji)}
            checked={isChecked}
          />
          {emoji ? <Emoji name={emoji} /> : null}
          {isChecked && (
            <CheckIcon className="absolute mr-1 mt-1 right-0 text-xl top-0" />
          )}
        </label>
      </fieldset>
    </div>
  )
}
