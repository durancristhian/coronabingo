/** The first sheet of cards. Outside /print-kits, which is not indexed. */
export const printKitPreviews = {
  es: '/kit-previews/cartones-de-bingo-del-1-al-90-para-imprimir.webp',
  en: '/kit-previews/printable-bingo-cards-1-90.webp',
}

export const printKitPreviewUrl = (lang: string) =>
  printKitPreviews[lang === 'en' ? 'en' : 'es']

/** An A4 sheet. */
export const previewSize = { width: 1000, height: 1414 }
