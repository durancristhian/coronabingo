import { ReactNode } from 'react'
import { Section, State } from './frame'
import css from './KitchenSink.module.css'

interface Issue {
  /** The competing versions, with their path and how many places use them. */
  versions?: { name: string; sample: ReactNode }[]
  recommendation: string
  text: string
  title: string
}

const issues: Issue[] = []

export function InconsistenciesSection() {
  return (
    <Section
      id="inconsistencias"
      intro={
        issues.length
          ? 'De la más visible a la menos.'
          : 'No queda ninguna sin corregir. Las que aparezcan van aquí, de la más visible a la menos, con una recomendación.'
      }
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
