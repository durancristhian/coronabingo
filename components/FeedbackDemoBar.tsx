/* PROTOTYPE: throwaway controls to review the feedback field. Do not merge. */
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'
import useRoom from '~/hooks/useRoom'
import { feedbackDemo } from '~/utils/sendFeedback'

const SCENES = [
  { href: '/room/demo/admin', label: 'Preparar sala' },
  { href: '/room/demo', label: 'Sala' },
  { href: '/room/demo/ana', label: 'Jugadora' },
  { href: '/room/demo/marta', label: 'Quien dirige' },
]

// Keeps the caret in the feedback field while the demo changes around it.
const keepFocus = (event: React.MouseEvent) => event.preventDefault()

export default function FeedbackDemoBar() {
  const { asPath } = useRouter()
  const { room } = useRoom()
  const [note, setNote] = useState('')

  useEffect(() => {
    feedbackDemo.onSent = message =>
      setNote(`Se enviaría: ${JSON.stringify(message)}`)
  }, [])

  return (
    <aside
      aria-label="Controles de la demo"
      style={{
        background: '#253149',
        borderRadius: 12,
        bottom: 8,
        color: '#fff',
        fontSize: 14,
        left: '50%',
        lineHeight: 1.4,
        maxWidth: 'calc(100vw - 16px)',
        padding: '6px 14px',
        position: 'fixed',
        transform: 'translateX(-50%)',
        width: 480,
        zIndex: 90,
      }}
    >
      <style>{'nextjs-portal { display: none }'}</style>
      <div className="flex flex-wrap" style={{ columnGap: 16 }}>
        <span style={{ padding: '6px 0' }}>Ver:</span>
        {SCENES.map(({ href, label }) => (
          <Link
            href={href}
            key={href}
            style={{
              padding: '6px 0',
              textDecoration: asPath === href ? 'underline' : 'none',
            }}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap" style={{ columnGap: 16 }}>
        <span style={{ padding: '6px 0' }}>Simular:</span>
        {room && (
          <button
            onClick={() => room.ref.update({ readyToPlay: !room.readyToPlay })}
            onMouseDown={keepFocus}
            style={{ padding: '6px 0', textDecoration: 'underline' }}
          >
            {room.readyToPlay ? 'Reiniciar partida' : 'Empieza la partida'}
          </button>
        )}
        <button
          onClick={() => {
            feedbackDemo.failNext = true
            setNote('El próximo envío va a fallar.')
          }}
          onMouseDown={keepFocus}
          style={{ padding: '6px 0', textDecoration: 'underline' }}
        >
          Falla el envío
        </button>
      </div>
      {note && <p style={{ overflowWrap: 'anywhere' }}>{note}</p>}
    </aside>
  )
}
