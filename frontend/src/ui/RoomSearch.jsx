import { useState } from 'react'

export default function RoomSearch({ onSearch }) {
  const [text, setText] = useState('')
  const [missed, setMissed] = useState(false)

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setMissed(!(await onSearch(text)))
      }}
      className={`glass rounded-full px-3 py-2 flex items-center gap-2 ${missed ? 'ring-2 ring-coral' : ''}`}
    >
      <span className="icon text-[18px] text-periwinkle">search</span>
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setMissed(false)
        }}
        placeholder="Room, e.g. 6307"
        aria-label="Find a room"
        className="flex-1 min-w-0 bg-transparent outline-none text-body-md placeholder:text-ink-2"
      />
    </form>
  )
}
