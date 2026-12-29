import useTranslation from 'next-translate/useTranslation'
import React, { useEffect, useRef, useState } from 'react'
import { ZipCelXCell, ZipCelXRow } from 'zipcelx'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import { TrayArrowDownIcon } from '~/components/icons'
import useToast from '~/hooks/useToast'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import { getSpreadsheetDownloadedEventParams } from '~/utils/analyticsEvents'
import { getBaseUrl } from '~/utils/getBaseUrl'
import { logEvent as log } from '~/utils/gtag'
import { isRoomPreparedHere } from '~/utils/preparedRooms'

interface Props {
  players: Player[]
  room: Room
}

type Zipcelx = typeof import('zipcelx')['default']

let zipcelxPromise: Promise<Zipcelx> | null = null

function loadZipcelx() {
  if (!zipcelxPromise) {
    zipcelxPromise = import('zipcelx')
      .then(module => module.default)
      .catch(error => {
        zipcelxPromise = null
        throw error
      })
  }

  return zipcelxPromise
}

const text = (value: string): ZipCelXCell => ({ value, type: 'string' })

// Appears only when the download can work, so it has no loading or error state.
export default function DownloadSpreadsheet({ players, room }: Props) {
  const { lang, t } = useTranslation()
  const { createToast } = useToast()
  const [zipcelx, setZipcelx] = useState<Zipcelx>()
  const isExporting = useRef(false)

  useEffect(() => {
    if (!isRoomPreparedHere(room.id)) return

    let active = true
    const load = () => {
      loadZipcelx()
        .then(loaded => {
          if (active) setZipcelx(() => loaded)
        })
        .catch(() => undefined)
    }

    load()
    window.addEventListener('online', load)

    return () => {
      active = false
      window.removeEventListener('online', load)
    }
  }, [room.id])

  const host = players.find(player => player.id === room.adminId)

  // Someone added in room setup has no cards or working link until it starts.
  if (
    !zipcelx ||
    !room.readyToPlay ||
    !host ||
    !players.every(player => player.tickets)
  ) {
    return null
  }

  const downloadSpreadsheet = async () => {
    if (isExporting.current) return
    isExporting.current = true

    const roomUrl = `${getBaseUrl()}/room/${room.id}`
    const data: ZipCelXRow[] = [
      [text(t('roomId:spreadsheet-room')), text(room.name)],
      [text(t('roomId:spreadsheet-link')), text(roomUrl)],
      [
        text(t('roomId:spreadsheet-capacity')),
        { value: players.length, type: 'number' },
      ],
      [text(t('roomId:spreadsheet-admin')), text(host.name)],
      [text('')],
      // zipcelx cannot set widths and phone previews cannot widen columns, so a
      // filled cell cuts off long text on its left. The link goes last and each
      // of the two cards gets its own cell.
      [
        text(t('roomId:spreadsheet-name')),
        text(t('roomId:spreadsheet-cards')),
        text(''),
        text(t('roomId:spreadsheet-link')),
      ],
      ...players.map(player => [
        text(player.name),
        ...player.tickets.split(',').map(text),
        text(`${roomUrl}/${player.id}`),
      ]),
    ]

    try {
      await zipcelx({ filename: room.name, sheet: { data } })
      log('spreadsheet_downloaded', getSpreadsheetDownloadedEventParams(lang))
    } catch {
      createToast('roomId:spreadsheet-error', 'error')
      isExporting.current = false
      return
    }

    // The file takes milliseconds, less than the second click of a double click.
    setTimeout(() => {
      isExporting.current = false
    }, 1000)
  }

  return (
    <div className="mt-8">
      <Heading type="h3">{t('roomId:spreadsheet-title')}</Heading>
      <p className="italic mt-2 text-gray-800 text-xs md:text-sm">
        {t('roomId:spreadsheet-description')}
      </p>
      <div className="mt-4">
        <Button
          aria-label={t('roomId:spreadsheet-download')}
          id="download-spreadsheet"
          onClick={downloadSpreadsheet}
          color="green"
          iconLeft={<TrayArrowDownIcon />}
        >
          {t('roomId:spreadsheet-download')}
        </Button>
      </div>
    </div>
  )
}
