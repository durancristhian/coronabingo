import { Room } from '~/interfaces/models/Room'

/**
 * Only a physical draw has the button. A tab with an earlier release can still
 * save confetti in an online draw, or balloons: nobody could stop them here.
 */
export const hasHostConfetti = ({
  bingoSpinner,
  confettiType,
}: Pick<Room, 'bingoSpinner' | 'confettiType'>) =>
  !bingoSpinner && confettiType === 'confetti'
