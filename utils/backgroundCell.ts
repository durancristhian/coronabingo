import { Background } from '~/interfaces/contexts/BackgroundCell'

/**
 * Browsers keep these pictures for a week. When one is drawn again, raise this
 * number, here and in every `?v=` of the stylesheets, so that everyone sees it.
 */
export const PICTURES_VERSION = 2

const CLASSES: Record<string, string> = {
  blue: 'bg-blue-300',
  green: 'bg-green-300',
  indigo: 'bg-indigo-300',
  pink: 'bg-pink-300',
  purple: 'bg-purple-300',
  teal: 'bg-teal-300',
  yellow: 'bg-yellow-300',
  'coronavirus.gif': 'cb-background-coronavirus',
}

export function getBackgroundCellAppearance({ value }: Background, index = 0) {
  const values = ([] as string[]).concat(value)
  const selectedValue = values[index % values.length]
  const className = CLASSES[selectedValue]

  return {
    className,
    style: className
      ? undefined
      : {
          backgroundImage: `url(/background-cells/${selectedValue}?v=${PICTURES_VERSION})`,
        },
  }
}
