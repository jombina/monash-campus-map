import { useState } from 'react'
import ClassEditor from './ClassEditor.jsx'
import StartPicker from './StartPicker.jsx'
import { placePatch } from '../state/classes.js'

// The editor and the shared place picker, one sheet at a time. Day/time
// typed before "Change place" is kept while the place is picked.
export default function ClassEditFlow({ cls, isNew, places, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(cls)
  const [picking, setPicking] = useState(false)

  if (picking) {
    return (
      <StartPicker
        title="Where is this class?"
        searchAll
        places={places}
        destination={null}
        onPick={(p) => { setDraft((d) => ({ ...d, ...placePatch(p) })); setPicking(false) }}
        onClose={() => setPicking(false)}
      />
    )
  }
  return (
    <ClassEditor
      key={draft.room ?? ''}
      cls={draft}
      isNew={isNew}
      onChangePlace={(form) => { setDraft((d) => ({ ...d, ...form })); setPicking(true) }}
      onSave={(form) => onSave({ ...diffPlace(cls, draft), ...form })}
      onDelete={onDelete}
      onClose={onClose}
    />
  )
}

// Only the place fields the student actually changed go into the edit.
const PLACE_KEYS = ['room', 'placeId', 'lat', 'lng', 'level', 'building', 'resolved', 'needsPlace']
const diffPlace = (before, after) =>
  Object.fromEntries(PLACE_KEYS.filter((k) => after[k] !== before[k]).map((k) => [k, after[k]]))
