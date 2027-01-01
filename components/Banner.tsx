import { ReactNode } from 'react'
import Container from '~/components/Container'

interface Props {
  children: ReactNode
}

/** Above the header, to tell a test version from the real one. */
export default function Banner({ children }: Props) {
  return (
    <div className="cb-banner bg-purple-200 px-4 py-2">
      <Container size="large">
        <div className="flex items-center justify-center">{children}</div>
      </Container>
    </div>
  )
}
