// Runs in the browser. A plain string, because the compiler adds helpers the page doesn't have.
export const CUT_LOGO = `(async () => {
  const image = new Image(); image.src = SOURCE; await image.decode()
  const w = image.naturalWidth, h = image.naturalHeight
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
  const draw = canvas.getContext('2d'); draw.drawImage(image, 0, 0)
  const data = draw.getImageData(0, 0, w, h), p = data.data
  const at = (x, y) => (y * w + x) * 4
  const corners = [at(2, 2), at(w - 3, 2), at(2, h - 3), at(w - 3, h - 3)]
  if (corners.some((i) => p[i + 3] < 250)) return null
  const back = [0, 1, 2].map((c) => corners.reduce((sum, i) => sum + p[i + c], 0) / 4)
  const far = (i) => Math.max(Math.abs(p[i] - back[0]), Math.abs(p[i + 1] - back[1]), Math.abs(p[i + 2] - back[2]))
  if (corners.some((i) => far(i) > 14)) return null
  const seen = new Uint8Array(w * h), todo = []
  for (let x = 0; x < w; x++) todo.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) todo.push(y * w, y * w + w - 1)
  while (todo.length) {
    const n = todo.pop()
    if (seen[n]) continue
    const away = far(n * 4)
    if (away > 70) continue
    seen[n] = 1
    if (away > 26) { p[n * 4 + 3] = Math.round(255 * (away - 26) / 44); continue }
    p[n * 4 + 3] = 0
    const x = n % w
    if (x) todo.push(n - 1)
    if (x < w - 1) todo.push(n + 1)
    if (n >= w) todo.push(n - w)
    if (n < w * (h - 1)) todo.push(n + w)
  }
  let left = w, right = 0, top = h, bottom = 0, solid = 0, dark = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = at(x, y)
    if (p[i + 3] < 40) continue
    solid++
    if (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11 < 70) dark++
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  // Nearly nothing or nearly everything left means the picture isn't a logo on a flat color.
  if (solid < w * h * 0.02 || solid > w * h * 0.97) return null
  draw.putImageData(data, 0, 0)
  const small = document.createElement('canvas'); small.width = right - left + 1; small.height = bottom - top + 1
  small.getContext('2d').drawImage(canvas, -left, -top)
  return { url: small.toDataURL('image/png'), dark: dark / solid }
})()`
