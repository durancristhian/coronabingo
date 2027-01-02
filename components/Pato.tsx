import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import Badge from '~/components/Badge'
import Button from '~/components/Button'
import { PlayCircleIcon } from '~/components/icons'
import usePendingOperation from '~/hooks/usePendingOperation'
import { Room } from '~/interfaces/models/Room'
import {
  getSoundUsedEventParams,
  markFirstAnalyticsUseInPlay,
} from '~/utils/analyticsEvents'
import { Sound, SOUNDS, SOUNDS_EXTRAS } from '~/utils/soundCatalog'
import { logEvent as log } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

/** The ones for the whole world have no words to understand. */
const LANGUAGES: { [key: string]: { label: string; tag: string } } = {
  ar: { label: 'playerId:sound-in-spanish', tag: 'ES' },
  en: { label: 'playerId:sound-in-english', tag: 'EN' },
}

interface Props {
  extraSounds: boolean
  room: Room
}

export default function Pato({ extraSounds, room }: Props) {
  const { lang, t } = useTranslation()
  const { pending, run } = usePendingOperation()

  const unavailable = !!room.soundToPlay || pending
  const sounds = extraSounds ? SOUNDS_EXTRAS : SOUNDS

  const playSound = async ({
    analyticsKey,
    url,
  }: Pick<Sound, 'analyticsKey' | 'url'>) => {
    return run(async () => {
      await room.ref.update({
        soundToPlay: url,
        soundCommandId: crypto.randomUUID(),
      })

      log(
        'sound_used',
        getSoundUsedEventParams({
          firstUseInPlay: markFirstAnalyticsUseInPlay(
            'sound_used',
            room.id,
            room.timesPlayed,
          ),
          language: lang,
          playNumber: room.timesPlayed,
          soundCatalog: SOUNDS.some(sound => sound.url === url)
            ? 'standard'
            : 'extra',
          soundKey: analyticsKey,
        }),
      )
    })
  }

  return (
    <div className="cb-list border-t-2">
      {sounds.map(({ analyticsKey, language, name, url }) => {
        const spoken = LANGUAGES[language]

        return (
          <div
            key={analyticsKey}
            className={classnames([
              'cb-list-row',
              'border-b-2 flex items-center justify-between py-2',
              room.soundToPlay === url && 'cb-list-row--active',
            ])}
          >
            <div className="mr-4">
              <Button
                id={`play-sound-${analyticsKey}`}
                aria-label={t('playerId:play-sound', { name })}
                aria-disabled={unavailable}
                onClick={() => {
                  if (!unavailable) playSound({ analyticsKey, url })
                }}
                onKeyDown={ignoreHeldEnter}
                iconLeft={<PlayCircleIcon />}
              />
            </div>
            <p className="flex-auto">{name}</p>
            {spoken && (
              <div className="flex-none ml-4">
                <Badge>
                  <span aria-hidden="true">{spoken.tag}</span>
                  <span className="visually-hidden">{t(spoken.label)}</span>
                </Badge>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
