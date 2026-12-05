import { useState } from 'react'

// Clarification card (Stitch state 8): ONE follow-up question listing what
// is known and what is missing; the answer is a normal sentence (Manglish
// ok, e.g. "6-3-04, 10 to 12") merged and re-sent.
export default function ClarifyCard({ question, onAnswer, known = [] }) {
  const [text, setText] = useState('')
  return (
    <div className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md flex flex-col gap-gutter-sm">
      <p className="text-sheet-title font-extrabold text-ink">{question}</p>
      {known.length > 0 && (
        <div className="flex flex-wrap gap-gutter-xs">
          {known.map((k) => (
            <span key={k} className="px-gutter-sm py-gutter-xs rounded-full bg-mint text-label-sm font-semibold text-ink">
              {k}
            </span>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          onAnswer(text.trim())
          setText('')
        }}
        className="flex items-center gap-gutter-sm"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your answer, e.g. 6-3-04, 10 to 12"
          aria-label="Your answer"
          className="flex-1 min-w-0 min-h-[44px] rounded-full bg-white/95 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
        />
        <button
          type="submit"
          className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-periwinkle-deep text-white text-label-md font-semibold shrink-0"
        >
          Send
        </button>
      </form>
    </div>
  )
}
