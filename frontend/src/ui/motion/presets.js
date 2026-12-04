// Shared motion values. MotionConfig reducedMotion="user" (main.jsx) turns
// transforms off for prefers-reduced-motion; opacity still fades.

export const sheetSpring = { type: 'spring', duration: 0.38, bounce: 0.22 }

export const sheetMotion = {
  initial: { y: 48, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: 48, opacity: 0 },
  transition: sheetSpring,
}

export const press = { whileTap: { scale: 0.96 }, transition: { type: 'spring', stiffness: 520, damping: 26 } }

export const staggerList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } },
}

export const staggerItem = {
  hidden: { y: 14, opacity: 0 },
  show: { y: 0, opacity: 1, transition: { type: 'spring', duration: 0.36, bounce: 0.2 } },
}

export const toastMotion = {
  initial: { y: 24, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: 24, opacity: 0 },
  transition: { type: 'spring', duration: 0.32, bounce: 0.18 },
}
