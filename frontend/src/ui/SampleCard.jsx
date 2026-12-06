// Judge mode's sample photo for one Snap option: a thumbnail labelled
// "Sample"; tapped, the full image with "Use this photo".
export function SampleThumb({ sample, disabled, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      aria-label={`Sample: ${sample.alt}`}
      className="btn-spring min-h-[64px] rounded-lg bg-white/90 border border-white p-gutter-xs flex items-center gap-gutter-sm text-left disabled:opacity-50"
    >
      <img src={sample.src} alt="" className="w-14 h-14 rounded-md object-cover shrink-0" />
      <span className="flex-1 text-label-md font-semibold text-ink">Sample</span>
      <span className="icon text-[20px] text-ink-2 pr-gutter-xs" aria-hidden="true">chevron_right</span>
    </button>
  )
}

export function SamplePreview({ sample, busy, onUse }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      <img src={sample.src} alt={sample.alt} className="w-full max-h-[48vh] object-contain rounded-lg bg-white/90 border border-white" />
      <button type="button" onClick={onUse} disabled={busy} className="btn-spring min-h-[48px] rounded-full bg-periwinkle-deep text-white text-label-md font-semibold disabled:opacity-50">
        Use this photo
      </button>
    </div>
  )
}
