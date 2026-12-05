import { newClassKey } from '../classes.js'

// The student's own class changes: edit, delete, or add one a scan
// couldn't read. Stored as edits by class key so they win over a rescan.
export function makeClassActions(dispatch) {
  const editClass = (key, patch) => dispatch({ type: 'classEdit', key, patch })
  const deleteClass = (key) => dispatch({ type: 'classEdit', key, patch: { deleted: true } })
  const addClass = (classEdits, cls, unreadIndex = null) => {
    dispatch({ type: 'classEdit', key: newClassKey(classEdits), patch: cls })
    if (unreadIndex != null) dispatch({ type: 'unreadDone', index: unreadIndex })
  }
  return { editClass, deleteClass, addClass }
}
