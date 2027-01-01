import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { Fragment, useState } from 'react'
import BingoCage from '~/components/BingoCage'
import Box from '~/components/Box'
import Button from '~/components/Button'
import ConnectionNotice from '~/components/ConnectionNotice'
import Heading from '~/components/Heading'
import { ChevronsLeftIcon, ChevronsRightIcon } from '~/components/icons'
import Message from '~/components/Message'
import Options from '~/components/Options'
import PhysicalDrawBoard from '~/components/PhysicalDrawBoard'
import SelectedNumbers from '~/components/SelectedNumbers'
import Tickets from '~/components/Tickets'
import useBingoCage from '~/hooks/useBingoCage'
import useCalledNumbers from '~/hooks/useCalledNumbers'
import useConnectionLost from '~/hooks/useConnectionLost'
import usePendingOperation from '~/hooks/usePendingOperation'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getBingoCageResultEventParams } from '~/utils/analyticsEvents'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import { logEvent } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'

interface Props {
  isAdmin: boolean
  player: Player
  room: Room
}

export default function GameTable({ isAdmin, player, room }: Props) {
  const { lang, t } = useTranslation()
  const [drawError, setDrawError] = useState(false)
  const lost = useConnectionLost()
  const [noticeVisible, setNoticeVisible] = useState(true)
  const { pending, run } = usePendingOperation()
  const { called, showSaved } = useCalledNumbers(room)
  const streamerView = isAdmin && room.streamerView
  const cage = useBingoCage({
    called,
    dream: !room.hideNumbersMeaning,
    large: streamerView,
    onResult: result =>
      logEvent(
        'bingo_cage_result',
        getBingoCageResultEventParams({
          language: lang,
          result,
          usesOnlineSpinner: room.bingoSpinner,
        }),
      ),
  })
  const drawsOnline = isAdmin && room.bingoSpinner

  const changeCalledNumber = () => {
    void run(async () => {
      setDrawError(false)
      try {
        const numbers = await roomApi.changeCalledNumber(room)
        if (numbers) showSaved(numbers)
      } catch {
        setDrawError(true)
        cage.release()
      }
    })
  }

  const error = drawError && (
    <div role="alert" className="mb-4">
      <Message type="error">{t('playerId:draw-error')}</Message>
    </div>
  )

  // Further down the page, where the notice is out of view.
  const label = lost && !noticeVisible && (
    <span aria-hidden="true" className="cb-connection-label">
      {t('playerId:no-connection-short')}
    </span>
  )

  return (
    <Fragment>
      <div className="cb-game-title mb-4">
        <ConnectionNotice lost={lost} onVisibilityChange={setNoticeVisible} />
        <Heading textAlign="center" type="h2">
          {t('playerId:title', {
            playerName: player.name,
            roomName: room.name,
          })}
        </Heading>
      </div>
      <div
        className={classnames('cb-game-table max-w-6xl mx-auto', {
          'cb-game-table--streamer': streamerView,
        })}
      >
        <div className="cb-game-last-numbers">
          <Box>
            <BingoCage
              canvasRef={cage.canvasRef}
              failed={cage.failed}
              height={cage.height}
              hideNumbersMeaning={room.hideNumbersMeaning}
              revealed={cage.revealed}
            >
              {drawsOnline && (
                <div className="mt-3">
                  {error}
                  <Button
                    aria-disabled={cage.busy || pending}
                    color="green"
                    id="next-number"
                    className="w-full"
                    onClick={() => {
                      if (!pending && cage.request()) changeCalledNumber()
                    }}
                    onKeyDown={ignoreHeldEnter}
                    disabled={cage.revealed.length >= TICKET_NUMBERS.length}
                    iconLeft={<ChevronsRightIcon />}
                    iconRight={<ChevronsLeftIcon />}
                  >
                    {t('playerId:next-number')}
                  </Button>
                </div>
              )}
            </BingoCage>
          </Box>
        </div>
        {streamerView ? null : (
          <div className="cb-game-cards">
            <Tickets
              label={label}
              player={player}
              version={room.ticketsVersion}
            />
          </div>
        )}
        <div className="cb-game-controls">
          <Box className="relative">
            {label}
            <Heading textAlign="center" type="h2">
              {t('playerId:called-numbers')}
            </Heading>
            <div className="mt-4">
              {isAdmin && !room.bingoSpinner ? (
                <PhysicalDrawBoard key={room.timesPlayed} room={room} />
              ) : (
                <SelectedNumbers selectedNumbers={cage.revealed} />
              )}
            </div>
          </Box>
          <div className="mt-4">
            <Options isAdmin={isAdmin} room={room} />
          </div>
        </div>
      </div>
    </Fragment>
  )
}
