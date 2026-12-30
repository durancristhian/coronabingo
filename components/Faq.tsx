import React, { ReactNode } from 'react'
import Band from '~/components/Band'
import { ChevronDownIcon } from '~/components/icons'

interface Props {
  questions: { answer: ReactNode; id: string; question: string }[]
  title: string
}

/** The first answer starts open, so it is clear that the others open too. */
export default function Faq({ questions, title }: Props) {
  return (
    <Band className="cb-band--split" color="lilac" id="faq">
      <h2 className="cb-band-title" id="faq-title">
        {title}
      </h2>
      <div className="cb-faq">
        {questions.map(({ answer, id, question }, index) => (
          <details className="cb-faq-item" key={id} open={index === 0}>
            <summary className="cb-faq-question">
              <span>{question}</span>
              <ChevronDownIcon />
            </summary>
            <p className="cb-faq-answer">{answer}</p>
          </details>
        ))}
      </div>
    </Band>
  )
}
