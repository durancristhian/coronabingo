export const printableKitPath = '/cartones-de-bingo-para-imprimir'

/** Pages whose English address is not the Spanish one after `/en`. */
export const englishPaths: Record<string, string> = {
  [printableKitPath]: '/printable-bingo-cards',
}

/** The address of a page in a language, without the language prefix. */
export const localizedPath = (path: string, lang?: string) =>
  (lang === 'en' && englishPaths[path]) || path
