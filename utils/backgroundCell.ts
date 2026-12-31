import { Cell } from '~/interfaces/contexts/BackgroundCell'

const INCLUDED_BACKGROUND_CELL_ASSETS: Record<string, string> = {
  'coronavirus.gif': 'coronavirus.28e4692f.webp',
}

function getBackgroundCellImageUrl(value: string) {
  const asset = INCLUDED_BACKGROUND_CELL_ASSETS[value] || value

  return `/background-cells/${asset}`
}

const COLORS: Record<string, string> = {
  blue: 'bg-blue-300',
  green: 'bg-green-300',
  indigo: 'bg-indigo-300',
  orange: 'bg-orange-300',
  pink: 'bg-pink-300',
  purple: 'bg-purple-300',
  teal: 'bg-teal-300',
  yellow: 'bg-yellow-300',
}

// Several links can share the field. A comma separates them only before another
// address or at the end, because links have commas too. JPEG data starts with /9j/.
const LINK_SEPARATOR = /,[\s,]*(?=["']?(?:https?:|data:|\/(?!9j\/))|$)/i

/** Quoted so CSS accepts any character. A link may already come in quotes. */
const customImage = (link: string) =>
  `url(${JSON.stringify(link.trim().replace(/^(["'])(.*)\1$/, '$2'))})`

export function getBackgroundCellAppearance({ type, value }: Cell, index = 0) {
  // Earlier versions saved the links already cut at every comma.
  const values =
    type === 'url'
      ? value.toString().split(LINK_SEPARATOR)
      : ([] as string[]).concat(value)
  const selectedValue = values[index % values.length]

  return {
    className: type === 'color' ? COLORS[selectedValue] : undefined,
    style: {
      ...(type === 'img' && {
        backgroundImage: `url(${getBackgroundCellImageUrl(selectedValue)})`,
      }),
      ...(type === 'url' && {
        backgroundImage: customImage(selectedValue),
      }),
    },
  }
}
