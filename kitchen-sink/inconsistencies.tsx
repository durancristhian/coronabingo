import { ReactNode } from 'react'
import Anchor from '~/components/Anchor'
import Box from '~/components/Box'
import Button, { buttonClassName } from '~/components/Button'
import Checkbox from '~/components/Checkbox'
import LoadError from '~/components/Error'
import Heading from '~/components/Heading'
import {
  CheckIcon,
  PlusIcon,
  SquaresStackedIcon,
  TrashCanIcon,
  TrayArrowDownIcon,
  XIcon,
} from '~/components/icons'
import InputText from '~/components/InputText'
import LastNumbers from '~/components/LastNumbers'
import Message from '~/components/Message'
import RoomCodeCell from '~/components/RoomCodeCell'
import RoundedButton from '~/components/RoundedButton'
import Select from '~/components/Select'
import SelectedNumbers from '~/components/SelectedNumbers'
import { COLORS, colorIndex } from '~/utils/bingoCage/stage'
import { CALLED } from './fixtures'
import { Section, State } from './frame'
import css from './KitchenSink.module.css'

const nothing = () => undefined

interface Issue {
  /** The competing versions, with their path and how many places use them. */
  versions?: { name: string; sample: ReactNode }[]
  recommendation: string
  text: string
  title: string
}

const row = (className: string, style?: object) => (
  <Box>
    <div
      className={`cb-list border-gray-300 border-t-2 ${className}`}
      style={style}
    >
      <div className="cb-list-row cb-player-row cb-player-row--host border-b-2 border-gray-300 flex items-center px-4 py-2">
        Lucía
      </div>
    </div>
  </Box>
)

const issues: Issue[] = [
  {
    recommendation:
      'Que la lista use el mismo valor que la caja (--cb-surface-padding) para llegar siempre al borde.',
    text:
      'Las listas quieren ir de borde a borde, pero restan 16 px fijos y la caja tiene hasta 24 de relleno. En un teléfono llegan; en una computadora queda una franja de 8 px a cada lado.',
    title: 'Las listas no llegan al borde de su caja',
    versions: [
      {
        name:
          'Hoy. 3 usos: components/Players.tsx, components/Pato.tsx, pages/room/[roomId].tsx',
        sample: row('-mx-4'),
      },
      {
        name: 'Propuesta',
        sample: row('', {
          marginInline: 'calc(var(--cb-surface-padding) * -1)',
        }),
      },
    ],
  },
  {
    recommendation:
      'Conservar los cuatro tamaños, pero como variantes de Heading, y usar el grande en todas las páginas públicas.',
    text:
      'En una computadora, el título de Inicio y de Cartones mide más del doble que el de Acerca de, Contacto, Privacidad y la página que no existe. Lo mismo pasa con las secciones: «Cómo jugar» es grande en Inicio y chico en Cartones.',
    title: 'Dos tamaños de título para el mismo nivel',
    versions: [
      {
        name:
          'Principal grande. 2 usos: pages/index.tsx, pages/cartones-de-bingo-para-imprimir.tsx',
        sample: <p className="cb-home-intro">Cartones de bingo</p>,
      },
      {
        name:
          'Principal chico. 2 usos: components/TrustPage.tsx, pages/404.tsx',
        sample: <Heading>Acerca de Coronabingo</Heading>,
      },
      {
        name:
          'Sección grande. 3 usos: pages/index.tsx, components/Faq.tsx, components/Feedback.tsx',
        sample: <p className="cb-band-title">Cómo jugar</p>,
      },
      {
        name:
          'Sección chica. 3 usos en pages/cartones-de-bingo-para-imprimir.tsx, fuera de las cajas',
        sample: <Heading type="h2">Cómo jugar</Heading>,
      },
    ],
  },
  {
    recommendation:
      'Usar siempre Message, con su acción adentro cuando haya una. Sumar «Ir al inicio» a la sala que no existe, que hoy no ofrece ningún botón.',
    text:
      'Cuando algo no carga o no existe, cada lugar lo dice a su manera, y dos de ellas ni siquiera parecen un error.',
    title: 'Tres formas de decir que algo falló',
    versions: [
      {
        name: 'components/Message.tsx. La más usada',
        sample: <Message type="error">La sala no existe.</Message>,
      },
      {
        name:
          'components/Error.tsx. 2 usos: utils/renderUnavailableRoom.tsx, components/Tickets.tsx',
        sample: <LoadError />,
      },
      {
        name: 'inline. 2 usos: pages/index.tsx, components/TutorialVideo.tsx',
        sample: (
          <div className="text-center">
            <p>No pudimos cargar el tutorial.</p>
            <button
              className="mt-4 font-medium text-blue-800 underline"
              type="button"
            >
              Reintentar
            </button>
          </div>
        ),
      },
    ],
  },
  {
    recommendation:
      'Dejar el botón activo y decir qué falta, como en Crear sala. También avisar cuando el nombre ya está en la lista, porque hoy el botón se apaga sin explicación.',
    text:
      'La guía pide que, si falta un solo dato, el botón siga activo y lo diga. Crear sala lo cumple; agregar una persona, no.',
    title: 'Agregar una persona se apaga sin decir por qué',
    versions: [
      {
        name: 'Cumple: components/CreateRoom.tsx, al tocar sin nombre',
        sample: (
          <>
            <InputText
              error="Escribe un nombre para la sala."
              id="ks-issue-name"
              label="Nombre de la sala *"
              onChange={nothing}
              value=""
            />
            <Button color="green" iconLeft={<PlusIcon />} id="ks-issue-create">
              Crear sala
            </Button>
          </>
        ),
      },
      {
        name: 'No cumple: components/Players.tsx, con un nombre repetido',
        sample: (
          <div className="flex items-end">
            <div className="cb-player-field flex-auto">
              <InputText
                id="ks-issue-player"
                label="Nombre *"
                onChange={nothing}
                value="Lucía"
              />
            </div>
            <div className="mb-4 ml-4">
              <Button
                aria-label="Agregar persona"
                color="green"
                disabled
                iconLeft={<PlusIcon />}
                id="ks-issue-add"
              />
            </div>
          </div>
        ),
      },
    ],
  },
  {
    recommendation:
      'Dar a los campos el gris de los botones y sacar la transparencia.',
    text:
      'Un botón no disponible es gris y se lee bien (contraste 5,2). Un campo no disponible queda al 50 % y casi no se lee (contraste 2,9). Se ve cada vez que se guarda o empieza una partida.',
    title: 'Lo no disponible se ve de dos maneras',
    versions: [
      {
        name: 'components/Button.tsx',
        sample: (
          <Button disabled iconLeft={<PlusIcon />} id="ks-issue-disabled">
            Crear sala
          </Button>
        ),
      },
      {
        name:
          'components/InputText.tsx, components/Select.tsx, components/Checkbox.tsx',
        sample: (
          <InputText
            disabled
            id="ks-issue-disabled-field"
            label="Nombre de la sala *"
            value="Bingo de fin de año"
          />
        ),
      },
    ],
  },
  {
    recommendation:
      'Una sola bolilla, la del bolillero: contorno oscuro y color según la decena. El tablero puede conservar su círculo verde, porque marca un estado.',
    text:
      'Hay cuatro dibujos de bolilla además del animado. El que reemplaza al bolillero cuando no se puede dibujar usa un amarillo y un gris anteriores a la paleta, sin contorno, y pierde el color de cada decena.',
    title: 'Cada bolilla es distinta',
    versions: [
      {
        name: 'inline en components/BingoCage.tsx',
        sample: (
          <ol className="cb-cage-previous">
            {CALLED.slice(0, 5).map(n => (
              <li key={n} style={{ background: COLORS[colorIndex(n)] }}>
                <span>{n}</span>
              </li>
            ))}
          </ol>
        ),
      },
      {
        name: 'components/LastNumbers.tsx, components/Pelotita.tsx',
        sample: (
          <LastNumbers
            hideNumbersMeaning
            selectedNumbers={CALLED.slice(0, 5)}
          />
        ),
      },
      {
        name: 'inline en pages/index.tsx',
        sample: (
          <span className="cb-step-ball bg-yellow-300">
            <span>1</span>
          </span>
        ),
      },
      {
        name: 'components/SelectedNumbers.tsx',
        sample: <SelectedNumbers selectedNumbers={CALLED} />,
      },
    ],
  },
  {
    recommendation:
      'Pasarlos a la paleta: --cb-red-strong para el límite, --cb-line para la línea y el lila o el amarillo para Copiar, con el ícono oscuro.',
    text:
      'Tres lugares conservan colores fríos de Tailwind. El rojo del límite no llega al contraste mínimo (4,1 de 4,5) y el ícono blanco de Copiar apenas se distingue de su fondo (2,3 de 3).',
    title: 'Colores que no son de la paleta',
    versions: [
      {
        name: 'Límite de personas, components/Players.tsx',
        sample: (
          <p>
            Personas que van a jugar:{' '}
            <span className="text-red-600">720 de 720</span>
          </p>
        ),
      },
      {
        name: 'Línea de «partida en curso», components/GameInProgress.tsx',
        sample: (
          <Box>
            <p>Arriba</p>
            <div className="border-gray-300 border-t-2 mt-4 pt-4">Abajo</div>
          </Box>
        ),
      },
      {
        name: 'Copiar, components/Copy.tsx',
        sample: (
          <RoundedButton
            Icon={SquaresStackedIcon}
            iconBgColor="bg-gray-500"
            id="ks-issue-copy"
            label="Copiar"
          />
        ),
      },
    ],
  },
  {
    recommendation:
      'Usar el verde suave para «elegido» en toda la app y dejar el amarillo para lo que está pasando ahora, como un sonido que suena. El naranja queda para las marcas.',
    text:
      'El fondo elegido es verde suave con un tilde, pero el emoji elegido es amarillo. En esa misma pantalla, el verde suave señala los lugares vacíos del código.',
    title: '«Elegido» cambia de color según la pantalla',
    versions: [
      {
        name: 'components/BackgroundCells.tsx',
        sample: (
          <div className="cb-background-option bg-green-200 flex items-center justify-between w-full">
            <div className="cb-background-option-preview bg-blue-300 w-16" />
            <div className="flex flex-auto items-center mx-4">Azul</div>
            <div className="mr-4">
              <CheckIcon className="text-xl" />
            </div>
          </div>
        ),
      },
      {
        name: 'components/RoomCodeCell.tsx: elegido y lugar vacío',
        sample: (
          <div className="flex gap-4">
            <RoomCodeCell emoji="snail" index={0} isChecked onClick={nothing} />
            <RoomCodeCell
              emoji={null}
              highlighted
              index={1}
              isChecked={false}
              onClick={nothing}
            />
          </div>
        ),
      },
    ],
  },
  {
    recommendation: 'Acercar la ayuda a la casilla y alinearla con su texto.',
    text:
      'La ayuda de un menú queda a 4 px de su campo. La de una casilla, a 22 px de ella y empezando debajo del cuadrado, así que parece suelta.',
    title: 'La ayuda de las casillas queda lejos',
    versions: [
      {
        name: 'components/Select.tsx. InputText hace lo mismo',
        sample: (
          <Select
            hint="Elige quién va a sacar los números."
            id="ks-issue-select"
            label="Dirige el juego"
            options={[{ id: 'lucia', name: 'Lucía' }]}
            value="lucia"
          />
        ),
      },
      {
        name: 'components/Checkbox.tsx. 3 usos en Preparar sala',
        sample: (
          <Checkbox
            hint="Desmarca esta opción si van a usar un bolillero físico."
            id="ks-issue-checkbox"
            label="Usar bolillero online"
            onChange={nothing}
            value
          />
        ),
      },
    ],
  },
  {
    recommendation:
      'Mostrar en Preparar sala el mismo título que en la sala, con el límite en la ayuda.',
    text:
      'La cantidad de personas es un título en la sala y texto común en Preparar sala, donde la lista queda sin encabezado.',
    title: 'La lista de personas tiene título en un lado y en el otro no',
    versions: [
      {
        name: 'pages/room/[roomId].tsx',
        sample: <Heading type="h3">Van a jugar 8 personas</Heading>,
      },
      {
        name: 'components/Players.tsx',
        sample: <p>Personas que van a jugar: 8 de 720</p>,
      },
    ],
  },
  {
    recommendation:
      'Usar el subrayado amarillo también en los botones que parecen links.',
    text:
      'Todos los links de texto llevan un subrayado amarillo grueso, menos «Reintentar» del tutorial, que queda al lado de uno que sí lo tiene.',
    title: 'Un link sin el subrayado de la casa',
    versions: [
      {
        name: 'components/TutorialVideo.tsx. Lo repite pages/index.tsx',
        sample: (
          <p>
            <button
              className="mr-4 font-medium text-blue-800 underline"
              type="button"
            >
              Reintentar
            </button>
            <Anchor href="https://coronabingo.com.ar" id="ks-issue-anchor">
              Abrir video
            </Anchor>
          </p>
        ),
      },
    ],
  },
  {
    recommendation: 'Un botón de ícono sin caja, con la X a 20 px.',
    text:
      'La X mide 18 px en las ventanas, 16 en los avisos y 24 en la búsqueda. La caja de la ventana sí se justifica: es su único control.',
    title: 'Tres botones de cerrar',
    versions: [
      {
        name: 'components/Modal.tsx',
        sample: (
          <button
            aria-label="Cerrar"
            className="cb-modal-close text-lg"
            type="button"
          >
            <XIcon />
          </button>
        ),
      },
      {
        name: 'components/Message.tsx',
        sample: (
          <Message closeLabel="Cerrar" onClose={nothing} type="information">
            Sin conexión.
          </Message>
        ),
      },
      {
        name: 'components/PlayerSearch.tsx',
        sample: (
          <div className="relative">
            <input
              aria-label="Buscar por nombre"
              className="cb-input cb-search-input border-2 h-12 p-2 w-full"
              defaultValue="juan"
            />
            <button
              aria-label="Borrar búsqueda"
              className="cb-search-clear"
              type="button"
            >
              <XIcon />
            </button>
          </div>
        ),
      },
    ],
  },
  {
    recommendation:
      'Crear un componente para cada uno: PersonRow, con su etiqueta, y ButtonLink.',
    text:
      'La fila de una persona y su etiqueta «Dirige el juego» están copiadas en dos pantallas. Los links con forma de botón están armados a mano en cuatro lugares y separan el ícono 12 px, no 8.',
    title: 'Piezas repetidas sin componente',
    versions: [
      {
        name: 'inline en components/Players.tsx y pages/room/[roomId].tsx',
        sample: (
          <div className="cb-list-row cb-player-row cb-player-row--host flex items-center justify-between px-4 py-2">
            <div className="cb-player-details flex flex-auto items-center">
              <p className="cb-player-name">Lucía</p>
              <span className="cb-badge border-2 font-medium px-2 py-1 text-sm">
                Dirige el juego
              </span>
            </div>
            <Button
              aria-label="Eliminar a Lucía"
              color="quiet"
              iconLeft={<TrashCanIcon />}
              id="ks-issue-remove"
            />
          </div>
        ),
      },
      {
        name: 'Button y link con forma de botón',
        sample: (
          <div className={css.row}>
            <Button iconLeft={<TrayArrowDownIcon />} id="ks-issue-button">
              Descargar
            </Button>
            <a
              className={buttonClassName('yellow', 'cb-kit-link')}
              href="#inconsistencias"
            >
              <TrayArrowDownIcon />
              <span>Descargar</span>
            </a>
          </div>
        ),
      },
    ],
  },
  {
    recommendation: 'Darle el mismo espacio que en «Jugar otra partida».',
    text:
      'En una partida en curso, si falla el reinicio, el error aparece pegado al texto de arriba (components/Restart.tsx).',
    title: 'Un error pegado al texto',
    versions: [
      {
        name: 'components/Restart.tsx',
        sample: (
          <>
            <p>Se borrarán los números que salieron.</p>
            <div>
              <Message type="error">
                No pudimos reiniciar la partida. Inténtalo de nuevo.
              </Message>
            </div>
          </>
        ),
      },
      {
        name: 'components/Replay.tsx',
        sample: (
          <>
            <p>Se borrarán los números que salieron.</p>
            <div className="mt-4">
              <Message type="error">
                No pudimos empezar otra partida. Inténtalo de nuevo.
              </Message>
            </div>
          </>
        ),
      },
    ],
  },
  {
    recommendation: 'Borrarlo en un cambio aparte, que no se ve en pantalla.',
    text:
      'Banner tiene dos colores que nadie usa. Box, Message, InputText y las listas llevan clases de Tailwind que el CSS propio pisa por completo, como «shadow», «rounded» o «border-gray-300». Un botón sin caja en espera (aria-disabled) muestra una caja gris, aunque hoy ninguna pantalla lo usa así.',
    title: 'Estilos sin efecto',
  },
]

export function InconsistenciesSection() {
  return (
    <Section
      id="inconsistencias"
      intro="De la más visible a la menos. Nada de esto se corrigió: elige cuáles quieres unificar."
      title="Inconsistencias"
    >
      {issues.map(({ recommendation, text, title, versions }, index) => (
        <article className={css.scene} key={title}>
          <header>
            <div>
              <h3 className={css.name}>
                {index + 1}. {title}
              </h3>
              <p className={css.issueText}>{text}</p>
              <p className={css.issueText}>
                <strong>Recomendación:</strong> {recommendation}
              </p>
            </div>
          </header>
          {versions && (
            <div className={`${css.stage} ${css.compare}`}>
              {versions.map(({ name, sample }) => (
                <State key={name} name={name}>
                  {sample}
                </State>
              ))}
            </div>
          )}
        </article>
      ))}
    </Section>
  )
}
