import { AnalyticsBackgroundKey } from '~/interfaces/analytics/Events'

export interface Background {
  key: AnalyticsBackgroundKey
  type: 'color' | 'img'
  value: string[] | string
}

export interface BackgroundCellContextValue {
  backgroundCell: Background
  setBackgroundCell: (background: Background) => boolean
}
