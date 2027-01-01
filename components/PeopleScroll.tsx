import { ReactNode, useEffect, useRef, useState } from 'react'

const WHOLE_PEOPLE = 5

interface Props {
  children: ReactNode
  /** How many elements with `data-person` are inside. */
  count: number
  label: string
}

/** Shows everyone. Past five, half of the sixth says that the list scrolls. */
export default function PeopleScroll({ children, count, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  const scrolls = count > WHOLE_PEOPLE

  useEffect(() => {
    const box = ref.current
    if (!box || !scrolls) return
    const measure = () => {
      const sixth = box.querySelectorAll('[data-person]')[WHOLE_PEOPLE]
      const { height, top } = sixth.getBoundingClientRect()
      const start = box.getBoundingClientRect().top - box.scrollTop
      setHeight(Math.round(top - start + height / 2))
    }
    measure()
    // Long names take more lines in a narrower window.
    const observer = new ResizeObserver(measure)
    observer.observe(box.firstElementChild as Element)
    return () => observer.disconnect()
  }, [count, scrolls])

  if (!scrolls) return <div>{children}</div>

  return (
    <div
      aria-label={label}
      className="cb-people-scroll"
      ref={ref}
      role="group"
      // A list with headings would push the button out of a phone.
      style={{ maxHeight: height && `min(${height}px, 40vh)` }}
      // Safari cannot reach a scroll area with the keyboard otherwise.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      <div>{children}</div>
    </div>
  )
}
