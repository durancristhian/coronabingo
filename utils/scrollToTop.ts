import { prefersReducedMotion } from './prefersReducedMotion'

export function scrollToTop() {
  window.scroll({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    top: 0,
    left: 0,
  })
}
