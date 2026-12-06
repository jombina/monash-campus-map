// "What you can do" rows (pure). `action[0]` names a handler, `action[1]` is
// its argument.
export const TIPS = [
  { id: 'timetable', icon: 'calendar_month', title: 'Snap your timetable', line: 'Next class + when to leave', tint: 'bg-coral/20', iconColor: 'text-coral-ink', action: ['snap', 'timetable'] },
  { id: 'locate', icon: 'my_location', title: 'Snap where you are', line: 'Room sign or landmark', tint: 'bg-mint/70', iconColor: 'text-success', action: ['snap', 'locate'] },
  { id: 'event', icon: 'add_photo_alternate', title: 'Snap an event poster', line: 'Poster, WhatsApp or email screenshot', tint: 'bg-lavender/80', iconColor: 'text-periwinkle-deep', action: ['snap', 'event'] },
  { id: 'ask', icon: 'mic', title: 'Ask in rojak', line: 'Type or talk, it reads back', tint: 'bg-lavender/80', iconColor: 'text-periwinkle-deep', action: ['ask'] },
  { id: 'weather', icon: 'rainy', title: 'Change the weather', line: 'See the least-exposed way', tint: 'bg-mint/70', iconColor: 'text-success', action: ['weather'] },
]

export const runTip = (tip, handlers) => {
  const [name, ...args] = tip.action
  handlers[name](...args)
}
