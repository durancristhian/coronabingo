import { ReactNode, useEffect, useState } from 'react'
import Anchor from '~/components/Anchor'
import BackgroundCells from '~/components/BackgroundCells'
import Badge from '~/components/Badge'
import { Ball } from '~/components/Balls'
import Band from '~/components/Band'
import Banner from '~/components/Banner'
import BingoCage from '~/components/BingoCage'
import Box from '~/components/Box'
import { TelegramIcon, WhatsAppIcon } from '~/components/BrandIcons'
import Button from '~/components/Button'
import ButtonLink from '~/components/ButtonLink'
import Cells from '~/components/Cells'
import Checkbox from '~/components/Checkbox'
import CloseButton from '~/components/CloseButton'
import ConfettiButton from '~/components/ConfettiButton'
import Copy from '~/components/Copy'
import DownloadSpreadsheet from '~/components/DownloadSpreadsheet'
import LoadError from '~/components/Error'
import Faq from '~/components/Faq'
import Feedback from '~/components/Feedback'
import Footer from '~/components/Footer'
import Header from '~/components/Header'
import HomeLink from '~/components/HomeLink'
import Heading from '~/components/Heading'
import {
  ArrowRotateLeftIcon,
  ArrowsCycleIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  GearIcon,
  PlayCircleIcon,
  PlayIcon,
  PlusIcon,
  SquaresStackedIcon,
  TrashCanIcon,
  TrayArrowDownIcon,
} from '~/components/icons'
import InputText from '~/components/InputText'
import LastNumbers from '~/components/LastNumbers'
import Message from '~/components/Message'
import Modal from '~/components/Modal'
import NotAdded from '~/components/NotAdded'
import OptionButton from '~/components/OptionButton'
import Pato from '~/components/Pato'
import PersonRow from '~/components/PersonRow'
import PlayerSearch from '~/components/PlayerSearch'
import Replay from '~/components/Replay'
import RoomCode from '~/components/RoomCode'
import RoomCodeCell from '~/components/RoomCodeCell'
import RoundedButton from '~/components/RoundedButton'
import Select from '~/components/Select'
import SelectedNumbers from '~/components/SelectedNumbers'
import Sounds from '~/components/Sounds'
import TutorialVideo from '~/components/TutorialVideo'
import { BackgroundCellContext } from '~/contexts/BackgroundCell'
import useBingoCage from '~/hooks/useBingoCage'
import usePlayers from '~/hooks/usePlayers'
import useRoom from '~/hooks/useRoom'
import useToast from '~/hooks/useToast'
import { Cell } from '~/interfaces/contexts/BackgroundCell'
import { Room } from '~/interfaces/models/Room'
import tickets from '~/public/tickets-v2.json'
import { BACKGROUND_CELL_VALUES } from '~/utils/backgroundCatalog'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import { markWriting, setFeedback } from '~/utils/feedbackStore'
import { rememberPreparedRoom } from '~/utils/preparedRooms'
import { CALLED, LONG_NAME, playersData } from './fixtures'
import { Choice, Control, Group, Section, Specimen, State } from './frame'
import css from './KitchenSink.module.css'
import { Prizes } from './prizes'
import World from './World'

const nothing = () => undefined

/** For components that ask for the room instead of reading it. */
function WithRoom({ children }: { children: (room: Room) => ReactNode }) {
  const { room } = useRoom()
  return <>{room && children(room)}</>
}

function Buttons() {
  return (
    <Group id="botones" title="Botones y links">
      <Specimen name="Button" path="components/Button.tsx" wide>
        <div className={css.compare}>
          {([
            ['green', 'Verde: avanza', 'Crear sala', <PlusIcon key="i" />],
            ['yellow', 'Amarillo: acompaña', 'Opciones', <GearIcon key="i" />],
            [
              'red',
              'Rojo: borra',
              'Reiniciar partida',
              <ArrowRotateLeftIcon key="i" />,
            ],
            ['quiet', 'Sin caja: quitar', 'Quitar', <TrashCanIcon key="i" />],
          ] as const).map(([color, name, text, icon]) => (
            <State key={color} name={name}>
              <div className={css.row}>
                <Button color={color} iconLeft={icon} id={`ks-${color}`}>
                  {text}
                </Button>
                <Button
                  color={color}
                  disabled
                  iconLeft={icon}
                  id={`ks-${color}-disabled`}
                >
                  No disponible
                </Button>
                <Button
                  aria-disabled
                  color={color}
                  iconLeft={icon}
                  id={`ks-${color}-waiting`}
                >
                  Esperando
                </Button>
                <Button
                  aria-label={text}
                  color={color}
                  iconLeft={icon}
                  id={`ks-${color}-icon`}
                />
              </div>
            </State>
          ))}
          <State name="Dos íconos, ancho completo">
            <Button
              className="w-full"
              color="green"
              iconLeft={<ChevronsRightIcon />}
              iconRight={<ChevronsLeftIcon />}
              id="ks-two-icons"
            >
              Próximo número
            </Button>
          </State>
          <State name="Texto muy largo">
            <Button iconLeft={<PlayIcon />} id="ks-long" className="w-full">
              Jugar otra partida con {LONG_NAME} y todas las demás personas
            </Button>
          </State>
        </div>
      </Specimen>
      <Specimen name="ButtonLink" path="components/ButtonLink.tsx">
        <div className={css.row}>
          <ButtonLink
            color="yellow"
            href="#botones"
            iconLeft={<TrayArrowDownIcon />}
          >
            12 cartones (3 hojas)
          </ButtonLink>
          <ButtonLink
            className="w-full"
            color="yellow"
            href="#botones"
            iconLeft={<TrayArrowDownIcon />}
          >
            Ancho completo, con un texto tan largo que ocupa más de una línea
          </ButtonLink>
        </div>
      </Specimen>
      <Specimen name="HomeLink" path="components/HomeLink.tsx">
        <HomeLink />
      </Specimen>
      <Specimen name="OptionButton" path="components/OptionButton.tsx">
        <div className={css.row}>
          <OptionButton
            color="yellow"
            Icon={GearIcon}
            id="ks-option-yellow"
            label="Amarillo"
            onClick={nothing}
          />
          <OptionButton
            color="green"
            Icon={ArrowRotateLeftIcon}
            id="ks-option-green"
            label="Verde"
            onClick={nothing}
          />
          <OptionButton
            color="red"
            Icon={ArrowRotateLeftIcon}
            id="ks-option-red"
            label="Rojo"
            onClick={nothing}
          />
        </div>
      </Specimen>
      <Specimen name="RoundedButton" path="components/RoundedButton.tsx">
        <div className={css.row}>
          <RoundedButton
            Icon={SquaresStackedIcon}
            color="yellow"
            id="ks-rounded-copy"
            label="Copiar"
          />
          <RoundedButton
            Icon={WhatsAppIcon}
            color="whatsapp"
            id="ks-rounded-whatsapp"
            label="WhatsApp"
          />
          <RoundedButton
            Icon={TelegramIcon}
            color="telegram"
            id="ks-rounded-telegram"
            label="Telegram"
          />
        </div>
      </Specimen>
      <Specimen name="CloseButton" path="components/CloseButton.tsx">
        <div className={css.compare}>
          <State name="Sin caja: avisos y búsqueda">
            <CloseButton label="Cerrar" />
          </State>
          <State name="Con caja: ventanas, donde es el único control">
            <CloseButton boxed label="Cerrar" />
          </State>
        </div>
      </Specimen>
      <Specimen name="Anchor" path="components/Anchor.tsx">
        <Anchor href="https://es.wikipedia.org/wiki/Bingo" id="ks-anchor">
          Qué es el bingo
        </Anchor>
      </Specimen>
      <Specimen
        inline
        name="Link a una página propia"
        path="pages/index.tsx, components/TrustPage.tsx"
      >
        <a className="cb-text-link font-medium underline" href="#botones">
          Cartones para imprimir
        </a>
      </Specimen>
    </Group>
  )
}

const searches = [
  ['', 'Vacío'],
  ['juan', 'Con resultados'],
  ['zzz', 'Sin resultados'],
] as const

function Search() {
  const [value, setValue] = useState('juan')

  return (
    <Specimen
      controls={
        <Choice
          label="Estado de la búsqueda"
          onChange={setValue}
          options={searches}
          value={value}
        />
      }
      name="PlayerSearch"
      path="components/PlayerSearch.tsx"
    >
      <PlayerSearch
        onChange={setValue}
        results={value === 'zzz' ? 0 : 1}
        value={value}
      />
    </Specimen>
  )
}

function Fields() {
  const [name, setName] = useState('Bingo de fin de año')
  const [host, setHost] = useState('persona-5')
  const [checked, setChecked] = useState(true)
  const [error, setError] = useState('')

  return (
    <Group id="campos" title="Campos">
      <Specimen name="InputText" path="components/InputText.tsx">
        <InputText
          hint="Puedes cambiarlo cuando quieras."
          id="ks-input"
          label="Con ayuda"
          onChange={setName}
          value={name}
        />
        <InputText
          error={error ? undefined : 'Escribe un nombre para la sala.'}
          id="ks-input-error"
          label="Con error"
          onChange={setError}
          value={error}
        />
        <InputText
          id="ks-input-readonly"
          label="Solo lectura, con texto largo"
          readonly
          value="https://coronabingo.com.ar/room/8dKq2mZxVbN4tLrPcW0a/3fHjYs6TgUeRnQ1oAiXk"
        />
        <InputText
          disabled
          id="ks-input-disabled"
          label="No disponible"
          value="Bingo de fin de año"
        />
      </Specimen>
      <Specimen name="Select" path="components/Select.tsx">
        <div>
          <Select
            hint="Elige quién va a sacar o marcar los números."
            id="ks-select"
            label="Con ayuda"
            onChange={setHost}
            options={playersData}
            value={host}
          />
        </div>
        <div className="mt-4">
          <Select
            id="ks-select-empty"
            label="Sin elegir"
            options={playersData}
            value=""
          />
        </div>
        <div className="mt-4">
          <Select
            id="ks-select-long"
            label="Texto largo"
            options={playersData}
            value="persona-6"
          />
        </div>
        <div className="mt-4">
          <Select
            disabled
            id="ks-select-disabled"
            label="No disponible"
            options={playersData}
            value="persona-5"
          />
        </div>
      </Specimen>
      <Specimen name="Checkbox" path="components/Checkbox.tsx">
        <Checkbox
          hint="Desmarca esta opción si van a usar un bolillero físico."
          id="ks-checkbox"
          label="Usar bolillero online"
          onChange={setChecked}
          value={checked}
        />
        <Checkbox
          id="ks-checkbox-off"
          label="Sin marcar"
          onChange={nothing}
          value={false}
        />
        <Checkbox
          badge="Nuevo"
          id="ks-checkbox-badge"
          label="Cantar línea y bingo con un botón"
          onChange={nothing}
          value
        />
        <Checkbox
          disabled
          id="ks-checkbox-disabled"
          label="No disponible"
          onChange={nothing}
          value
        />
        <Checkbox
          disabled
          id="ks-checkbox-disabled-off"
          label="No disponible, sin marcar"
          onChange={nothing}
          value={false}
        />
        <Checkbox
          badge="Nuevo"
          disabled
          id="ks-checkbox-disabled-badge"
          label="No disponible, con etiqueta"
          onChange={nothing}
          value
        />
        <div className="mt-4">
          <Checkbox
            badge="Nuevo"
            hint="Cada persona avisa desde su pantalla, y el juego revisa sus cartones."
            id="ks-checkbox-help-badge"
            label="Con etiqueta y ayuda"
            onChange={nothing}
            value
          />
        </div>
        <div className="mt-4">
          <Checkbox
            disabled
            hint="La ayuda empieza donde empieza el texto de la casilla."
            id="ks-checkbox-help-disabled"
            label="No disponible, con ayuda y un texto largo que ocupa más de una línea en el teléfono"
            onChange={nothing}
            value
          />
        </div>
      </Specimen>
      <Search />
    </Group>
  )
}

function ToastTriggers() {
  const { createClosableToast, createToast } = useToast()

  return (
    <>
      <Control
        onClick={() => createToast('common:copied', 'information', 2000)}
      >
        Información, 2 s
      </Control>
      <Control onClick={() => createToast('admin:success', 'success', 2000)}>
        Éxito, 2 s
      </Control>
      <Control onClick={() => createToast('admin:error', 'error')}>
        Error, 10 s
      </Control>
      <Control onClick={() => createClosableToast('playerId:no-connection')}>
        Con cierre
      </Control>
    </>
  )
}

function Messages() {
  return (
    <Group id="mensajes" title="Mensajes y estados">
      <Specimen name="Message" path="components/Message.tsx" wide>
        <div className={css.compare}>
          <State name="Información">
            <Message type="information">Preparando sala...</Message>
          </State>
          <State name="Éxito">
            <Message type="success">Sala lista para jugar.</Message>
          </State>
          <State name="Error">
            <Message type="error">No pudimos quitar a la persona.</Message>
          </State>
          <State name="Con acciones, como el tutorial que no carga">
            <Message
              actions={
                <>
                  <Button iconLeft={<ArrowsCycleIcon />} id="ks-message-retry">
                    Reintentar
                  </Button>
                  <ButtonLink
                    color="yellow"
                    href="#mensajes"
                    iconLeft={<PlayCircleIcon />}
                  >
                    Abrir video
                  </ButtonLink>
                </>
              }
              type="error"
            >
              No pudimos cargar el tutorial.
            </Message>
          </State>
          <State name="Premio">
            <Message type="prize">¡Lucía cantó línea!</Message>
          </State>
          <State name="Con cierre">
            <Message closeLabel="Cerrar" onClose={nothing} type="information">
              Sin conexión. Puede que falten números que ya salieron.
            </Message>
          </State>
        </div>
      </Specimen>
      <Specimen
        controls={<ToastTriggers />}
        name="Avisos"
        note="El mismo Message, abajo a la izquierda."
        path="hooks/useToast.tsx, components/Toasts.tsx"
      >
        <p>Elige uno para verlo en su lugar.</p>
      </Specimen>
      <Specimen name="NotAdded" path="components/NotAdded.tsx">
        <NotAdded names={['Tío Cacho', LONG_NAME]} />
      </Specimen>
      <Specimen name="Error" path="components/Error.tsx">
        <LoadError />
      </Specimen>
      <Specimen name="Banner" path="components/Banner.tsx">
        <Banner>Staging v1.23.1</Banner>
      </Specimen>
    </Group>
  )
}

const feedbackStates = [
  ['idle', 'Normal'],
  ['sending', 'Enviando'],
  ['sent', 'Enviado'],
  ['error', 'Error'],
  ['started', 'Empezó la partida'],
] as const

function FeedbackSpecimen() {
  const [state, setState] = useState<typeof feedbackStates[number][0]>('idle')
  const text = 'Me gustaría elegir el color de mi cartón.'

  return (
    <Specimen
      controls={
        <Choice<typeof state>
          label="Estado del comentario"
          onChange={next => {
            setFeedback({
              status: next === 'started' ? 'idle' : next,
              text: ['idle', 'sent'].includes(next) ? '' : text,
            })
            markWriting(next === 'started' ? 'sala-de-prueba' : undefined)
            setState(next)
          }}
          options={feedbackStates}
          value={state}
        />
      }
      name="Feedback"
      note="Al enviar no sale nada de este navegador."
      path="components/Feedback.tsx"
      wide
    >
      <Feedback key={state} />
    </Specimen>
  )
}

function ModalSpecimen() {
  const [open, setOpen] = useState<'' | 'normal' | 'wide'>('')

  return (
    <Specimen
      controls={
        <>
          <Control onClick={() => setOpen('normal')}>Abrir la normal</Control>
          <Control onClick={() => setOpen('wide')}>Abrir la ancha</Control>
        </>
      }
      name="Modal"
      path="components/Modal.tsx"
    >
      <p>La normal mide hasta 480 px y la ancha, del tutorial, hasta 1024.</p>
      <Modal
        className={open === 'wide' ? 'modal wide' : 'modal'}
        contentLabel="¿Quitar el 47?"
        isOpen={!!open}
        onRequestClose={() => setOpen('')}
        title="¿Quitar el 47?"
      >
        {Array.from({ length: open === 'wide' ? 1 : 12 }, (_, index) => (
          <p className="mb-4" key={index}>
            Dejará de estar entre los números que salieron, para todos en la
            sala.
          </p>
        ))}
        <Button
          color="red"
          iconLeft={<TrashCanIcon />}
          id="ks-modal-action"
          onClick={() => setOpen('')}
        >
          Quitar el 47
        </Button>
      </Modal>
    </Specimen>
  )
}

function Surfaces() {
  return (
    <Group id="superficies" title="Superficies y navegación">
      <Specimen name="Header" path="components/Header.tsx" wide>
        <Header isHeading={false} />
      </Specimen>
      <Specimen name="Box" path="components/Box.tsx">
        <Box>
          <p>Casi todo el contenido de la app va en una caja como esta.</p>
        </Box>
      </Specimen>
      <ModalSpecimen />
      <Specimen name="Badge" path="components/Badge.tsx">
        <Badge>Dirige el juego</Badge>
      </Specimen>
      <Specimen
        name="PersonRow"
        note="Dentro de una cb-list. La acción y lo que acompaña al nombre cambian según la pantalla."
        path="components/PersonRow.tsx"
      >
        <Box>
          <p>El texto de las filas se alinea con este.</p>
          <div className="cb-list border-t-2 mt-4">
            {['Lucía', 'Beto', LONG_NAME].map((name, index) => (
              <PersonRow
                action={
                  <Button
                    aria-label={`Eliminar a ${name}`}
                    color="quiet"
                    iconLeft={<TrashCanIcon />}
                    id={`ks-person-${index}`}
                  />
                }
                isHost={index !== 1}
                key={name}
                name={name}
              >
                {index === 1 && (
                  <span className="text-gray-800 text-sm">Guardando...</span>
                )}
              </PersonRow>
            ))}
          </div>
        </Box>
      </Specimen>
      <Specimen name="Copy" path="components/Copy.tsx">
        <Copy content="https://coronabingo.com.ar/room/sala-de-prueba" />
      </Specimen>
      <Specimen name="Band" path="components/Band.tsx" wide>
        <Band id="ks-band">
          <Heading id="ks-band-title" type="h2">
            Una franja
          </Heading>
          <p>
            Ocupa todo el ancho de la pantalla, debajo del contenido. La usan
            las preguntas y los comentarios.
          </p>
        </Band>
      </Specimen>
      <Specimen name="Faq" path="components/Faq.tsx" wide>
        <Faq
          questions={[
            {
              answer: 'No. Coronabingo es gratis y no pide registrarse.',
              id: 'free',
              question: '¿Hay que pagar?',
            },
            {
              answer: 'Hasta 720 personas por sala, con dos cartones cada una.',
              id: 'people',
              question:
                '¿Cuántas personas pueden jugar en una misma sala si somos una familia muy grande repartida por varios países?',
            },
          ]}
          title="Preguntas frecuentes"
        />
      </Specimen>
      <FeedbackSpecimen />
      <Specimen name="Footer" path="components/Footer.tsx" wide>
        <Footer />
      </Specimen>
      <Specimen
        name="TutorialVideo"
        note="En la app va dentro de la ventana ancha."
        path="components/TutorialVideo.tsx"
      >
        <TutorialVideo />
      </Specimen>
    </Group>
  )
}

function Cage({ dream, numbers }: { dream: boolean; numbers: number[] }) {
  const cage = useBingoCage({ called: numbers, dream, onResult: nothing })

  return (
    <Box>
      <BingoCage
        canvasRef={cage.canvasRef}
        failed={cage.failed}
        hideNumbersMeaning={!dream}
        revealed={cage.revealed}
      />
    </Box>
  )
}

function CageSpecimen() {
  const [numbers, setNumbers] = useState(CALLED)
  const draw = () =>
    setNumbers(current => {
      const missing = TICKET_NUMBERS.filter(n => !current.includes(n))
      if (!missing.length) return current
      const next = missing[Math.floor(Math.random() * missing.length)]
      return [next, ...current]
    })

  return (
    <Specimen
      controls={<Control onClick={draw}>Sacar un número</Control>}
      name="BingoCage"
      path="components/BingoCage.tsx"
      wide
    >
      <div className={css.compare}>
        <State name="Con significados">
          <Cage dream numbers={numbers} />
        </State>
        <State name="Sin significados">
          <Cage dream={false} numbers={numbers} />
        </State>
        <State name="Sin números">
          <Cage dream numbers={[]} />
        </State>
        <State name="Cuando el dibujo no funciona">
          <Box>
            <BingoCage
              canvasRef={{ current: null }}
              failed
              hideNumbersMeaning={false}
              revealed={numbers}
            />
          </Box>
        </State>
      </div>
    </Specimen>
  )
}

function CardSpecimen() {
  const [marked, setMarked] = useState([25, 71, 12, 36])
  const toggle = (number: number) =>
    setMarked(all =>
      all.includes(number) ? all.filter(n => n !== number) : [...all, number],
    )

  return (
    <Specimen
      name="Cells y EmptyCell"
      note="El mismo cartón con cada fondo de celdas vacías. El último es un link propio."
      path="components/Cells.tsx, components/EmptyCell.tsx"
      wide
    >
      <div className={css.cards}>
        {[
          ...BACKGROUND_CELL_VALUES.map(({ analyticsKey, type, value }) => ({
            name: analyticsKey as string,
            type,
            value,
          })),
          { name: 'custom_url', type: 'url', value: '/favicon.ico' },
        ].map(({ name, type, value }) => (
          <State key={name} name={name}>
            <BackgroundCellContext.Provider
              value={{
                backgroundCell: { type, value },
                setBackgroundCell: () => true,
              }}
            >
              <div className="cb-ticket-grid border-l-2 flex flex-wrap">
                <Cells
                  onSelectNumber={toggle}
                  selectedNumbers={marked}
                  ticketNumbers={tickets[0]}
                />
              </div>
            </BackgroundCellContext.Provider>
          </State>
        ))}
      </div>
    </Specimen>
  )
}

function BackgroundsSpecimen() {
  const [backgroundCell, setBackgroundCell] = useState<Cell>({
    type: 'color',
    value: 'blue',
  })

  return (
    <Specimen name="BackgroundCells" path="components/BackgroundCells.tsx">
      <BackgroundCellContext.Provider
        value={{
          backgroundCell,
          setBackgroundCell: cell => {
            setBackgroundCell(cell)
            return true
          },
        }}
      >
        <Box>
          <BackgroundCells />
        </Box>
      </BackgroundCellContext.Provider>
    </Specimen>
  )
}

function SpreadsheetSpecimen() {
  const { players } = usePlayers()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    rememberPreparedRoom('sala-de-prueba')
    setReady(true)
  }, [])

  return (
    <WithRoom>
      {room => ready && <DownloadSpreadsheet players={players} room={room} />}
    </WithRoom>
  )
}

function Game() {
  return (
    <Group id="juego" title="Juego">
      <CageSpecimen />
      <Specimen
        name="Ball"
        note="La única bolilla: contorno oscuro y el color de su decena. Los pasos del inicio no son números cantados y eligen su color."
        path="components/Balls.tsx"
      >
        <State name="Chica: números anteriores">
          <div className={css.row}>
            {[7, 12, 25, 36, 47, 50, 66, 71, 83, 90].map(n => (
              <Ball key={n} number={n} />
            ))}
          </div>
        </State>
        <State name="Mediana: pasos del inicio">
          <div className={css.row}>
            <Ball color="var(--cb-yellow)" number={1} size="medium" />
            <Ball color="var(--cb-green)" number={2} size="medium" />
            <Ball color="var(--cb-red)" number={3} size="medium" />
          </div>
        </State>
        <State name="Grande: último número sin bolillero">
          <Ball number={25} size="large" />
        </State>
      </Specimen>
      <Specimen
        name="LastNumbers y Pelotita"
        note="Reemplaza al bolillero cuando no se puede dibujar."
        path="components/LastNumbers.tsx, components/Pelotita.tsx"
      >
        <State name="Con significados">
          <LastNumbers hideNumbersMeaning={false} selectedNumbers={CALLED} />
        </State>
        <State name="Sin números">
          <LastNumbers hideNumbersMeaning selectedNumbers={[]} />
        </State>
      </Specimen>
      <Specimen
        name="SelectedNumbers"
        note="Lo ve quien juega. Con bolillero físico, quien dirige lo toca: está en las escenas."
        path="components/SelectedNumbers.tsx"
      >
        <SelectedNumbers selectedNumbers={CALLED} />
      </Specimen>
      <CardSpecimen />
    </Group>
  )
}

function Tools() {
  return (
    <Group id="herramientas" title="Herramientas de la partida">
      <BackgroundsSpecimen />
      <Specimen name="Pato (sonidos)" path="components/Pato.tsx">
        <World>
          <WithRoom>
            {room => (
              <Box>
                <Pato extraSounds room={room} />
                <Sounds isAdmin room={room} />
              </Box>
            )}
          </WithRoom>
        </World>
      </Specimen>
      <Specimen
        name="ConfettiButton"
        note="Solo para quien dirige con bolillero físico. Aquí solo cambia el botón."
        path="components/ConfettiButton.tsx"
      >
        {([
          ['Apagado', ''],
          ['Encendido', 'confetti'],
        ] as const).map(([name, confettiType]) => (
          <State key={name} name={name}>
            <World room={{ bingoSpinner: false, confettiType }}>
              <WithRoom>{room => <ConfettiButton room={room} />}</WithRoom>
            </World>
          </State>
        ))}
      </Specimen>
      <Specimen name="Replay" path="components/Replay.tsx">
        <World>
          <WithRoom>
            {room => (
              <Box>
                <Replay descriptionId="ks-replay" room={room} />
              </Box>
            )}
          </WithRoom>
        </World>
      </Specimen>
      <Specimen name="RoomCode" path="components/RoomCode.tsx">
        <Box>
          <RoomCode roomCode="snail,rainbow,banana" />
        </Box>
      </Specimen>
      <Specimen name="RoomCodeCell" path="components/RoomCodeCell.tsx">
        <div className="flex flex-wrap justify-between">
          <RoomCodeCell
            emoji="snail"
            index={0}
            isChecked={false}
            onClick={nothing}
          />
          <RoomCodeCell emoji="snail" index={1} isChecked onClick={nothing} />
          <RoomCodeCell
            emoji={null}
            index={2}
            isChecked={false}
            onClick={nothing}
          />
        </div>
      </Specimen>
      <Specimen
        name="DownloadSpreadsheet"
        note="Descarga de verdad una planilla con estas personas inventadas."
        path="components/DownloadSpreadsheet.tsx"
      >
        <SpreadsheetSpecimen />
      </Specimen>
    </Group>
  )
}

export function ComponentsSection() {
  return (
    <Section
      id="componentes"
      intro="Cada componente con sus variantes y estados. Apúntalos, tócalos o recórrelos con Tab para ver cómo responden. Los que solo tienen sentido dentro de una pantalla están en las escenas. Quedan afuera Ads, que pide un anuncio a Google, y PageMetadata, PrefetchPage y Sounds, que no dibujan nada."
      title="Componentes"
    >
      <World>
        <Buttons />
        <Fields />
        <Messages />
        <Surfaces />
        <Game />
        <Prizes />
        <Tools />
      </World>
    </Section>
  )
}
