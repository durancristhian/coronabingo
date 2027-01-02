import useTranslation from 'next-translate/useTranslation'
import { Emojis } from '~/interfaces/custom/Emojis'
import emojiGraphics from '~/utils/emojiGraphics'
import emojiLabels from '~/utils/emojiLabels.json'

interface Props {
  name: keyof Emojis
}

/** A drawing of the room code. */
export default function Emoji({ name }: Props) {
  const { t } = useTranslation()

  return (
    <img
      src={emojiGraphics[name]}
      alt={t(emojiLabels[name])}
      width={48}
      height={48}
      decoding="async"
      draggable={false}
    />
  )
}
