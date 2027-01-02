import useTranslation from 'next-translate/useTranslation'
import { ReactNode, useEffect, useRef, useState } from 'react'
import shareEn from '~/assets/social/coronabingo-en.jpg'
import shareEs from '~/assets/social/coronabingo-es.jpg'
import * as brandIcons from '~/components/BrandIcons'
import Confetti from '~/components/Confetti'
import Emoji from '~/components/Emoji'
import Heading from '~/components/Heading'
import * as icons from '~/components/icons'
import Loading from '~/components/Loading'
import { ConfettiType } from '~/interfaces/custom/ConfettiType'
import { Emojis } from '~/interfaces/custom/Emojis'
import { COLORS, INK, PAPER, SHADES } from '~/utils/bingoCage/colors'
import { TICKET_NUMBERS } from '~/utils/bingoNumbers'
import dreamIllustrations from '~/utils/dreamIllustrations'
import emojiLabels from '~/utils/emojiLabels.json'
import { Choice, Group, Section, Specimen, State } from './frame'
import css from './KitchenSink.module.css'

const SHARE_IMAGES = [
  ['Español', shareEs],
  ['Inglés', shareEn],
]

const TOKENS_PATH = 'public/css/design-system.css'

interface Token {
  name: string
  uses: number
  value: string
}

/** From the styles of the page, so a new token shows up by itself. */
const readTokens = (): Token[] => {
  const text = Array.from(document.styleSheets)
    .flatMap(sheet => {
      try {
        return Array.from(sheet.cssRules).map(rule => rule.cssText)
      } catch {
        // Another origin's sheet.
        return []
      }
    })
    .join('\n')
  const names = new Set(
    Array.from(text.matchAll(/(--cb-[\w-]+)\s*:/g)).map(match => match[1]),
  )
  const live = getComputedStyle(document.body)

  return Array.from(names).map(name => ({
    name,
    uses: text.split(`var(${name})`).length - 1,
    value: live.getPropertyValue(name).trim(),
  }))
}

function useTokens() {
  const [tokens, setTokens] = useState<Token[]>([])

  useEffect(() => {
    const update = () => setTokens(readTokens())
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return tokens
}

function Swatch({
  children,
  name,
  uses,
  value,
}: {
  children: ReactNode
  name: string
  uses?: number
  value: string
}) {
  return (
    <div className={css.swatch}>
      <div className={css.sample}>{children}</div>
      <p>{name}</p>
      <p>{value}</p>
      {uses !== undefined && (
        <p>{uses ? `Usos en el CSS: ${uses}` : 'Sin uso'}</p>
      )}
    </div>
  )
}

/** Says the size that the browser gives to what it wraps. */
function Measured({ children, name }: { children: ReactNode; name: string }) {
  const sample = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState('')

  useEffect(() => {
    const update = () => {
      const element = sample.current?.firstElementChild
      if (!element) return
      const live = getComputedStyle(element)
      const round = (value: string) => Math.round(parseFloat(value) * 10) / 10
      const size = round(live.fontSize)
      const height = round(live.lineHeight)
      setStyle(
        `${size} px, línea ${Math.round((height / size) * 100) / 100}, peso ${
          live.fontWeight
        }`,
      )
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return (
    <State name={`${name}: ${style}`}>
      <div ref={sample}>{children}</div>
    </State>
  )
}

function Tokens() {
  const tokens = useTokens()
  const is = (property: string, value: string) => CSS.supports(property, value)
  const colors = tokens.filter(({ value }) => is('color', value))
  const shadows = tokens.filter(({ name }) => name.includes('shadow'))
  const radii = tokens.filter(({ name }) => name.includes('radius'))
  const spaces = tokens.filter(({ name, value }) =>
    !name.includes('radius') && !colors.some(c => c.name === name)
      ? is('padding', value)
      : false,
  )

  return (
    <>
      <Group id="colores" title="Color">
        <div className={css.wide} data-specimen={TOKENS_PATH}>
          <div className={css.swatches}>
            {colors.map(({ name, uses, value }) => (
              <Swatch key={name} name={name} uses={uses} value={value}>
                <div style={{ background: value }} />
              </Swatch>
            ))}
          </div>
        </div>
      </Group>
      <Group title="Sombra, esquinas y espacio">
        <div className={css.wide}>
          <div className={css.swatches}>
            {shadows.map(({ name, uses, value }) => (
              <Swatch key={name} name={name} uses={uses} value={value}>
                <div style={{ padding: '0.5rem 1rem 0.75rem' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '2px solid',
                      boxShadow: value,
                      height: '100%',
                    }}
                  />
                </div>
              </Swatch>
            ))}
            {radii.map(({ name, uses, value }) => (
              <Swatch key={name} name={name} uses={uses} value={value}>
                <div style={{ padding: '0.5rem' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '2px solid',
                      borderRadius: value,
                      height: '100%',
                    }}
                  />
                </div>
              </Swatch>
            ))}
            {spaces.map(({ name, uses, value }) => (
              <Swatch key={name} name={name} uses={uses} value={value}>
                <div style={{ background: '#1f1f1f', width: value }} />
              </Swatch>
            ))}
            {[1, 2, 3, 4, 6, 8].map(step => (
              <Swatch
                key={step}
                name={`Tailwind ${step}`}
                value={`${step * 4} px`}
              >
                <div style={{ background: '#1f1f1f', width: step * 4 }} />
              </Swatch>
            ))}
          </div>
        </div>
      </Group>
    </>
  )
}

function Type() {
  return (
    <Group id="tipografia" title="Tipografía">
      <Specimen name="Títulos" path="components/Heading.tsx" wide>
        <Measured name="large, de h1. El título de una página pública">
          <Heading type="h1">Bingo online con amigos y familia.</Heading>
        </Measured>
        <Measured name="medium, de h2. Secciones, cajas, ventanas y salas">
          <Heading type="h2">Información de la sala</Heading>
        </Measured>
        <Measured name="small, de h3. Lo que está dentro de una sección">
          <Heading type="h3">Van a jugar 8 personas</Heading>
        </Measured>
        <Measured name="small, de p. Avisos de premio">
          <Heading type="p">¡Beto cantó línea!</Heading>
        </Measured>
        <Measured name="small en un h2. Pie de página">
          <Heading size="small" type="h2">
            El proyecto
          </Heading>
        </Measured>
      </Specimen>
      <Specimen name="Texto" path="pages/_app.tsx, pages/_document.tsx" wide>
        <Measured name="Texto">
          <p>
            Busca tu nombre y pulsa Jugar para abrir tus cartones. 0123456789
          </p>
        </Measured>
        <Measured name="text-sm, ayudas">
          <p className="text-gray-800 text-sm">
            Comparte este link con quienes van a jugar.
          </p>
        </Measured>
        <Measured name="font-medium">
          <p className="font-medium">Cómo usamos tu comentario</p>
        </Measured>
        <Measured name="cb-field-label-text">
          <p className="cb-field-label-text">Nombre de la sala</p>
        </Measured>
      </Specimen>
    </Group>
  )
}

const celebrations = [
  ['', 'Nada'],
  ['confetti', 'Confeti'],
  ['pallbearers', 'Ghaneses'],
  ['balloons', 'Globos'],
] as const

function Motion() {
  const [celebration, setCelebration] = useState<ConfettiType>('')

  return (
    <Group id="movimiento" title="Movimiento">
      <Specimen
        name="Loading"
        note="Con «reducir movimiento» se queda quieto. El mensaje cambia según la pantalla."
        path="components/Loading.tsx"
      >
        <State name="Sin mensaje propio">
          <Loading />
        </State>
        <State name="Con mensaje y detalle">
          <Loading
            detail="Cuando empiece la partida, vas a ver aquí tus cartones."
            message="Están preparando la sala. Espera un momento..."
          />
        </State>
      </Specimen>
      <Specimen
        controls={
          <Choice<ConfettiType>
            label="Festejo"
            onChange={setCelebration}
            options={celebrations}
            value={celebration}
          />
        }
        name="Confetti"
        note="Cubre toda la pantalla hasta que quien dirige lo apaga."
        path="components/Confetti.tsx"
      >
        <Confetti type={celebration} />
        <p>Elige uno para verlo sobre la página.</p>
      </Specimen>
    </Group>
  )
}

function Icon({ children, name }: { children: ReactNode; name: string }) {
  return (
    <div>
      {children}
      <p className={css.caption}>{name}</p>
    </div>
  )
}

function Graphics() {
  const { t } = useTranslation()

  return (
    <Group id="iconos" title="Íconos e ilustraciones">
      <Specimen name="Íconos" path="components/icons/index.tsx" wide>
        <div className={css.icons}>
          {Object.entries(icons).map(([name, Component]) => (
            <Icon key={name} name={name}>
              <Component className="text-3xl" />
            </Icon>
          ))}
        </div>
      </Specimen>
      <Specimen name="Logos" path="components/BrandIcons.tsx">
        <div className={css.icons}>
          {Object.entries(brandIcons).map(([name, Component]) => (
            <Icon key={name} name={name}>
              <Component className="text-3xl" />
            </Icon>
          ))}
        </div>
      </Specimen>
      <Specimen name="Emojis del código de la sala" path="components/Emoji.tsx">
        <div className={css.icons}>
          {Object.keys(emojiLabels).map(name => (
            <Icon key={name} name={name}>
              <Emoji name={name as keyof Emojis} />
            </Icon>
          ))}
        </div>
      </Specimen>
      <Specimen
        name="Colores del bolillero"
        note="Copiados de los tokens, porque el dibujo no puede leerlos."
        path="utils/bingoCage/colors.ts"
      >
        <div className={css.swatches}>
          {[...COLORS, ...SHADES, INK, PAPER].map(color => (
            <Swatch key={color} name="" value={color}>
              <div style={{ background: color }} />
            </Swatch>
          ))}
        </div>
      </Specimen>
      <Specimen
        name="Significados de los números"
        path="utils/dreamIllustrations.ts"
        wide
      >
        <div className={css.icons}>
          {TICKET_NUMBERS.map(number => (
            <Icon
              key={number}
              name={`${number}. ${t(`playerId:dreams.${number}`)}`}
            >
              <img
                alt=""
                height={48}
                loading="lazy"
                src={dreamIllustrations[number]}
                width={48}
              />
            </Icon>
          ))}
        </div>
      </Specimen>
      <Specimen
        name="Imagen para compartir"
        note="La que se ve al pegar un link de la app en un chat o una red. Las chicas tienen el ancho de un mensaje en el celular."
        path="assets/social, components/PageMetadata.tsx"
        wide
      >
        <div className={css.shareImages}>
          {SHARE_IMAGES.map(([language, image]) => (
            <State key={language} name={language}>
              <img
                alt=""
                height={630}
                loading="lazy"
                src={image}
                width={1200}
              />
              <img
                alt=""
                height={630}
                loading="lazy"
                src={image}
                width={1200}
              />
            </State>
          ))}
        </div>
      </Specimen>
    </Group>
  )
}

export function FoundationsSection() {
  return (
    <Section
      id="fundamentos"
      intro="Los nombres y valores se leen del CSS cargado: si cambias o agregas un token, aparece solo."
      title="Fundamentos"
    >
      <Tokens />
      <Type />
      <Graphics />
      <Motion />
    </Section>
  )
}
