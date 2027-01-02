import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { Fragment, useState } from 'react'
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
  const isOver = prizes.some(({ type }) => type === 'bingo')
  const drawsOnline = isAdmin && room.bingoSpinner
  const marksBoard = isAdmin && !room.bingoSpinner
  const showsNear = isAdmin && !!room.prizeClaims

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

  const board = (
    <div className="cb-game-board">
      <Box>
        <Heading type="h2">{t('playerId:called-numbers')}</Heading>
        <div className="mt-4">
          {marksBoard ? (
            <PhysicalDrawBoard key={room.timesPlayed} room={room} />
          ) : (
            <SelectedNumbers selectedNumbers={cage.revealed} />
          )}
        </div>
      </Box>
    </div>
  )

  return (
    <div
      className={classnames([
        'cb-game-table max-w-6xl mx-auto',
        showsNear && 'cb-game-table--near',
        isOver && 'cb-game-table--over',
      ])}
    >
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
      </div>
      {marksBoard && board}
      <div className="cb-game-cards">
        <Tickets player={player} version={room.ticketsVersion} />
        {room.prizeClaims && (
          <Fragment>
            <PrizeClaims
              player={player}
              prizes={prizes}
              revealed={revealed}
              room={room}
            />
            <PrizeNotices
              isAdmin={isAdmin}
              prizes={prizes}
              revealed={revealed}
              room={room}
            />
          </Fragment>
        )}
      </div>
      {showsNear && (
        <div className="cb-game-near">
          <CloseToWinning prizes={prizes} revealed={revealed} room={room} />
        </div>
      )}
      {!marksBoard && board}
      <div className="cb-game-options">
        <Options isAdmin={isAdmin} isOver={isOver} room={room} />
      </div>
    </div>
  )
}
