import { Section } from './frame'
import css from './KitchenSink.module.css'

const GUIDE = '.better-web-ui.md'
const CSS = 'public/css/design-system.css'

interface Rule {
  inferred?: boolean
  source: string
  text: string
}

const rules: { rules: Rule[]; title: string }[] = [
  {
    title: 'Color',
    rules: [
      {
        source: GUIDE,
        text:
          'Fondo crema con lunares suaves. Encabezado y pie comparten un blanco cálido.',
      },
      {
        source: GUIDE,
        text:
          'El color de un botón dice qué hace: verde avanza la partida, amarillo acompaña, rojo borra lo que la partida tiene. «Jugar otra partida» pasa de rojo a verde cuando alguien canta bingo.',
      },
      {
        source: GUIDE,
        text:
          'Las franjas lilas son para lo que trata sobre Coronabingo y no sobre el juego.',
      },
      {
        source: GUIDE,
        text:
          'Verde suave con un tilde es lo elegido. Amarillo es lo que está pasando ahora, como las bolillas que saltan en una espera. Naranja es solo de las marcas del cartón.',
      },
      {
        source: GUIDE,
        text:
          'Los avisos lilas son para quien gana y lo que sigue. Un anillo marca el único botón que importa en ese momento.',
      },
      {
        inferred: true,
        source: CSS,
        text:
          'Los tonos «strong» son para íconos, errores y bordes, nunca para fondos.',
      },
    ],
  },
  {
    title: 'Tipografía',
    rules: [
      {
        source: `${GUIDE}, pages/_app.tsx`,
        text:
          'Bricolage Grotesque 700 en títulos. Atkinson Hyperlegible Next en el resto. Números siempre tabulares.',
      },
      {
        inferred: true,
        source: 'components/, public/css/',
        text:
          '16 px de texto y 14 px de ayuda. Peso 500 para links, 600 para etiquetas y 700 para botones y títulos.',
      },
    ],
  },
  {
    title: 'Espacio y forma',
    rules: [
      {
        source: `${GUIDE}, ${CSS}`,
        text:
          'Contorno oscuro de 2 px y sombra corrida sin desenfoque. Esquinas de 12 px en controles y de 18 px en cajas.',
      },
      {
        source: GUIDE,
        text:
          'Las partes de una caja se dividen con la línea oscura de 2 px. La gris fina separa lo que va dentro de una misma parte, como los nombres.',
      },
      {
        source: GUIDE,
        text: 'Los botones miden 48 px de alto.',
      },
      {
        source: GUIDE,
        text:
          'El tablero tiene diez números por fila en cualquier ancho. Alrededor se reacomoda todo; las piezas del juego no.',
      },
      {
        inferred: true,
        source: 'components/, pages/',
        text:
          'Los espacios van de a 4 px y casi siempre son de 16 o 32. Lo redondo es una bolilla o un botón de solo ícono.',
      },
    ],
  },
  {
    title: 'Íconos e ilustraciones',
    rules: [
      {
        source: 'design/icons/README.md, design/icons/icons.yaml',
        text:
          'Íconos propios de contorno: trazo de 2 sobre una grilla de 24, puntas redondas, del tamaño y color del texto. Los logos de marcas van aparte.',
      },
      {
        source: GUIDE,
        text:
          'Las ilustraciones van sin contorno: colores planos con una sola sombra, curvas suaves y pocos rasgos grandes. Los significados de los números se muestran a 48 px o más.',
      },
    ],
  },
  {
    title: 'Movimiento',
    rules: [
      {
        inferred: true,
        source: `${CSS}, components/`,
        text:
          'Transiciones de 150 ms. Los botones se levantan 1 px al apuntarlos y se hunden 2 al tocarlos. Lo vistoso queda para el bolillero y el confeti.',
      },
      {
        inferred: true,
        source: `${CSS}, hooks/useBingoCage.ts`,
        text:
          'Con «reducir movimiento» no se anima nada, tampoco el bolillero.',
      },
    ],
  },
  {
    title: 'Voz',
    rules: [
      {
        source: `${GUIDE}, CONTEXT.md`,
        text:
          'Español neutro con «tú», cercano y claro para quien juega por primera vez. Se dice «link», no «enlace».',
      },
      {
        source: GUIDE,
        text:
          'Mayúscula solo al principio. Si falta un dato, el botón sigue activo y dice qué completar.',
      },
      {
        inferred: true,
        source: 'locales/es/',
        text:
          'Palabras que no marcan género: «persona», «quien dirige», «quienes juegan».',
      },
    ],
  },
  {
    title: 'Qué evitar',
    rules: [
      {
        source: GUIDE,
        text:
          'Degradados, efectos de vidrio, aspecto de tablero de control e indicadores repetidos que tapen el estado del juego.',
      },
      {
        source: GUIDE,
        text:
          'Achicar las ilustraciones, contar las bolillas que quedan o alternar el color de las filas de personas.',
      },
    ],
  },
]

export function StyleSection() {
  return (
    <Section
      id="estilo"
      intro="Una mesa de juego: cálida, lúdica y simple, para familias y amigos de edades mezcladas que juegan en una videollamada. El estado del juego se entiende siempre primero; la decoración acompaña. Las reglas marcadas como deducidas no están escritas en ningún lado: salen de mirar el código."
      title="Estilo"
    >
      <div className={css.panel}>
        <div className={css.rules} style={{ marginTop: 0 }}>
          {rules.map(group => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul className={css.list}>
                {group.rules.map(({ inferred, source, text }) => (
                  <li key={text}>
                    {text}{' '}
                    {inferred && <span className={css.tag}>deducida</span>}{' '}
                    <code className={css.source}>{source}</code>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
}
