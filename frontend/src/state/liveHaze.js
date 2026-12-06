// Pure rule: live weather is Haze when PM2.5 is above the "unhealthy" line
// and it is not raining. Rain wins over haze; haze wins over hot.
export const HAZE_PM25 = 55

export const HAZE_LINE = 'Hazy air, wear a mask outside'

export function withHaze(data, pm25) {
  if (!data || !Number.isFinite(pm25)) return data
  if (data.mode === 'Rain' || data.mode === 'Haze') return data
  if (pm25 <= HAZE_PM25) return data
  return { ...data, mode: 'Haze', pm25, line: HAZE_LINE }
}
