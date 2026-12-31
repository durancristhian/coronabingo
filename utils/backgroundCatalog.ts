import { AnalyticsBackgroundKey } from '~/interfaces/analytics/Events'

interface BackgroundCellOption {
  analyticsKey: Exclude<AnalyticsBackgroundKey, 'custom_url'>
  type: string
  value: string[] | string
}

export const BACKGROUND_CELL_VALUES: BackgroundCellOption[] = [
  {
    analyticsKey: 'yellow',
    type: 'color',
    value: 'yellow',
  },
  {
    analyticsKey: 'blue',
    type: 'color',
    value: 'blue',
  },
  {
    analyticsKey: 'orange',
    type: 'color',
    value: 'orange',
  },
  {
    analyticsKey: 'green',
    type: 'color',
    value: 'green',
  },
  {
    analyticsKey: 'multicolor',
    type: 'color',
    value: ['indigo', 'pink', 'purple', 'teal'],
  },
  {
    analyticsKey: 'pikachu',
    type: 'img',
    value: 'pokemon/025.png',
  },
  {
    analyticsKey: 'pokemon',
    type: 'img',
    value: [
      'pokemon/001.png',
      'pokemon/004.png',
      'pokemon/007.png',
      'pokemon/129.png',
    ],
  },
  {
    analyticsKey: 'cremona',
    type: 'img',
    value: 'cremona.png',
  },
  {
    analyticsKey: 'covid_19',
    type: 'img',
    value: 'coronavirus.gif',
  },
  {
    analyticsKey: 'clippy',
    type: 'img',
    value: 'clippy.png',
  },
  {
    analyticsKey: 'ghana_pallbearers',
    type: 'img',
    value: [
      'pallbearers/pallbearer-1.png',
      'pallbearers/pallbearer-2.png',
      'pallbearers/pallbearer-3.png',
      'pallbearers/pallbearer-4.png',
    ],
  },
  {
    analyticsKey: 'frameworks',
    type: 'img',
    value: [
      'frameworks/react.png',
      'frameworks/angular.png',
      'frameworks/vue.png',
      'frameworks/svelte.png',
    ],
  },
  {
    analyticsKey: 'kun_aguero',
    type: 'img',
    value: 'kun-aguero.jpg',
  },
]
