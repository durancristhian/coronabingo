import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { useEffect, useRef } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import NotAdded from '~/components/NotAdded'
import Restart from '~/components/Restart'
import { ChevronsLeftIcon } from '~/components/icons'
import { Room } from '~/interfaces/models/Room'

interface Props {
  notAdded: string[]
  room: Room
}

/** Room setup during a game: a change would leave people without cards. */
export default function GameInProgress({ notAdded, room }: Props) {
  const { t } = useTranslation()
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // It can replace the form someone was using: read it out to them, without
    // taking anyone away from the comment field.
    if (document.activeElement === document.body) {
      content.current?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <Box>
      <NotAdded names={notAdded} />
      <div ref={content} className="focus:outline-none" tabIndex={-1}>
        <Heading textAlign="center" type="h2">
          {t('admin:in-progress.title')}
        </Heading>
        <p className="mt-4">{t('admin:in-progress.description')}</p>
      </div>
      <div className="mt-8 text-center">
        <Button
          aria-label={t('playerId:back-to-room')}
          id="back-to-room"
          onClick={() => {
            Router.push('/room/[roomId]', `/room/${room.id}`)
          }}
          iconLeft={<ChevronsLeftIcon />}
        >
          {t('playerId:back-to-room')}
        </Button>
      </div>
      <div className="border-gray-300 border-t-2 mt-8 pt-8">
        <Restart room={room} />
      </div>
    </Box>
  )
}
