import { useEffect, useState } from 'react'
import AnnouncePrize from '~/components/AnnouncePrize'
import Attention from '~/components/Attention'
import Balls from '~/components/Balls'
import Box from '~/components/Box'
import Button from '~/components/Button'
import CloseToWinning from '~/components/CloseToWinning'
import { ArrowRotateLeftIcon, MegaphoneIcon } from '~/components/icons'
import PeopleScroll from '~/components/PeopleScroll'
import PrizeClaims from '~/components/PrizeClaims'
import PrizeNotices from '~/components/PrizeNotices'
import usePlayers from '~/hooks/usePlayers'
import useRoom from '~/hooks/useRoom'
import { Prize, Room } from '~/interfaces/models/Room'
import { Candidate, getPrizes } from '~/utils/prizes'
import {
  CALLED,
  CALLED_FOR_BINGO,
  CALLED_FOR_LINE,
  CALLED_FOR_MANY,
  playersData,
  won,
} from './fixtures'
import { Choice, Control, Group, Specimen, State } from './frame'
import css from './KitchenSink.module.css'
import World from './World'

interface Moment {
  called: number[]
  prizes: Prize[]
}

const LINE = {
  called: CALLED_FOR_LINE,
  prizes: [won('line', 2, CALLED_FOR_LINE)],
}
const SHARED_LINE = {
  called: CALLED_FOR_MANY,
  prizes: [2, 3, 6].map(person => won('line', person, CALLED_FOR_MANY)),
}
const BINGO = {
  called: CALLED_FOR_BINGO,
  prizes: [won('bingo', 2, CALLED_FOR_BINGO)],
}

const claimStates = {
  failed: { called: CALLED_FOR_LINE, prizes: [] },
  mine: {
    called: CALLED_FOR_LINE,
    prizes: [won('line', 1, CALLED_FOR_LINE)],
  },
  notYet: { called: CALLED, prizes: [] },
  over: BINGO,
  ready: { called: CALLED_FOR_LINE, prizes: [] },
  shared: LINE,
}

const unreachable = ({
  get: () => Promise.reject(new Error('unreachable')),
} as unknown) as Room['ref']

/** As the game screen does: the prizes come from the room. */
function Claims({ failed }: { failed: boolean }) {
  const { room } = useRoom()
  const { players } = usePlayers()
  if (!room) return null

  return (
    <PrizeClaims
      player={players[0]}
      prizes={getPrizes(room, room.selectedNumbers)}
      revealed={room.selectedNumbers}
      room={failed ? { ...room, ref: unreachable } : room}
    />
  )
}

function ClaimsSpecimen() {
  const [state, setState] = useState<keyof typeof claimStates>('ready')
  const { called, prizes } = claimStates[state]

  return (
    <Specimen
      controls={
        <Choice
          label="Estado de los botones"
          onChange={setState}
          options={[
            ['ready', 'Línea lista'],
            ['notYet', 'Todavía no'],
            ['mine', 'Ya la cantaste'],
            ['shared', 'La cantó otra persona'],
            ['over', 'Terminó'],
            ['failed', 'No se puede comprobar'],
          ]}
          value={state}
        />
      }
      name="PrizeClaims"
      note="Lo ve cada persona. Los botones no dicen si el cartón está completo: tócalos."
      path="components/PrizeClaims.tsx"
    >
      <World key={state} room={{ prizes, selectedNumbers: called }}>
        <Claims failed={state === 'failed'} />
      </World>
    </Specimen>
  )
}

const notices: Record<string, { after: Moment; before: Moment }> = {
  Línea: { after: LINE, before: { ...LINE, prizes: [] } },
  'Línea compartida': {
    after: SHARED_LINE,
    before: { ...SHARED_LINE, prizes: [] },
  },
  Bingo: { after: BINGO, before: { ...BINGO, prizes: [] } },
  'Se quitó un número': {
    after: {
      called: LINE.called.filter(n => n !== LINE.prizes[0].numbers[0]),
      prizes: [],
    },
    before: LINE,
  },
  '¿Otra partida?': { after: BINGO, before: BINGO },
}

/** The app only tells what changes, so each notice needs a moment before. */
function Notice({ name }: { name: string }) {
  const { room } = useRoom()
  const { after, before } = notices[name]
  const [moment, setMoment] = useState(before)

  useEffect(() => {
    const timer = window.setTimeout(() => setMoment(after), 50)
    return () => window.clearTimeout(timer)
  }, [])

  return room ? (
    <PrizeNotices
      isAdmin={name !== '¿Otra partida?'}
      prizes={moment.prizes}
      revealed={moment.called}
      room={room}
    />
  ) : null
}

function NoticesSpecimen() {
  const [shown, setShown] = useState({ name: '', turn: 0 })

  return (
    <Specimen
      controls={Object.keys(notices).map(name => (
        <Control
          key={name}
          onClick={() => setShown(({ turn }) => ({ name, turn: turn + 1 }))}
        >
          {name}
        </Control>
      ))}
      name="PrizeNotices"
      note="Lo ve toda la sala, con confeti si alguien gana. «¿Otra partida?» lo ve quien juega y queda hasta que lo cierren."
      path="components/PrizeNotices.tsx"
    >
      <p>Elige uno para verlo en su lugar.</p>
      {shown.name && <Notice key={shown.turn} name={shown.name} />}
    </Specimen>
  )
}

const nearStates = {
  line: { called: CALLED_FOR_LINE, prizes: [] },
  many: { called: CALLED_FOR_MANY, prizes: [] },
  nobody: { called: [], prizes: [] },
  over: BINGO,
  won: LINE,
}

function Near() {
  const { room } = useRoom()
  if (!room) return null

  return (
    <CloseToWinning
      prizes={getPrizes(room, room.selectedNumbers)}
      revealed={room.selectedNumbers}
      room={room}
    />
  )
}

function NearSpecimen() {
  const [state, setState] = useState<keyof typeof nearStates>('line')
  const { called, prizes } = nearStates[state]

  return (
    <Specimen
      controls={
        <Choice
          label="Momento de la partida"
          onChange={setState}
          options={[
            ['nobody', 'Nadie cerca'],
            ['line', 'Línea para anunciar'],
            ['many', 'Muchas personas'],
            ['won', 'Línea cantada'],
            ['over', 'Bingo cantado'],
          ]}
          value={state}
        />
      }
      name="CloseToWinning"
      note="Solo lo ve quien dirige."
      path="components/CloseToWinning.tsx"
    >
      <World key={state} room={{ prizes, selectedNumbers: called }}>
        <Near />
      </World>
    </Specimen>
  )
}

const candidate = (person: number, completedWith: number): Candidate => ({
  completedWith,
  id: `persona-${person}`,
  name: playersData[person - 1].name,
  numbers: won('line', person, CALLED_FOR_MANY).numbers,
})

const announcements: Record<string, Candidate[]> = {
  'Una persona': [candidate(2, 25)],
  Empate: [candidate(2, 25), candidate(6, 25)],
  'Muchas personas': [1, 2, 3, 4, 6, 7, 8].map((person, index) =>
    candidate(person, index < 3 ? 71 : 25),
  ),
}

function AnnounceSpecimen() {
  const { room } = useRoom()
  const [open, setOpen] = useState('')

  return (
    <Specimen
      controls={Object.keys(announcements).map(name => (
        <Control key={name} onClick={() => setOpen(name)}>
          {name}
        </Control>
      ))}
      name="AnnouncePrize"
      note="Lo abre «Anunciar línea» o «Anunciar bingo»."
      path="components/AnnouncePrize.tsx"
    >
      <p>Elige una para abrir la ventana.</p>
      {open && room && (
        <AnnouncePrize
          candidates={announcements[open]}
          hasWinners={false}
          onClose={() => setOpen('')}
          room={room}
          seen={CALLED_FOR_MANY}
          type="line"
        />
      )}
    </Specimen>
  )
}

function AttentionSpecimen() {
  const [turn, setTurn] = useState(0)
  const icon = <MegaphoneIcon className="cb-attention-icon" key={turn} />

  return (
    <Specimen
      controls={
        <Control onClick={() => setTurn(turn + 1)}>Repetir el primero</Control>
      }
      name="Attention"
      note="Marca el botón que más importa en ese momento."
      path="components/Attention.tsx"
    >
      <div className={css.compare}>
        <State name="Unos segundos">
          <Attention active turn={turn}>
            <Button className="w-full" iconLeft={icon} id="ks-attention">
              Anunciar línea
            </Button>
          </Attention>
        </State>
        <State name="Sin fin">
          <Attention active lasting>
            <Button
              className="w-full"
              color="green"
              iconLeft={<ArrowRotateLeftIcon />}
              id="ks-attention-lasting"
            >
              Jugar otra partida
            </Button>
          </Attention>
        </State>
      </div>
    </Specimen>
  )
}

export function Prizes() {
  return (
    <Group id="premios" title="Cantar línea y bingo">
      <ClaimsSpecimen />
      <NearSpecimen />
      <NoticesSpecimen />
      <AnnounceSpecimen />
      <AttentionSpecimen />
      <Specimen
        name="PeopleScroll"
        note="Desde seis personas, la sexta asoma por la mitad."
        path="components/PeopleScroll.tsx"
      >
        <PeopleScroll count={playersData.length} label="Personas">
          <ul className="cb-near-people">
            {playersData.map(({ id, name }) => (
              <li data-person key={id}>
                {name}
              </li>
            ))}
          </ul>
        </PeopleScroll>
      </Specimen>
      <Specimen name="Balls" path="components/Balls.tsx">
        <Box>
          <Balls numbers={CALLED} />
        </Box>
      </Specimen>
    </Group>
  )
}
