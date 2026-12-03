import { useRipple } from './useRipple.js'

export default function ActionButton({ icon, label, busy, disabled, onPress }) {
  const ripple = useRipple()
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy}
      disabled={disabled}
      onClick={(e) => {
        ripple(e)
        onPress()
      }}
      className={`${busy ? 'coral-busy' : 'coral-pulse'} glass-coral relative overflow-hidden w-[88px] h-[88px] rounded-full flex flex-col items-center justify-center gap-1 transition-transform duration-180 hover:scale-[1.04] active:scale-[0.94] disabled:cursor-wait`}
    >
      <span className="icon text-[28px]">{icon}</span>
      <span className="text-label-lg font-semibold">{label}</span>
    </button>
  )
}
