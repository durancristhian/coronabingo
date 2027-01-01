import { ReactNode } from 'react'
import Button from '~/components/Button'
import { ArrowRotateLeftIcon, CardRowIcon } from '~/components/icons'
import OptionButton from '~/components/OptionButton'
import { Section, State } from './frame'
import css from './KitchenSink.module.css'

interface Issue {
  /** The competing versions, with their path and how many places use them. */
  versions?: { name: string; sample: ReactNode }[]
  recommendation: string
  text: string
  title: string
}

const nothing = () => undefined

const issues: Issue[] = [
  {
    recommendation:
      'Que la herramienta pase a verde cuando alguien ya cantó bingo. Antes sigue en rojo, porque borra una partida en curso.',
    text:
      'Cuando alguien canta bingo, «Cerca de ganar» la ofrece en verde, pero la misma acción en las herramientas sigue en rojo.',
    title: '«Jugar otra partida» tiene dos colores',
    versions: [
      {
        name: 'components/CloseToWinning.tsx',
        sample: (
          <Button
            color="green"
            iconLeft={<ArrowRotateLeftIcon />}
            id="ks-issue-replay"
          >
            Jugar otra partida
          </Button>
        ),
      },
      {
        name: 'components/Options.tsx',
        sample: (
          <OptionButton
            color="red"
            Icon={ArrowRotateLeftIcon}
            id="ks-issue-replay-tool"
            label="Jugar otra partida"
            onClick={nothing}
          />
        ),
      },
    ],
  },
  {
    recommendation:
      'Línea oscura de 2 px entre partes, como en el resto, y gris fina solo entre nombres.',
    text:
      'Las demás cajas se dividen con una línea oscura de 2 px. «Cerca de ganar» usa una gris muy clara.',
    title: 'Las divisiones de «Cerca de ganar» casi no se ven',
    versions: [
      {
        name: 'components/GameInProgress.tsx, listas de personas',
        sample: (
          <div style={{ borderTop: '2px solid var(--cb-line)' }}>Línea</div>
        ),
      },
      {
        name: 'components/CloseToWinning.tsx',
        sample: (
          <div style={{ borderTop: '2px solid var(--cb-line-faint)' }}>
            Línea
          </div>
        ),
      },
    ],
  },
  {
    recommendation:
      'Dejarlos así, porque se tocan con apuro, y escribir la excepción en la guía.',
    text: '«¡Línea!» y «¡Bingo!» miden 56 px de alto; los demás botones, 48.',
    title: 'Los botones de cantar son más altos',
    versions: [
      {
        name: 'components/PrizeClaims.tsx',
        sample: (
          <div className="cb-claims">
            <Button
              color="green"
              iconLeft={<CardRowIcon />}
              id="ks-issue-claim"
            >
              ¡Línea!
            </Button>
          </div>
        ),
      },
      {
        name: 'components/Button.tsx',
        sample: (
          <Button color="green" iconLeft={<CardRowIcon />} id="ks-issue-button">
            ¡Línea!
          </Button>
        ),
      },
    ],
  },
  {
    recommendation: 'Usar los colores de la paleta que más se les parecen.',
    text:
      'Los casilleros con número son blanco puro y no el blanco cálido de las cajas. El fondo del video del tutorial repite a mano el color de la tinta. Los alambres de atrás del bolillero usan un lila gris que no está en la paleta.',
    title: 'Quedan colores sueltos',
  },
  {
    recommendation:
      'Animar los botones de compartir como los demás, y que la bolilla no ruede si alguien pidió menos movimiento.',
    text:
      'Los botones redondos de compartir saltan al apuntarlos en lugar de moverse con suavidad. La bolilla grande que reemplaza al bolillero cuando no se puede dibujar rueda aunque esté activado «reducir movimiento».',
    title: 'Dos movimientos fuera de la regla',
  },
]

export function InconsistenciesSection() {
  return (
    <Section
      id="inconsistencias"
      intro="De la más visible a la menos. Las anteriores ya se unificaron; estas aparecieron después y no se corrigieron."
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
