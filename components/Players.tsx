import classnames from 'classnames'
import useTranslation from 'next-translate/useTranslation'
import { FormEvent, useRef, useState } from 'react'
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
  addPlayer: (room: Room, name: string) => Promise<void>
  isFormDisabled: boolean
  notAdded: string[]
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
  onPendingChange,
  players: savedPlayers,
  room,
  removePlayer,
}: Props) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [nameRejected, setNameRejected] = useState(false)
  const nameField = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [removeError, setRemoveError] = useState(false)
  const { pending, run } = usePendingOperation()

  const players = [...savedPlayers, ...adding].sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  const newName = name.trim()
  const isCurrentNameRepeated = players.some(p => p.name === newName)
  const nameError = !newName
    ? t('admin:players.name-missing')
    : isCurrentNameRepeated
    ? t('admin:players.name-repeated')
    : undefined
  const isFull = players.length >= ticketsMetadata.maxPlayers

  const onRemovePlayer = (player: Player) => {
    void run(async () => {
      setRemoveError(false)
      onPendingChange?.(true)
      try {
        await removePlayer(room, player)
      } catch {
        setRemoveError(true)
      } finally {
        onPendingChange?.(false)
      }
    })
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (nameError) {
      setNameRejected(true)
      nameField.current?.focus()
      return
    }

    // The field stays free, so the next person can be added right away.
    addPlayer(room, newName).catch(() => {
      setName(current => current || newName)
    })

    setName('')
    // The filter could hide the person who was just added.
    setSearch('')
  }

  const matches = searchPlayers(players, search)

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
        <span className={classnames([isFull && 'cb-player-count--full'])}>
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
          <div className="flex items-start">
            <div className="cb-player-field flex-auto">
              <InputText
                error={nameRejected ? nameError : undefined}
                id="name"
                inputRef={nameField}
                label={t('admin:players.field-name')}
                onChange={value => {
                  setNameRejected(false)
                  setName(value)
                }}
                value={name}
              />
            </div>
            <div className="cb-player-add mb-4 ml-4">
              <Button
                id="add-player"
                aria-label={t('admin:players.add-player')}
                className="w-full"
                color="green"
                // The second click of a double click would find the field empty.
                onClick={event => event.detail > 1 && event.preventDefault()}
                type="submit"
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
      {!!players.length && (
        <div
          className="cb-list border-gray-300 border-t-2 mt-4"
          id="players-list"
        >
          {matches.map(({ player, index }) => (
            <div
              key={player.id}
              className={classnames([
                'cb-list-row cb-player-row',
                'border-b-2 border-gray-300 flex items-center justify-between px-4 py-2',
                player.id === room.adminId && 'cb-player-row--host',
              ])}
            >
              <div className="cb-player-details flex flex-auto items-center">
                <p className="cb-player-name">{player.name}</p>
                {player.id === room.adminId && (
                  <span className="cb-badge border-2 font-medium px-2 py-1 text-sm">
                    {t('admin:players.admin')}
                  </span>
                )}
                {adding.includes(player) && (
                  <span className="cb-player-saving text-gray-800 text-sm">
                    {t('admin:players.saving')}
                  </span>
                )}
              </div>
              <div className="cb-player-actions">
                <Button
                  aria-label={t('admin:players.remove-player', {
                    name: player.name,
                  })}
                  color="quiet"
                  id={`remove-player-${index + 1}`}
                  onClick={() => onRemovePlayer(player)}
                  disabled={
                    isFormDisabled || pending || adding.includes(player)
                  }
                  iconLeft={<TrashCanIcon />}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
