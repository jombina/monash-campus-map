// "What you can do" rows (pure). Each row starts the guided walkthrough of
// the same id (see guides.js); `action[0]` names a handler, `action[1]` is
// its argument.
export const TIPS = [
  { id: 'timetable', icon: 'calendar_month', title: 'Snap your timetable', line: 'Next class + when to leave', tint: 'bg-coral/20', iconColor: 'text-coral-ink', action: ['guide', 'timetable'] },
  { id: 'locate', icon: 'my_location', title: 'Snap where you are', line: 'Room sign or landmark', tint: 'bg-mint/70', iconColor: 'text-success', action: ['guide', 'locate'] },
  { id: 'event', icon: 'add_photo_alternate', title: 'Snap an event poster', line: 'Poster, WhatsApp or email screenshot', tint: 'bg-lavender/80', iconColor: 'text-periwinkle-deep', action: ['guide', 'event'] },
  { id: 'ask', icon: 'mic', title: 'Ask in rojak', line: 'Type or talk, it reads back', tint: 'bg-lavender/80', iconColor: 'text-periwinkle-deep', action: ['guide', 'ask'] },
  { id: 'weather', icon: 'rainy', title: 'Change the weather', line: 'See the least-exposed way', tint: 'bg-mint/70', iconColor: 'text-success', action: ['guide', 'weather'] },
]

export const runTip = (tip, handlers) => {
  const [name, ...args] = tip.action
  handlers[name](...args)
}
