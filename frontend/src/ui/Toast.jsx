// Undo toast: 3s, one line + underlined action.
export default function Toast({ children, actionLabel, onAction }) {
  if (!children) return null
  return (
    <div className="flex justify-center px-gutter-lg">
      <div className="glass-strong rounded-full px-gutter-md py-gutter-xs flex items-center gap-gutter-sm">
        <span className="text-label-sm font-semibold text-ink">{children}</span>
        {actionLabel && (
          <button type="button" onClick={onAction} className="text-label-sm font-semibold text-periwinkle-deep underline">
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}
