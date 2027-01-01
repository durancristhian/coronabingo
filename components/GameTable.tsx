import useTranslation from 'next-translate/useTranslation'
import { useState } from 'react'
import BingoCage from '~/components/BingoCage'
import Box from '~/components/Box'
import Button from '~/components/Button'
import CloseToWinning from '~/components/CloseToWinning'
import Heading from '~/components/Heading'
import { ChevronsLeftIcon, ChevronsRightIcon } from '~/components/icons'
import Message from '~/components/Message'
import Options from '~/components/Options'
import PhysicalDrawBoard from '~/components/PhysicalDrawBoard'
import PrizeClaims from '~/components/PrizeClaims'
import PrizeNotices from '~/components/PrizeNotices'
import SelectedNumbers from '~/components/SelectedNumbers'
import Tickets from '~/components/Tickets'
import useBingoCage from '~/hooks/useBingoCage'
import useCalledNumbers from '~/hooks/useCalledNumbers'
import usePendingOperation from '~/hooks/usePendingOperation'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import roomApi from '~/models/room'
import { getBingoCageResultEventParams } from '~/utils/analyticsEvents'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import { logEvent } from '~/utils/gtag'
import ignoreHeldEnter from '~/utils/ignoreHeldEnter'
import { getPrizes } from '~/utils/prizes'

interface Props {
  isAdmin: boolean
  player: Player
  room: Room
}

export default function GameTable({ isAdmin, player, room }: Props) {
  const { lang, t } = useTranslation()
  const [drawError, setDrawError] = useState(false)
  const { pending, run } = usePendingOperation()
  const { called, showSaved } = useCalledNumbers(room)
  const cage = useBingoCage({
    called,
    dream: !room.hideNumbersMeaning,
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
  // With the numbers on screen: a claim never gives the next ball away.
  const { revealed } = cage
  const prizes = getPrizes(room, revealed)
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

  return (
    <div className="cb-game-table max-w-6xl mx-auto">
      <div className="cb-game-last-numbers">
        <Box>
          <BingoCage
            canvasRef={cage.canvasRef}
            failed={cage.failed}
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
        {room.prizeClaims && isAdmin && (
          <div className="mt-4">
            <CloseToWinning
              key={room.timesPlayed}
              prizes={prizes}
              revealed={revealed}
              room={room}
            />
          </div>
        )}
      </div>
      <div className="cb-game-cards">
        <Tickets player={player} version={room.ticketsVersion} />
        {room.prizeClaims && (
          <div className="mt-4">
            <PrizeClaims
              key={room.timesPlayed}
              player={player}
              prizes={prizes}
              revealed={revealed}
              room={room}
            />
            <PrizeNotices
              isAdmin={isAdmin}
              key={`notices-${room.timesPlayed}`}
              prizes={prizes}
              revealed={revealed}
              room={room}
            />
          </div>
        )}
      </div>
      <div className="cb-game-controls">
        <Box>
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
  )
}
