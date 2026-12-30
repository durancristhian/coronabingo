import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { useState } from 'react'
import BingoCage from '~/components/BingoCage'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import { ChevronsLeftIcon, ChevronsRightIcon } from '~/components/icons'
import Message from '~/components/Message'
import Options from '~/components/Options'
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
  const marksBoard = isAdmin && !room.bingoSpinner

  const changeCalledNumber = (number?: number) => {
    void run(async () => {
      setDrawError(false)
      try {
        const numbers = await roomApi.changeCalledNumber(room, number)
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
                  aria-label={t('playerId:next-number')}
                  color="green"
                  id="next-number"
                  className="w-full"
                  onClick={() => {
                    if (!pending && cage.request()) changeCalledNumber()
                  }}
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
          <Tickets player={player} version={room.ticketsVersion} />
        </div>
      )}
      <div className="cb-game-controls">
        <Box>
          <Heading textAlign="center" type="h2">
            {t('playerId:called-numbers')}
          </Heading>
          <div className="mt-4">
            {marksBoard && error}
            <SelectedNumbers
              editable={marksBoard}
              onSelectNumber={changeCalledNumber}
              pending={pending}
              // Whoever marks a physical ball sees the mark at once.
              selectedNumbers={marksBoard ? called : cage.revealed}
            />
          </div>
        </Box>
        <div className="mt-4">
          <Options isAdmin={isAdmin} room={room} />
        </div>
      </div>
    </div>
  )
}
