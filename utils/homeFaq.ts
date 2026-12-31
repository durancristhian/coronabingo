import ticketsMetadata from '~/public/tickets-metadata.json'

/** In the order shown by the homepage and its Markdown version. */
export const homeFaqQuestions = [
  'free',
  'players',
  'invite',
  'join',
  'draw',
  'win',
  'remote',
  'printable',
] as const

/** What the answers fill in, so the limit always matches the cards. */
export const homeFaqValues = { max: ticketsMetadata.maxPlayers }
