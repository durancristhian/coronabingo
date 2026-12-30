import Router from 'next/router'
import useTranslation from 'next-translate/useTranslation'
import React, { FormEvent, Fragment, useEffect, useRef, useState } from 'react'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import InputText from '~/components/InputText'
import { prefetchPage } from '~/components/PrefetchPage'
import { PlusIcon } from '~/components/icons'
import useToast from '~/hooks/useToast'
import { getRoomCreatedEventParams } from '~/utils/analyticsEvents'
import { generateRoomCode } from '~/utils/generateRoomCode'
import { logEvent as log } from '~/utils/gtag'
import {
  isReleaseReplaced,
  savePendingRoom,
  takePendingRoom,
} from '~/utils/staleRelease'

type RoomApi = typeof import('~/models/room')['default']
let roomApiPromise: Promise<RoomApi> | null = null

function loadRoomApi() {
  if (!roomApiPromise) {
    roomApiPromise = import('~/models/room')
      .then(module => module.default)
      .catch(error => {
        roomApiPromise = null
        throw error
      })
  }
  return roomApiPromise
}

export default function CreateRoom() {
  const { lang, t } = useTranslation()
  const { createToast, updateToast } = useToast()
  const [name, setName] = useState('')
  const [inProgress, setInProgress] = useState(false)
  const [nameMissing, setNameMissing] = useState(false)
  const nameField = useRef<HTMLInputElement>(null)
  const [ready, setReady] = useState(false)
  const submitting = useRef(false)

  const createRoom = async (name: string, isResumed = false) => {
    if (!name || submitting.current) return
    submitting.current = true
    setInProgress(true)

    const toastId = createToast('index:create-room.saving', 'information')
    try {
      let roomApi: RoomApi
      try {
        roomApi = await loadRoomApi()
      } catch (error) {
        // Resuming never reloads again, so this cannot become a loop.
        if (isResumed || !(await isReleaseReplaced())) throw error
        savePendingRoom(name)
        window.location.reload()
        return
      }

      const { createdAt, roomId } = await roomApi.createRoom({
        code: generateRoomCode(),
        name,
      })

      updateToast('index:create-room.success', 'success', toastId, 2000)

      log('room_created', getRoomCreatedEventParams(lang, createdAt))

      Router.push('/room/[roomId]/admin', `/room/${roomId}/admin`)
    } catch (e) {
      updateToast('index:create-room.error', 'error', toastId)

      submitting.current = false
      setInProgress(false)
    }
  }

  useEffect(() => setReady(true), [])

  useEffect(() => {
    const pendingRoom = takePendingRoom()
    if (!pendingRoom) return
    setName(pendingRoom)
    void createRoom(pendingRoom, true)
  }, [])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setNameMissing(true)
      nameField.current?.focus()
      return
    }
    void createRoom(name)
  }

  return (
    <Fragment>
      <div className="mb-4">
        <Heading textAlign="center" type="h2">
          {t('index:create-room.title')}
        </Heading>
      </div>
      <form onSubmit={onSubmit}>
        <InputText
          error={nameMissing ? t('index:create-room.name-missing') : undefined}
          id="name"
          inputRef={nameField}
          label={t('index:create-room.field-name')}
          onChange={value => {
            setNameMissing(false)
            setName(value)
          }}
          onFocus={() => {
            // Preload on intent; submission reports failures and can retry.
            // Room setup waits its turn: creating the room needs the model first.
            void loadRoomApi()
              .then(() => prefetchPage('/room/[roomId]/admin'))
              .catch(() => undefined)
          }}
          value={name}
          disabled={inProgress}
        />
        <div className="mt-8">
          {/* Sent before the page is ready, the form would reload it. A
              disabled first submit button also stops the Enter key. */}
          {!ready && <button disabled hidden type="submit" />}
          <Button
            aria-label={t('index:create-room.field-submit')}
            className="w-full"
            color="green"
            disabled={inProgress}
            type={ready ? 'submit' : 'button'}
            id="create-room"
            iconLeft={<PlusIcon />}
          >
            {t('index:create-room.field-submit')}
          </Button>
        </div>
      </form>
    </Fragment>
  )
}
