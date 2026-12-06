// What each `screen` name in guides.js means, as calls on the app's own
// openers (so this stays free of React and the DOM).
export function applyScreen(name, { closeAll, openSnap, openAsk }) {
  if (name === 'closed') closeAll()
  else if (name === 'ask') openAsk()
  else if (name?.startsWith('snap:')) openSnap(name.slice(5))
}
