import { Background } from '../interfaces/contexts/BackgroundCell'

/** The default goes first. Then, the most kept ones and the newest ones. */
export const BACKGROUNDS: Background[] = [
  {
    key: 'yellow',
    type: 'color',
    value: 'yellow',
  },
  {
    key: 'multicolor',
    type: 'color',
    value: ['indigo', 'pink', 'purple', 'teal'],
  },
  {
    key: 'christmas',
    type: 'img',
    value: [
      'christmas/tree.svg',
      'christmas/gift.svg',
      'christmas/bauble.svg',
      'christmas/hat.svg',
    ],
  },
  {
    key: 'party',
    type: 'img',
    value: [
      'party/balloon.svg',
      'party/cake.svg',
      'party/hat.svg',
      'party/firework.svg',
    ],
  },
  {
    key: 'pets',
    type: 'img',
    value: ['pets/dog.svg', 'pets/cat.svg', 'pets/rabbit.svg', 'pets/bird.svg'],
  },
  {
    key: 'hearts',
    type: 'img',
    value: [
      'hearts/coral.svg',
      'hearts/yellow.svg',
      'hearts/purple.svg',
      'hearts/green.svg',
    ],
  },
  {
    key: 'fruits',
    type: 'img',
    value: [
      'fruits/watermelon.svg',
      'fruits/banana.svg',
      'fruits/strawberry.svg',
      'fruits/grapes.svg',
    ],
  },
  {
    key: 'football',
    type: 'img',
    value: [
      'football/ball.svg',
      'football/shirt.svg',
      'football/cup.svg',
      'football/cards.svg',
    ],
  },
  {
    key: 'pikachu',
    type: 'img',
    value: 'pokemon/025.png',
  },
  {
    key: 'clippy',
    type: 'img',
    value: 'clippy.png',
  },
  {
    key: 'pokemon',
    type: 'img',
    value: [
      'pokemon/001.png',
      'pokemon/004.png',
      'pokemon/007.png',
      'pokemon/129.png',
    ],
  },
  {
    key: 'covid_19',
    type: 'img',
    // Not a file any more, but what earlier versions saved in each browser.
    value: 'coronavirus.gif',
  },
  {
    key: 'ghana_pallbearers',
    type: 'img',
    value: [
      'pallbearers/pallbearer-1.png',
      'pallbearers/pallbearer-2.png',
      'pallbearers/pallbearer-3.png',
      'pallbearers/pallbearer-4.png',
    ],
  },
  {
    key: 'blue',
    type: 'color',
    value: 'blue',
  },
  {
    key: 'green',
    type: 'color',
    value: 'green',
  },
  {
    key: 'kun_aguero',
    type: 'img',
    value: 'kun-aguero.jpg',
  },
]

export const DEFAULT_BACKGROUND = BACKGROUNDS[0]

/** Anything else that was saved, such as a link or a removed background, gives the default. */
export const findBackground = (saved: unknown): Background => {
  const { type, value } = (saved || {}) as Partial<Background>

  return (
    BACKGROUNDS.find(
      background =>
        background.type === type && String(background.value) === String(value),
    ) || DEFAULT_BACKGROUND
  )
}
