import { KeyboardEvent } from 'react'

/** Holding Enter clicks a focused button again and again; count it once. */
export default function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.repeat && event.key === 'Enter') event.preventDefault()
}
