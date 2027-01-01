import { ReactNode } from 'react'
import Box from '~/components/Box'
import Button from '~/components/Button'
import { XIcon } from '~/components/icons'
import Message from '~/components/Message'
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

const issues: Issue[] = [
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
