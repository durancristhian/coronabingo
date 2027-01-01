import Head from 'next/head'
import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { ComponentsSection } from './components'
import { installFakes } from './fakes'
import { FoundationsSection } from './foundations'
import { Choice, Section } from './frame'
import { InconsistenciesSection } from './inconsistencies'
import css from './KitchenSink.module.css'
import { mainScenes, otherScenes, SceneView } from './scenes'
import { StyleSection } from './style'

// Before any component mounts, because some ask a server as soon as they do.
installFakes()

const sections = [
  ['estilo', 'Estilo'],
  ['fundamentos', 'Fundamentos'],
  ['componentes', 'Componentes'],
  ['escenas', 'Escenas'],
  ['inconsistencias', 'Inconsistencias'],
]

function ScenesSection() {
  const { locale } = useRouter()
  const [width, setWidth] = useState<'full' | 'phone'>('full')
  const address = (id: string) =>
    `${locale === 'en' ? '/en' : ''}/kitchen-sink/${id}`

  return (
    <Section
      id="escenas"
      intro="Las pantallas reales de la app, con personas y datos inventados. Se pueden usar: los números salen, los cartones se marcan y las ventanas abren, pero nada se guarda ni sale del navegador. Los links de la app no llevan a ningún lado."
      title="Escenas"
    >
      <div className={css.panel}>
        <Choice
          label="Ancho de las escenas"
          onChange={setWidth}
          options={[
            ['full', 'Todo el ancho'],
            ['phone', 'Teléfono, 390 px'],
          ]}
          value={width}
        />
      </div>
      {mainScenes.map(({ components, file, id, title }) => (
        <article className={css.scene} data-specimen={file} key={id}>
          <header>
            <h3 className={css.name}>{title}</h3>
            <code className={css.path}>{file}</code>
            {components && (
              <span>
                Solo aquí:{' '}
                {components.map(name => `components/${name}.tsx`).join(', ')}
              </span>
            )}
            <a className={css.source} href={address(id)}>
              Abrir sola
            </a>
          </header>
          <div className={css.frame}>
            <iframe
              data-width={width}
              loading="lazy"
              src={address(id)}
              title={title}
            />
          </div>
        </article>
      ))}
      <div className={css.panel}>
        <h3 className={css.name}>Otras pantallas y estados</h3>
        <ul className={css.otherScenes}>
          {otherScenes.map(({ components, file, id, title }) => (
            <li data-specimen={file} key={id}>
              <a href={address(id)}>{title}</a>
              <br />
              <code className={css.path}>
                {[
                  file,
                  ...(components || []).map(name => `components/${name}.tsx`),
                ].join(', ')}
              </code>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

export default function KitchenSink({ scene }: { scene: string | null }) {
  const { locale } = useRouter()
  // Rooms arrive after the page in the app, so their screens never render on
  // the server and read the address while they do.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (scene) return mounted ? <SceneView id={scene} /> : null

  return (
    <main className={css.page}>
      <Head>
        <title>Kitchen sink | Coronabingo</title>
      </Head>
      <div className={css.panel}>
        <h1 className={css.title}>Kitchen sink de Coronabingo</h1>
        <p className={css.text}>
          La interfaz como está hoy, hecha con los componentes de la app: si
          cambias un botón en el código, cambia aquí. Solo existe en desarrollo.
          Lo blanco con letra del sistema es el marco de esta página; lo demás
          es Coronabingo.
        </p>
        <p className={css.text}>
          {locale === 'en' ? (
            <a href="/kitchen-sink">Ver los componentes en español</a>
          ) : (
            <a href="/en/kitchen-sink">Ver los componentes en inglés</a>
          )}
        </p>
      </div>
      <nav aria-label="Secciones" className={css.index}>
        {sections.map(([id, title]) => (
          <a href={`#${id}`} key={id}>
            {title}
          </a>
        ))}
      </nav>
      <StyleSection />
      <FoundationsSection />
      <ComponentsSection />
      <ScenesSection />
      <InconsistenciesSection />
    </main>
  )
}
