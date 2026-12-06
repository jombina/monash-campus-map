import { useCallback } from 'react'

export function useRipple() {
  return useCallback((e) => {
    const btn = e.currentTarget
    const rect = btn.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height)
    const dot = document.createElement('span')
    dot.className = 'ripple-circle'
    Object.assign(dot.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: `${(e.clientX ? e.clientX - rect.left : rect.width / 2) - size / 2}px`,
      top: `${(e.clientY ? e.clientY - rect.top : rect.height / 2) - size / 2}px`,
    })
    btn.appendChild(dot)
    setTimeout(() => dot.remove(), 550)
  }, [])
}
