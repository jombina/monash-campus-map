// A bundled sample photo as a File, so it goes through the normal upload.
export async function loadSampleFile({ src, name, type }) {
  const res = await fetch(src)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return new File([await res.blob()], name, { type })
}
