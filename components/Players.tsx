import useTranslation from 'next-translate/useTranslation'
import { FormEvent, useRef, useState } from 'react'
import Button from '~/components/Button'
import Heading from '~/components/Heading'
import InputText from '~/components/InputText'
import Message from '~/components/Message'
import NotAdded from '~/components/NotAdded'
import PersonRow from '~/components/PersonRow'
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
  /** What the list still needs, said by the name field. */
  error?: string
  isFormDisabled: boolean
  notAdded: string[]
  onPendingChange?: (pending: boolean) => void
  players: Player[]
  room: Room
  removePlayer: (room: Room, player: Player) => Promise<void>
}

/** In milliseconds. Longer than keyboards wait before repeating a held key. */
const SAME_ACTION = 1000

export default function Players({
  adding,
  addPlayer,
  error,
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
  const lastAdd = useRef(0)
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
    // A double click or a held Enter arrives again with the field already empty.
    const isRepeat = !name && Date.now() - lastAdd.current < SAME_ACTION
    if (isRepeat || !nameError) lastAdd.current = Date.now()
    if (isRepeat) return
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
    setNameRejected(false)
    // The filter could hide the person who was just added.
    setSearch('')
    // The add button would keep the focus, and a phone would close its keyboard.
    nameField.current?.focus()
  }

  const matches = searchPlayers(players, search)

  return (
    <div>
      <NotAdded names={notAdded} />
      {removeError && (
        <div role="alert" className="mb-4">
          <Message type="error">{t('admin:players.remove-error')}</Message>
        </div>
      )}
      {/* A new node, or a slow browser translator could put back an earlier
          amount. */}
      <Heading key={players.length} type="h3">
        {t('roomId:people', { count: players.length })}
      </Heading>
      {isFull && (
        <p className="cb-field-error mt-2 text-sm">
          {t('admin:players.full', { max: ticketsMetadata.maxPlayers })}
        </p>
      )}
      <form onSubmit={onSubmit}>
        <fieldset
          className="min-w-0"
          disabled={isFull || isFormDisabled || pending}
        >
          <div className="flex items-start">
            <div className="cb-player-field flex-auto">
              <InputText
                error={nameRejected ? nameError : name ? undefined : error}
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
        <div className="cb-list border-t-2 mt-4" id="players-list">
          {matches.map(({ player, index }) => (
            <PersonRow
              action={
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
              }
              isHost={player.id === room.adminId}
              key={player.id}
              name={player.name}
            >
              {adding.includes(player) && (
                <span className="cb-player-saving text-gray-800 text-sm">
                  {t('admin:players.saving')}
                </span>
              )}
            </PersonRow>
          ))}
        </div>
      )}
    </div>
  )
}
