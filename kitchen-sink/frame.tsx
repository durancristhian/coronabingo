import { ReactNode } from 'react'
import css from './KitchenSink.module.css'

/** The page's own frame: plain on purpose, so nobody takes it for the app. */
export function Section({
  children,
  id,
  intro,
  title,
}: {
  children: ReactNode
  id: string
  intro?: ReactNode
  title: string
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={css.section} id={id}>
      <div className={css.panel}>
        <h2 className={css.sectionTitle} id={`${id}-titulo`}>
          {title}
        </h2>
        {intro && <p className={css.text}>{intro}</p>}
      </div>
      {children}
    </section>
  )
}

export function Group({
  children,
  id,
  title,
}: {
  children: ReactNode
  id?: string
  title: string
}) {
  return (
    <div className={css.group} id={id}>
      <h3 className={css.groupTitle}>{title}</h3>
      <div className={css.grid}>{children}</div>
    </div>
  )
}

interface SpecimenProps {
  children: ReactNode
  controls?: ReactNode
  /** Without a component in the app: its markup is repeated in this page. */
  inline?: boolean
  name: string
  note?: ReactNode
  /** Repository path. */
  path: string
  wide?: boolean
}

export function Specimen({
  children,
  controls,
  inline = false,
  name,
  note,
  path,
  wide = false,
}: SpecimenProps) {
  return (
    <article
      className={wide ? `${css.specimen} ${css.wide}` : css.specimen}
      data-specimen={path}
    >
      <header className={css.label}>
        <h4 className={css.name}>
          {name} {inline && <span className={css.tag}>inline</span>}
        </h4>
        <code className={css.path}>{path}</code>
        {note && <p className={css.note}>{note}</p>}
        {controls && <div className={css.controls}>{controls}</div>}
      </header>
      <div className={css.stage}>{children}</div>
    </article>
  )
}

/** One state of a component, with its name. */
export function State({
  children,
  name,
}: {
  children: ReactNode
  name: string
}) {
  return (
    <div className={css.state}>
      <p className={css.stateName}>{name}</p>
      {children}
    </div>
  )
}

/** For components whose ids are fixed, which can only be once in a page. */
export function Choice<Value extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: Value) => void
  options: readonly (readonly [Value, string])[]
  value: Value
}) {
  return (
    <div aria-label={label} className={css.choice} role="group">
      {options.map(([id, name]) => (
        <button
          aria-pressed={id === value}
          className={css.control}
          key={id}
          onClick={() => onChange(id)}
          type="button"
        >
          {name}
        </button>
      ))}
    </div>
  )
}

export function Control({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button className={css.control} onClick={onClick} type="button">
      {children}
    </button>
  )
}
