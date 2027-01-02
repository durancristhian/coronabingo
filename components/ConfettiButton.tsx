import useTranslation from 'next-translate/useTranslation'
import { FaceFrownIcon, FaceSmileIcon } from '~/components/icons'
import OptionButton from '~/components/OptionButton'
import usePendingOperation from '~/hooks/usePendingOperation'
import { Room } from '~/interfaces/models/Room'
import {
  getCelebrationUsedEventParams,
  markFirstAnalyticsUseInPlay,
} from '~/utils/analyticsEvents'
import { logEvent } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'
import { hasHostConfetti } from '~/utils/hostConfetti'

/** Drops confetti for the whole room until the host stops it. */
export default function ConfettiButton({ room }: { room: Room }) {
  const { lang, t } = useTranslation()
  const { pending, run } = usePendingOperation()
  const shown = hasHostConfetti(room)

  const toggle = () =>
    run(async () => {
      await room.ref.update({ confettiType: shown ? '' : 'confetti' })
      if (shown) return

      logEvent(
        'celebration_used',
        getCelebrationUsedEventParams({
          firstUseInPlay: markFirstAnalyticsUseInPlay(
            'celebration_used',
            room.id,
            room.timesPlayed,
          ),
          language: lang,
          playNumber: room.timesPlayed,
        }),
      )
    })

  return (
    <OptionButton
      aria-disabled={pending}
      color="yellow"
      Icon={shown ? FaceFrownIcon : FaceSmileIcon}
      id="toggle-confetti"
      label={t(shown ? 'playerId:hide-confetti' : 'playerId:show-confetti')}
      onClick={() => void toggle()}
      onKeyDown={ignoreHeldEnter}
    />
  )
}
