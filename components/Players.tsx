import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import React, { FormEvent, Fragment, useEffect, useRef, useState } from 'react'
import Button from '~/components/Button'
import InputText from '~/components/InputText'
import Message from '~/components/Message'
import NotAdded from '~/components/NotAdded'
import PlayerSearch from '~/components/PlayerSearch'
import { PlusIcon, TrashCanIcon } from '~/components/icons'
import usePendingOperation from '~/hooks/usePendingOperation'
import { Player } from '~/interfaces/models/Player'
import { Room } from '~/interfaces/models/Room'
import ticketsMetadata from '~/public/tickets-metadata.json'
import { searchPlayers } from '~/utils/searchPlayers'

interface Props {
  adding: Player[]
  addPlayer: (room: Room, name: string) => Promise<Player>
  isFormDisabled: boolean
  notAdded: string[]
  onHostRestored?: (host: Player) => void
  onPendingChange?: (pending: boolean) => void
  players: Player[]
  room: Room
  removePlayer: (room: Room, player: Player) => Promise<void>
}

export default function Players({
  adding,
  addPlayer,
  isFormDisabled,
  notAdded,
  onHostRestored,
  onPendingChange,
  players: savedPlayers,
  room,
  removePlayer,
}: Props) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [removeError, setRemoveError] = useState(false)
  const [removed, setRemoved] = useState<{ name: string; wasHost: boolean }>()
  const list = useRef<HTMLDivElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const { pending, run } = usePendingOperation()

  const players = [...savedPlayers, ...adding].sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  const newName = name.trim()
  const isCurrentNameRepeated = players.some(p => p.name === newName)
  const isFull = players.length >= ticketsMetadata.maxPlayers

  const onRemovePlayer = (player: Player) => {
    void run(async () => {
      setRemoveError(false)
      setRemoved(undefined)
      onPendingChange?.(true)
      try {
        await removePlayer(room, player)
        setRemoved({
          name: player.name,
          wasHost: player.id === room.adminId,
        })
      } catch {
        setRemoveError(true)
      } finally {
        onPendingChange?.(false)
      }
    })
  }

  // The button that had the focus left with the person.
  useEffect(() => {
    if (removed) undoButton.current?.focus({ preventScroll: true })
  }, [removed])

  const onUndo = async () => {
    if (!removed) return
    const hasHost = savedPlayers.some(player => player.id === room.adminId)

    setRemoved(undefined)
    list.current?.focus({ preventScroll: true })
    try {
      const player = await addPlayer(room, removed.name)
      if (removed.wasHost && !hasHost) onHostRestored?.(player)
    } catch {
      // The form already names whoever could not be added.
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setRemoved(undefined)

    // The field stays free, so the next person can be added right away.
    addPlayer(room, newName).catch(() => {
      setName(current => current || newName)
    })

    setName('')
    // The filter could hide the person who was just added.
    setSearch('')
  }

  const matches = searchPlayers(players, search)
  // Someone else may have taken the name or the last place meanwhile.
  const canUndo =
    !!removed && !isFull && !players.some(p => p.name === removed.name)
  const undoPosition = matches.filter(
    ({ player }) => removed && player.name.localeCompare(removed.name) < 0,
  ).length

  const renderUndo = () => (
    <div
      className="cb-list-row cb-undo-row border-b-2 border-gray-300 flex items-center justify-between px-4 py-2"
      key="undo"
    >
      <p className="cb-player-name" id="removed-player">
        {t('admin:players.removed', { name: removed?.name })}
      </p>
      <button
        aria-describedby="removed-player"
        className="cb-text-button"
        disabled={isFormDisabled}
        id="undo-remove-player"
        onClick={onUndo}
        ref={undoButton}
        type="button"
      >
        {t('admin:players.undo-remove')}
      </button>
    </div>
  )

  return (
    <div className="mt-8">
      <NotAdded names={notAdded} />
      {removeError && (
        <div role="alert" className="mb-4">
          <Message type="error">{t('admin:players.remove-error')}</Message>
        </div>
      )}
      <p className="flex items-center">
        <span className="mr-1">{t('admin:players.title')}</span>
        <span className={classnames([isFull && 'text-red-600'])}>
          {t('admin:players.amount', {
            amount: players.length,
            max: ticketsMetadata.maxPlayers,
          })}
        </span>
      </p>
      <form onSubmit={onSubmit}>
        <fieldset
          className="min-w-0"
          disabled={isFull || isFormDisabled || pending}
        >
          <div className="flex items-end">
            <div className="cb-player-field flex-auto">
              <InputText
                id="name"
                label={t('admin:players.field-name')}
                onChange={setName}
                value={name}
              />
            </div>
            <div className="mb-4 ml-4">
              <Button
                id="add-player"
                aria-label={t('admin:players.add-player')}
                className="w-full"
                color="green"
                type="submit"
                disabled={!newName || isCurrentNameRepeated}
                iconLeft={<PlusIcon />}
              />
            </div>
          </div>
        </fieldset>
      </form>
      {!!players.length && (
        <PlayerSearch
          onChange={setSearch}
          results={matches.length}
          value={search}
        />
      )}
      {(!!players.length || canUndo) && (
        <div
          aria-label={t('admin:players.title')}
          className="cb-list border-gray-300 border-t-2 mt-4 -mx-4"
          id="players-list"
          ref={list}
          role="group"
          tabIndex={-1}
        >
          {matches.map(({ player, index }, position) => (
            <Fragment key={player.id}>
              {canUndo && position === undoPosition && renderUndo()}
              <div
                className={classnames([
                  'cb-list-row cb-player-row',
                  'border-b-2 border-gray-300 flex items-center justify-between px-4 py-2',
                  player.id === room.adminId && 'cb-player-row--host',
                ])}
              >
                <div className="cb-player-details flex flex-auto items-center">
                  <p className="cb-player-name">{player.name}</p>
                  {player.id === room.adminId && (
                    <span className="cb-badge border-2 font-medium ml-4 px-2 py-1 text-xs">
                      {t('admin:players.admin')}
                    </span>
                  )}
                  {adding.includes(player) && (
                    <span className="cb-player-saving italic ml-4 text-gray-800 text-sm">
                      {t('admin:players.saving')}
                    </span>
                  )}
                </div>
                <div className="cb-player-actions">
                  <Button
                    aria-label={t('admin:players.remove-player', {
                      name: player.name,
                    })}
                    color="red"
                    id={`remove-player-${index + 1}`}
                    onClick={() => onRemovePlayer(player)}
                    disabled={
                      isFormDisabled || pending || adding.includes(player)
                    }
                    iconLeft={<TrashCanIcon />}
                  />
                </div>
              </div>
            </Fragment>
          ))}
          {canUndo && undoPosition === matches.length && renderUndo()}
        </div>
      )}
    </div>
  )
}
