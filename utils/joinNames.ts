/** "Ana, Beto e Inés", as each language joins a list. */
export const joinNames = (names: string[], language: string) =>
  new Intl.ListFormat(language, { type: 'conjunction' }).format(names)
