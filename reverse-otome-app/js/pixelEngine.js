import { basePalette, baseBodyNude, baseUnderwear, expressions } from './baseAssets.js'

export function normalizeGrid(rows = [], width = 44, height = 68) {
  return Array.from({ length: height }, (_, i) =>
    String(rows[i] ?? '')
      .slice(0, width)
      .padEnd(width, '.'),
  )
}
export function toHSL(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255)
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2
  const h = !d ? 0 : max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(h * 60 + 360) % 360, d ? (100 * d) / (1 - Math.abs(2 * l - 1)) : 0, l * 100]
}
export function hexColor(h, s, l) {
  l = Math.max(0, Math.min(1, l / 100))
  const a = (s / 100) * Math.min(l, 1 - l)
  return (
    '#' +
    [0, 8, 4]
      .map((n) => {
        const k = (n + (h + 360) / 30) % 12
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  )
}
export function derivePixelRamp(hex, kind) {
  const [h, s, l] = toHSL(hex)
  const tone = (dh, dl) => hexColor(h + dh, s, l + dl)
  return kind === 'hair'
    ? {
        H: tone(-12, -36),
        h: tone(-6, -18),
        m: hex,
        l: tone(8, 20),
        b: tone(-3, -7),
        d: tone(-9, -25),
        v: tone(5, 10),
      }
    : { E: tone(-6, -30), e: hex, i: tone(10, 24), w: '#ffffff' }
}
export function paint(canvas, rows, palette, x = 0, y = 0) {
  const ctx = canvas.getContext('2d')
  rows.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      const color = palette[line[i]]
      if (line[i] === '.' || !color) continue
      ctx.fillStyle = color
      ctx.fillRect(i + x, j + y, 1, 1)
    }
  })
}
export function drawDoll(canvas, c, hair, suit, scale = 2) {
  canvas.width = 176
  canvas.height = 272
  canvas.style.width = 44 * scale + 'px'
  canvas.style.height = 68 * scale + 'px'
  const hairColors = { ...hair.palette, ...derivePixelRamp(c.hairColorHex, 'hair') }
  const eyes = { ...basePalette, ...derivePixelRamp(c.eyeColorHex, 'eye') }
  function layer(asset, key, palette = asset?.palette, hat = 0) {
    if (!asset?.[key]) return
    const [x, y] = asset.offsets?.[key] ?? [0, 0]
    const hd = asset[key].length === 272,
      ctx = canvas.getContext('2d')
    ctx.save()
    if (!hd) ctx.scale(4, 4)
    paint(canvas, hd ? asset[key] : normalizeGrid(asset[key]), palette, x, y + hat * (hd ? 4 : 1))
    ctx.restore()
  }
  layer(suit, 'outfitBack')
  layer(hair, 'hairBack', hairColors)
  paint(canvas, baseBodyNude, basePalette)
  if (!suit?.hideUnderwear) paint(canvas, baseUnderwear, basePalette)
  paint(canvas, expressions[c.expression], eyes)
  layer(suit, 'outfitMain')
  layer(hair, 'hairFront', hairColors)
  layer(suit, 'neckOverlay')
  layer(suit, 'headAcc', suit?.palette, hair.accAnchor?.hatY || 0)
}
