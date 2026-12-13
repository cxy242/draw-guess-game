import { basePalette, baseBodyNude, baseUnderwear, expressions } from './baseAssets.js?v=2'
import { art, paletteRoom } from './roomData.js?v=2'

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
// Keep one raster per layer, not one per outfit/colour combination.
// Weak keys let custom assets and temporary animation layers be collected.
const layers = new WeakMap()
export function paint(canvas, rows, palette, x = 0, y = 0) {
  let entry = layers.get(rows)
  const colors = JSON.stringify(palette)
  if (!entry || entry.colors !== colors) {
    const tile = document.createElement('canvas')
    tile.width = rows[0].length
    tile.height = rows.length
    const ctx = tile.getContext('2d')
    // A single canvas upload avoids thousands of fillStyle/fillRect calls
    // when opening the wardrobe for the first time.
    const pixels = ctx.createImageData(tile.width, tile.height)
    const rgb = Object.create(null)
    for (const [key, hex] of Object.entries(palette)) rgb[key] = parseInt(hex.slice(1), 16)
    let offset = 0
    for (const row of rows) {
      for (let i = 0; i < row.length; i++, offset += 4) {
        if (row[i] === '.') continue
        const n = rgb[row[i]]
        if (n === undefined) continue
        pixels.data[offset] = n >> 16
        pixels.data[offset + 1] = (n >> 8) & 255
        pixels.data[offset + 2] = n & 255
        pixels.data[offset + 3] = 255
      }
    }
    ctx.putImageData(pixels, 0, 0)
    entry = { tile, colors }
    layers.set(rows, entry)
  }
  const target = canvas.getContext('2d')
  target.imageSmoothingEnabled = false
  target.drawImage(entry.tile, x, y)
}
export function drawDoll(canvas, c, hair, suit, scale = 2, body = baseBodyNude) {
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
  paint(canvas, body, basePalette)
  if (!suit?.hideUnderwear) paint(canvas, baseUnderwear, basePalette)
  paint(canvas, expressions[c.expression], eyes)
  layer(suit, 'outfitMain')
  layer(hair, 'hairFront', hairColors)
  layer(suit, 'neckOverlay')
  layer(suit, 'headAcc', suit?.palette, hair.accAnchor?.hatY || 0)
}

// Poses use 88 × 136 design units. Cache static layers and redraw only the moving joints and props.
function surface() {
  const el = document.createElement('canvas')
  el.width = 176
  el.height = 272
  return el
}
const spriteCache = new Map()
function sprite(name) {
  if (!spriteCache.has(name)) {
    const el = document.createElement('canvas'),
      rows = art[name]
    el.width = rows[0].length
    el.height = rows.length
    paint(el, rows, paletteRoom)
    spriteCache.set(name, el)
  }
  return spriteCache.get(name)
}
function picture(ctx, name, x, y, w) {
  const img = sprite(name)
  ctx.drawImage(img, x - w / 2, y - (w * img.height) / img.width / 2, w, (w * img.height) / img.width)
}
function path(ctx, color, width, ...pts) {
  ctx.beginPath()
  ctx.moveTo(...pts[0])
  for (const point of pts.slice(1)) ctx.lineTo(...point)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}
// Draw each tapered sleeve in its own local coordinates. Cuffs turn with the forearm.
function segment(ctx, a, b, r1, r2, cloth, cuff) {
  const [edge, shadow, main, light] = cloth,
    len = Math.hypot(b[0] - a[0], b[1] - a[1])
  ctx.save()
  ctx.translate(...a)
  ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]))
  ctx.beginPath()
  ctx.moveTo(0, -r1)
  ctx.quadraticCurveTo(len * 0.62, -r2 - 0.55, len, -r2)
  ctx.quadraticCurveTo(len + r2 * 1.6, 0, len, r2)
  ctx.lineTo(0, r1)
  ctx.quadraticCurveTo(-r1 * 1.65, 0, 0, -r1)
  ctx.closePath()
  ctx.fillStyle = main
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.lineWidth = 0.78
  ctx.stroke()
  path(ctx, shadow, 0.88, [0, r1 - 0.72], [len - 1, r2 - 0.65])
  path(ctx, light, 0.75, [1, -r1 + 0.9], [len * 0.68, -r2 + 0.9])
  if (cuff) {
    path(ctx, shadow, 0.9, [len - 5, r2 - 1], [len - 2, -0.5])
    path(ctx, shadow, 3, [len, -r2], [len, r2])
    path(ctx, light, 1.6, [len, -r2 + 0.2], [len, r2 - 0.2])
  }
  ctx.restore()
}
const skin = [basePalette.K, basePalette.t, basePalette.p, basePalette.p]
function limb(ctx, side, [wx, wy, ex, ey], suit) {
  const shoulder = [44 + side * 11, 39],
    elbow = [ex, ey],
    wrist = [wx, wy]
  const code = Number(suit?.id.split('_')[1]),
    p = suit?.palette
  const bare = !suit || [3, 12, 13].includes(code),
    short = [4, 5, 6].includes(code)
  const fabric = [
    p?.k || p?.K || skin[0],
    p?.d || p?.t || '#ada7b3',
    p?.m || '#dfdce2',
    p?.l || p?.m || '#eee',
  ]
  const white = ['#867483', '#c6bcc2', '#f5f1eb', '#fffefd']
  const cloth = [10, 17, 18].includes(code) ? white : fabric
  const width = [1, 8, 14, 16, 17, 18].includes(code) ? 4 : 2.95
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const off = [17, 18].includes(code)
  const from = off ? [(shoulder[0] * 2 + ex) / 3, 43] : shoulder
  if (off) segment(ctx, shoulder, from, 2.3, 2.1, code === 18 ? skin : fabric)
  segment(ctx, from, elbow, bare ? 2.05 : width * 0.86, bare ? 1.8 : width, bare ? skin : cloth, short)
  const rolled = code === 14
  const end = rolled ? [(wx * 2 + ex) / 3, (wy * 2 + ey) / 3] : wrist
  if (rolled) segment(ctx, end, wrist, 1.9, 1.55, skin)
  if (bare || short) segment(ctx, elbow, wrist, 1.85, 1.4, skin)
  else segment(ctx, elbow, end, width * 0.89, code === 18 ? 4.5 : width * 0.76, cloth, true)
  if (code === 16)
    path(ctx, '#c5bcca', 0.65, [from[0] - 1, 44], [ex + 1, 48], [ex - 1, 48], [from[0] + 1, 44])
  const angle = Math.atan2(wy - ey, wx - ex)
  return [wx + Math.cos(angle) * 2, wy + Math.sin(angle) * 2]
}
function hand(ctx, [x, y], side, pose, beat) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(side, 1)
  if (pose === '挥手' && side === 1) {
    ctx.rotate(0.18 + beat * 0.43)
    // Fingers stay close on a small, relaxed wave.
    ctx.beginPath()
    ctx.moveTo(-1.35, 1.3)
    ctx.lineTo(-2.8, -1.4)
    ctx.quadraticCurveTo(-3.4, -3, -1.5, -2)
    for (let i = 0; i < 3; i++) {
      const x = -1.4 + i * 1.15,
        h = i === 1 ? -5.4 : -4.65
      ctx.lineTo(x, h + 1)
      ctx.quadraticCurveTo(x + 0.5, h - 0.5, x + 1.12, h + 1)
    }
    ctx.lineTo(1.8, -0.7)
    ctx.lineTo(1.25, 1.5)
    ctx.fillStyle = basePalette.p
    ctx.fill()
    ctx.strokeStyle = basePalette.K
    ctx.lineWidth = 0.65
    ctx.stroke()
    path(ctx, basePalette.t, 1, [-1, -0.6], [1, 0.8])
  } else if (pose === '行礼') {
    ctx.rotate(side * 0.22)
    segment(ctx, [1, 0], [-4, 0], 1.65, 1.1, skin)
  } else if (pose === '比心') {
    path(ctx, basePalette.K, 2.5, [-2.4, -0.8], [-1, -2.1], [0.7, -1.5], [0.8, 0.3], [-2.4, 2.6])
    path(ctx, basePalette.p, 1.25, [-2.4, -0.8], [-1, -2.1], [0.7, -1.5], [0.8, 0.3], [-2.4, 2.6])
  } else {
    ctx.rotate(-0.26)
    ctx.fillStyle = basePalette.p
    ctx.strokeStyle = basePalette.K
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.roundRect(-2.1, -1.95, 4.2, 3.8, 1.55)
    ctx.fill()
    ctx.stroke()
    path(ctx, basePalette.t, 1.2, [-1.45, 0.65], [1.16, 0.95])
    path(ctx, basePalette.b, 1.55, [-1.2, 0.46], [-2.38, -1])
  }
  ctx.restore()
}
const twoHands = [
  '纪念物',
  '行礼',
  '托腮',
  '比心',
  '玩手机',
  '学习',
  '抱抱',
  '抱玩偶',
  '拍照',
  '喝茶',
  '捧花',
  '收礼',
  '许愿',
  '吃东西',
  '害羞',
]
export function actorRenderer(
  canvas,
  c,
  hair,
  suit,
  { action, pet = 'cat', food = 'cake', scale = 2, toy = 'bear', enter = false },
) {
  const live = twoHands.includes(action) || ['挥手', '跳舞', '伸懒腰'].includes(action)
  const wink = surface(),
    still = surface(),
    ctx = canvas.getContext('2d')
  canvas.width = 176
  canvas.height = 272
  canvas.style.width = 44 * scale + 'px'
  canvas.style.height = 68 * scale + 'px'
  const expression =
    action === '睡觉'
      ? 'sleep'
      : action === '收礼'
        ? 'love'
        : action === '害羞'
          ? 'shy'
          : c.expression === 'default' && ['抱抱', '跳舞', '挥手', '比心'].includes(action)
            ? 'happy'
            : c.expression
  const parts = live && suit ? { ...suit } : suit
  // Retain the skirt, rear hair and front accessories when replacing the resting arms.
  function crop(rows, body) {
    if (!rows || rows.length !== 272) return rows
    return rows.map((row, i) => {
      const y = i / 2
      if (y < 36 || y > (body ? 73 : 68)) return row
      let margin = body ? (y < 51 ? 33 : 31) : y < 54 ? 33 : y < 60 ? 34 : Math.max(27, 34 - (y - 60))
      margin *= 2
      return '.'.repeat(margin) + row.slice(margin, -margin) + '.'.repeat(margin)
    })
  }
  if (live && suit) {
    parts.outfitMain = suit.id.startsWith('outfit_')
      ? suit.outfitMain.map((row, y) => {
          const patch = suit.poseRows?.[y]
          if (!patch) return row
          const [start, data] = patch
          return row.slice(0, start) + data + row.slice(start + data.length)
        })
      : crop(suit.outfitMain, false)
  }

  const body = live ? crop(baseBodyNude, true) : baseBodyNude
  for (const frame of [still, wink])
    drawDoll(frame, { ...c, expression: frame === wink ? 'blink' : expression }, hair, parts, 2, body)
  ctx.imageSmoothingEnabled = false
  return function frame(time) {
    const t = time * Math.PI * 2,
      w = Math.sin(t),
      lift = (1 - Math.cos(t)) / 2
    const arrival = enter ? 1 - (1 - Math.min(1, time * 6)) ** 3 : 1
    const dance = action === '跳舞',
      sleep = action === '睡觉',
      stretch = action === '伸懒腰'
    const bow = action === '行礼' ? lift ** 2 : 0
    const blink = expression === 'default' && (time % 1.31 > 1.25 || bow > 0.52)
    const source = blink ? wink : still
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.clearRect(0, 0, 88, 136)
    ctx.save()
    // Keep the feet planted. Shift weight through the hips, even with a floor-length skirt.
    const sway = dance ? w * 4 : action === '抱抱' || action === '抱玩偶' ? w * 1.4 : 0
    ctx.transform(1, 0, -sway / 126, 1, sway, 0)
    const rise = dance ? Math.abs(w) : stretch ? -lift * 1.7 : bow * 1.55
    ctx.drawImage(source, 0, 108, 176, 164, 0, 54, 88, 82)
    ctx.translate(0, rise)
    ctx.drawImage(source, 0, 66, 176, 46, 0, 33, 88, 23 - rise)
    ctx.save()
    const lean =
      action === '托腮'
        ? 0.14
        : action === '挥手'
          ? -0.09
          : action === '抱抱'
            ? 0.095
            : action === '害羞'
              ? 0.085
              : dance
                ? 0.06 * w
                : 0
    ctx.translate(44, 33)
    ctx.rotate(lean * (0.45 + 0.55 * lift))
    ctx.translate(-44, -33)
    const nod = sleep ? lift : bow * 2.5 + lift * (action === '抱抱' || action === '学习' ? 1.5 : 0.6)
    ctx.drawImage(source, 0, 0, 176, 68, 0, nod, 88, 34)
    ctx.restore()
    if (live) {
      let left = [31, 68, 28, 54],
        right = [57, 68, 60, 54],
        prop = null
      const hold = (x, y, span = 8, wide = 14) => {
        const elbowY = Math.min(56, y + 15)
        left = [x - span, y + 2, 44 - wide, elbowY]
        right = [x + span, y + 2, 44 + wide, elbowY]
      }
      switch (action) {
        case '挥手':
          left = [39, 62, 29, 54]
          right = [65 + w * 3, 34 + lift, 61, 50]
          break
        case '托腮':
          left = [47, 53, 31, 55]
          right = [54, 34 + lift, 54, 51]
          break
        case '行礼':
          left = [41, 64 - bow * 2, 30, 54]
          right = [47, 65 - bow * 2, 58, 54]
          break
        case '比心':
          hold(44, 46 - 3 * lift, 4, 15)
          break
        case '伸懒腰':
          hold(44, 44 - 6 * lift, 3, 16 + lift * 2)
          break
        case '跳舞':
          left = [31 + 4 * w, 62 + 3 * w, 26, 52]
          right = [54 + 4 * w, 43 + w * 3, 61, 52]
          break
        case '学习':
          hold(44, 52 + w * 0.6, 12)
          break
        case '玩手机':
          left = [39, 49, 30, 55]
          right = [49 + lift * 2, 47 - w, 58, 55]
          break
        case '许愿':
          hold(44, 41 + lift, 3)
          break
        case '害羞':
          left = [40, 48, 30, 55]
          right = [51, 37 - lift * 2, 57, 50]
          break
        case '吃东西':
          left = [33, 51, 28, 55]
          right = [55 - 5 * lift, 47 - 10 * lift, 59, 53 - 3 * lift]
          break
        case '拍照':
          hold(44, 46 - lift * 16, 9, 15)
          prop = ['camera', 44, 46 - lift * 16, 20]
          break
        case '喝茶':
          hold(44, 48 - lift * 12, 7)
          prop = ['tea', 44, 48 - lift * 12, 18]
          break
        case '捧花':
          hold(44, 54 - lift * 6, 7)
          prop = ['flowers', 44, 48 - lift * 6, 24]
          break
        case '收礼':
          hold(44, 55 - 5 * lift, 10)
          prop = ['present', 44, 49 - 5 * lift, 23]
          break
        case '纪念物':
          hold(44, 56 - 6 * lift, 9)
          prop = [toy, 44, 50 - 6 * lift, 25]
          break
        case '抱玩偶':
          hold(44, 54 - lift * 2, 8)
          prop = [toy, 44, 48 - lift * 2, 21]
          break
        case '抱抱':
          hold(44, 54 - lift * 2, 9)
          prop = [pet + (lift > 0.52 ? 'Joy' : ''), 44, 49 - lift * 2, 25]
          break
      }
      // Lift both hands from the waist together. Keep the prop anchored between the wrists.
      const drop = (action === '行礼' ? 3 : 12) * (1 - arrival)
      if (action === '挥手') {
        right[0] -= 7 * (1 - arrival)
        right[1] += 25 * (1 - arrival)
        right[2] -= 4 * (1 - arrival)
        right[3] += 5 * (1 - arrival)
      } else if (twoHands.includes(action)) {
        left[1] += drop
        right[1] += drop
        left[3] = Math.min(57, left[3] + drop * 0.55)
        right[3] = Math.min(57, right[3] + drop * 0.55)
      }
      const l = limb(ctx, -1, left, suit),
        r = limb(ctx, 1, right, suit)
      ctx.save()
      if (twoHands.includes(action)) {
        ctx.translate(0, drop)
        ctx.globalAlpha = Math.min(1, arrival * 2)
      }
      if (prop) picture(ctx, ...prop)
      if (action === '学习') {
        box(ctx, '#47394a', 31, 44, 26, 16)
        box(ctx, '#9b5055', 32, 45, 24, 14)
        box(ctx, '#ffeaca', 33, 44, 22, 2)
        box(ctx, '#eab369', 43, 45, 2, 14)
        box(ctx, '#fff9df', 36, 49, 5, 2)
        box(ctx, '#fdf3dd', 44 + 9 * w, 41, 1, 6)
      } else if (action === '玩手机') {
        box(ctx, '#302738', 39, 37, 10, 16)
        box(ctx, '#be95af', 40, 38, 8, 14)
        box(ctx, '#453652', 41, 39, 3, 3)
        box(ctx, '#fffaf2', 43, 44, 2, 2)
      } else if (action === '吃东西') {
        picture(ctx, food + '0', 37, 46, 16)
        ctx.translate(0, -drop)
        path(ctx, '#574854', 1.4, right.slice(0, 2), [right[0] - 5, right[1] - 3])
        box(ctx, food === 'cake' ? '#7b9968' : '#e69174', right[0] - 7, right[1] - 5, 4, 3)
      }
      ctx.restore()
      hand(ctx, l, -1, action, w)
      hand(ctx, r, 1, action, w)
      if (action === '比心' && lift > 0.16) {
        ctx.save()
        ctx.translate(44, 44 - 4 * lift)
        ctx.scale(lift, lift)
        const heart = ['.rr.rr.', 'rwwrrrr', 'rwrrrrr', '.rrrrr.', '..rrr..', '...r...']
        heart.forEach((row, y) =>
          [...row].forEach((k, x) => {
            if (k !== '.') box(ctx, k === 'r' ? '#ef7684' : '#fff4dc', x - 3, y - 3, 1, 1)
          }),
        )
        ctx.restore()
      }
      if (action === '拍照' && lift > 0.975) {
        const r = 1 + (lift - 0.975) * 210
        path(ctx, '#fff9d7', 1.5, [50 - r, 25], [50 + r, 25])
        path(ctx, '#fff9d7', 1.5, [50, 25 - r], [50, 25 + r])
      }
    }
    ctx.restore()
  }
}

// The draw has already settled before the animation starts. Nothing here consumes game RNG.
export function machineRenderer(canvas, rarity) {
  const c = canvas.getContext('2d')
  canvas.width = 720
  canvas.height = 720
  c.scale(2, 2)
  const pi = Math.PI,
    tau = 2 * pi
  const edge = '#763852',
    gold = '#ffdc8b',
    cream = '#fff3d3'
  const colors = ['#ef729b', '#89dbcf', '#b197f4', '#ffbf56', '#80beed']
  const prize = colors[{ SSR: 3, SR: 2, R: 4 }[rarity]]
  function paintShape(fill, stroke, w = 2) {
    c.fillStyle = fill
    c.fill()
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = w
      c.stroke()
    }
  }
  function oval(x, y, w, h, fill, stroke, sw) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, tau)
    paintShape(fill, stroke, sw)
  }
  function rect(x, y, w, h, r, fill, stroke, sw) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    paintShape(fill, stroke, sw)
  }
  function gradient(y, h, ...inks) {
    const gr = c.createLinearGradient(0, y, 0, y + h)
    inks.forEach((ink, i) => gr.addColorStop(i / (inks.length - 1), ink))
    return gr
  }
  const brass = (y, h) => gradient(y, h, '#fff8d2', '#ffd583', '#c97442', '#ffe29b')
  const enamel = (y, h) => gradient(y, h, '#ffebd7', '#ffb4ae', '#ed7784', '#c64367')
  function star(x, y, r, color, stroke, n = 5) {
    c.beginPath()
    for (let j = 0; j < n * 2; j++) {
      const a = (pi * j) / n,
        d = j % 2 ? r * (n === 5 ? 0.55 : 0.27) : r
      c.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d)
    }
    c.closePath()
    paintShape(color, stroke, 1.5)
  }
  function ball(x, y, r, angle, tint, split = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(0, side * split)
      c.beginPath()
      c.arc(0, 0, r, 0, pi, side < 0)
      c.ellipse(0, 0, r, r * 0.18, 0, pi, tau, true)
      c.closePath()
      paintShape(
        side === 1 ? gradient(0, r, '#fffdf0', '#ffe8d6', '#d19aa9') : gradient(-r, r, 'white', tint, tint),
        edge,
        1.25,
      )
      if (side === -1) {
        oval(-r * 0.4, -r * 0.49, r * 0.24, r * 0.12, '#ffffffe0')
        oval(-r * 0.65, -r * 0.22, r * 0.07, r * 0.07, 'white')
      } else if (split === 0) oval(0, 0, r, r * 0.13, gold, edge, 1)
      c.restore()
    }
    if (!split) oval(0, 0, r * 0.18, r * 0.18, cream, edge, 1)
    c.restore()
  }
  // Fixed 1/90 s steps keep impacts and gravity consistent on slow screens.
  const balls = []
  for (let j = 0; j < 3; j++) {
    const count = [5, 6, 5][j]
    for (let i = 0; i < count; i++)
      balls.push({
        x: 180 + (i - (count - 1) / 2) * 30,
        y: 201 - 26 * j - 4 * Math.cos(i * 4 + j * 5),
        vx: 0,
        vy: 0,
        angle: Math.sin(i * 2 + j) * 0.83,
        tint: colors[(i * 2 + j * 3) % 5],
      })
  }
  let steps = 0
  function simulate(t) {
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]
      if (steps === 1 || steps === 48) {
        a.vx = 110 * Math.sin(i * 7 + t)
        a.vy = -190 - 190 * Math.abs(Math.sin(i * 2 + t))
      }
      a.vy += 8
      a.x += a.vx / 90
      a.y += a.vy / 90
      a.angle += a.vx / 1300
      for (let j = 0; j < i; j++) {
        const b = balls[j],
          dx = b.x - a.x,
          dy = b.y - a.y,
          dist = Math.hypot(dx, dy) || 1
        if (dist >= 29) continue
        const u = dx / dist,
          v = dy / dist,
          m = (29 - dist) / 2
        a.x -= u * m
        a.y -= v * m
        b.x += u * m
        b.y += v * m
        const impulse = Math.max(0, ((a.vx - b.vx) * u + (a.vy - b.vy) * v) * 0.78)
        a.vx -= impulse * u
        a.vy -= impulse * v
        b.vx += impulse * u
        b.vy += impulse * v
      }
      const dist = Math.hypot(a.x - 180, a.y - 137)
      if (dist > 88) {
        const u = (a.x - 180) / dist,
          v = (a.y - 137) / dist,
          hit = Math.max(0, a.vx * u + a.vy * v) * 1.67
        a.x = 180 + 88 * u
        a.y = 137 + 88 * v
        a.vx -= hit * u
        a.vy -= hit * v
      }
      if (a.y > 201) {
        a.y = 201
        a.vy *= -0.54
        a.vx *= 0.91
      }
    }
  }
  const ease = (x) => 0.5 - 0.5 * Math.cos(pi * Math.min(1, Math.max(0, x)))
  return (ms) => {
    c.clearRect(0, 0, 360, 360)
    const t = rarity ? ms / 1000 : 0
    while (steps < Math.min(180, (t - 0.24) * 90)) simulate(++steps / 90)
    oval(180, 328, 152, 22, '#3d234f77')
    oval(180, 323, 144, 19, '#dd8ba6', edge)
    oval(180, 320, 146, 17, brass(303, 34), edge)
    oval(180, 318, 139, 15, '#ffded0')
    c.save()
    c.translate(0, t > 0.28 && t < 1.3 ? Math.sin(t * 41) * 1.15 : 0)
    // Blown glass, reflected light and fluted collar
    oval(180, 138, 111, 110, brass(25, 218), edge, 3)
    oval(180, 138, 106, 105, gradient(40, 190, '#faefff', '#9fb5db', '#8073aa', '#665387'), cream, 3)
    for (let i = 0; i < 15; i++)
      star(102 + i * 11, 117 + Math.cos(i * 6.7) * 28, 2 + Math.sin(i + ms / 530) * 1.6, '#fff9dc', null, 4)
    for (const a of balls) ball(a.x, a.y, 15, a.angle, a.tint)
    oval(103, 100, 7, 15, '#ffffffad')
    oval(94, 123, 4, 6, '#fffc')
    c.lineCap = 'round'
    for (const [start, end, r, thick] of [
      [3.59, 4.36, 95, 8],
      [5.6, 6.06, 94, 3],
      [6.18, 6.8, 99, 6],
      [2.6, 3.1, 98, 3],
    ]) {
      c.beginPath()
      c.arc(180, 138, r, start, end)
      c.strokeStyle = '#ffffff99'
      c.lineWidth = thick
      c.stroke()
    }
    for (const side of [-1, 1]) {
      c.save()
      c.translate(180, 42)
      c.scale(side, 1)
      for (let i = 0; i <= 2; i++) {
        c.save()
        c.translate(24, -1 + i * 4)
        c.rotate(-0.53 + i * 0.22)
        oval(16, 0, 26 - i * 4, 6.5, cream, '#ae6156', 1.4)
        c.restore()
      }
      c.restore()
    }
    rect(109, 38, 142, 22, 11, enamel(38, 22), edge)
    rect(102, 51, 156, 9, 5, brass(51, 9), edge, 1.5)
    star(180, 36, 32, brass(6, 56), edge)
    star(180, 36, 23, '#ffb171', '#fff4be')
    star(180, 36, 16, cream)
    // Lacquer cabinet, metal feet, marquee bulbs and dispensing hatch
    rect(72, 288, 216, 39, 13, brass(288, 39), edge, 3)
    rect(81, 215, 198, 99, 20, enamel(215, 99), edge, 3)
    rect(89, 228, 182, 76, 13, '#d35272', '#ffdac0')
    rect(95, 232, 170, 67, 10, gradient(232, 67, '#fff8df', '#ffcdbd'), edge)
    rect(68, 208, 224, 20, 10, brass(208, 20), edge, 2.5)
    for (let i = 0; i < 11; i++) {
      oval(85 + i * 19, 213, 10, 9, '#ff98a1', edge, 1.2)
      oval(85 + i * 19, 214, 4, 4, (i + Math.floor(ms / 180)) % 3 ? '#ffe2a3' : '#ffffec', '#c2615a', 1)
    }
    rect(178, 241, 76, 49, 14, brass(241, 49), edge)
    rect(183, 246, 66, 39, 11, gradient(246, 39, '#39233f', '#974866'), edge)
    rect(181, 281, 70, 6, 3, gold, edge, 1)
    oval(137, 266, 32, 32, brass(234, 64), edge)
    oval(137, 266, 26, 26, '#b34363', edge)
    c.save()
    c.translate(137, 266)
    c.rotate(-0.4 + tau * ease(t / 0.95))
    rect(-29, -9, 58, 20, 9, enamel(-9, 20), edge)
    rect(-23, -6, 46, 3, 2, '#fff7e8')
    star(0, 0, 11, gold, edge)
    c.restore()
    rect(75, 307, 210, 13, 6, enamel(307, 13), edge)
    for (let i = 0; i < 13; i++) oval(90 + i * 15, 313, 2.6, 2.6, cream)
    c.restore()
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? -1 : 1,
        x = 180 + side * (115 + 41 * Math.sin(i * 2.3) ** 2)
      star(x, 52 + i * 26, 6 + Math.sin(ms / 500 + i * 2) * 4, i % 3 ? cream : gold, null, 4)
    }
    if (t < 1.35) return
    const fly = ease((t - 1.75) / 0.64),
      split = ease((t - 2.53) / 0.46)
    c.fillStyle = 'rgba(48,25,65,' + fly * 0.82 + ')'
    c.fillRect(0, 0, 360, 360)
    const y =
      t < 1.75 ? 250 + 21 * ease((t - 1.35) * 5) - Math.max(0, Math.sin((t - 1.55) * 16)) * 6 : 271 - fly * 93
    c.globalAlpha = (1 - split) * ease((t - 1.35) * 11)
    ball(216 - 36 * fly, y, 13 + 49 * fly, -0.35 * (1 - fly), prize, split * 92)
    c.globalAlpha = 1
    if (split)
      for (let i = 0; i < 18; i++) {
        const a = (i * tau) / 18,
          d = split * (110 + 32 * Math.sin(i * 3.7))
        star(
          180 + Math.sin(a) * d,
          180 + Math.cos(a) * d,
          6 + Math.sin(ms / 130 + i) * 3,
          i % 2 ? prize : gold,
          null,
          4,
        )
      }
  }
}

// Pixel postcard backgrounds use a fixed 192 × 120 canvas, independent of the paper frame.
export function scenery(canvas, scene) {
  canvas.width = 192
  canvas.height = 120
  const ctx = canvas.getContext('2d')
  const rect = (x, y, w, h, ink) => {
    ctx.fillStyle = ink
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const dot = (x, y, r, color) => {
    for (let j = -r; j <= r; j++) {
      const n = Math.round(Math.sqrt(r * r - j * j))
      rect(x - n, y + j, n * 2 + 1, 1, color)
    }
  }
  const ray = (x, y, u, v, color, width = 1) => {
    const steps = Math.max(1, Math.abs(x - u), Math.abs(y - v))
    for (let i = 0; i <= steps; i++)
      rect(x + ((u - x) * i) / steps, y + ((v - y) * i) / steps, width, width, color)
  }
  const shade = (y, h, a, b) => {
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    rect(0, y, 192, h, g)
  }
  const fraction = (i) => ((i * 2363 + 91) % 997) / 997
  const ink = ['#51394a', '#6f3c55', '#302c53', '#272143'][scene],
    light = '#fff6c6'
  const sky = [
    ['#6389a3', '#ffcfad'],
    ['#9d78bb', '#ffbb88'],
    ['#534788', '#ffa9ae'],
    ['#25204e', '#9674ce'],
  ][scene]
  shade(0, 85, ...sky)
  function sparkle(x, y, c) {
    rect(x - 1, y, 3, 1, c)
    rect(x, y - 2, 1, 5, c)
  }
  function railing(y) {
    rect(0, y, 192, 3, ink)
    rect(0, y, 192, 1, '#ffd8a0')
    for (let i = 5; i < 192; i += 14) {
      rect(i, y - 1, 3, 90 - y, ink)
      rect(i, y - 2, 2, 1, light)
    }
  }
  if (scene > 1) {
    for (let i = 0; i < 86; i++)
      rect(fraction(i) * 192, fraction(i * i + 7) * 59, 1, 1, i % 3 ? '#e8d5ff' : '#fff78a')
    dot(148, 24, 12, light)
    dot(143, 20, 11, scene === 2 ? '#855d92' : '#463777')
    for (let i = 0; i < 6; i++) sparkle(12 + i * 31, 12 + fraction(i) * 23, light)
  } else {
    for (let i = 0; i < 17; i++) {
      let x = fraction(i + 4) * 180,
        y = 9 + fraction(i * 7) * 39
      rect(x, y, 17, 2, '#ffdec487')
      rect(x + 6, y - 2, 15, 2, '#ffedd781')
    }
  }
  if (scene === 0) {
    for (let x = 0; x < 192; x += 11) {
      const y = 34 + fraction(x) * 34
      rect(x, y, 12, 86, '#5f6780')
      rect(x, y - 2, 9, 2, '#524b6a')
      for (let i = 0; i < 5; i++) rect(x + 3, y + 4 + i * 5, 3, 2, i % 2 ? '#ffcf93' : '#ffc397')
    }
    rect(0, 74, 192, 46, '#874e51')
    for (let y = 75; y < 120; y += 8) {
      rect(0, y, 192, 1, '#dc8f70')
      rect(0, y + 1, 192, 1, ink)
    }
    for (const x of [0, 37, 76, 115, 154, 188]) {
      rect(x, 0, 5, 76, ink)
      rect(x, 0, 1, 76, '#c07763')
    }
    rect(0, 20, 192, 4, ink)
    for (let i = 0; i < 15; i++) {
      rect(i * 14, 0, 14, 8, i % 2 ? '#c85865' : '#ffe1ae')
      dot(i * 14 + 6, 7, 6, i % 2 ? '#de7676' : '#fff0cb')
    }
    rect(0, 71, 192, 4, ink)
    rect(0, 71, 192, 1, '#ffcd87')
    for (let i = 0; i < 7; i++) {
      const x = i * 5 + 4,
        h = 11 + Math.floor(fraction(i) * 14)
      rect(x, 71 - h, 5, h, ['#935459', '#425966', '#d4ae78'][i % 3])
      rect(x + 1, 74 - h, 3, 2, '#fdd497')
    }
    rect(160, 54, 21, 16, '#cc6957')
    rect(158, 53, 25, 4, '#ffe3a1')
    for (let i = 0; i < 10; i++) {
      const x = 158 + fraction(i) * 23,
        y = 36 + fraction(i * i) * 16
      ray(170, 55, x, y, '#3e6b62')
      dot(x, y, 4, i % 2 ? '#508175' : '#9fbd83')
    }
    for (const x of [53, 138]) {
      rect(x, 0, 1, 32, ink)
      dot(x, 32, 4, '#ffeba0')
      for (let i = 0; i < 7; i++) rect(x - i, 23 + i, i * 2 + 1, 2, '#593a49')
      rect(x - 8, 30, 17, 2, '#ffbe79')
    }
  } else if (scene === 1) {
    dot(55, 51, 18, '#ffc58d')
    dot(55, 51, 14, light)
    for (let i = 0; i < 5; i++) rect(30 + i * 3, 45 + i * 4, 38, 1, '#ffd2a1')
    shade(61, 30, '#c27199', '#694f89')
    for (let i = 0; i < 55; i++) rect(fraction(i) * 192, 62 + fraction(i * i) * 24, 3 + (i % 8), 1, '#f39697')
    for (let y = 62; y < 86; y += 2) rect(42 + fraction(y) * 10, y, 12 + (y % 9), 1, '#ffdd96')
    for (let i = 0; i < 6; i++) dot(150 + i * 8, 66, 7 + (i % 3), ink)
    for (let j = 0; j < 31; j++)
      rect(
        160 - Math.floor(j / 10),
        31 + j,
        8 + Math.floor(j / 10) * 2,
        1,
        Math.floor(j / 7) % 2 ? '#b74b61' : '#fff1d9',
      )
    rect(159, 25, 10, 7, ink)
    rect(161, 26, 6, 5, light)
    for (let i = 0; i < 7; i++) rect(164 - i, 18 + i, i * 2 + 1, 1, '#974057')
    rect(0, 90, 192, 31, '#ad6064')
    railing(72)
    for (let i = 0; i < 5; i++) {
      rect(0, 90 + i * 7, 192, 1, ink)
      rect(0, 91 + i * 7, 192, 1, '#f5b080')
    }
    ray(0, 8, 192, 26, ink)
    rect(19, 0, 4, 90, ink)
    rect(10, 13, 20, 3, ink)
    rect(11, 33, 20, 14, '#773553')
    rect(13, 35, 16, 10, '#ffdfad')
    ray(16, 40, 27, 40, ink)
    ray(24, 37, 27, 40, ink)
    ray(24, 43, 27, 40, ink)
  } else {
    for (let i = 0; i < 192; i++)
      rect(i, 62 + Math.sin(i / 18) * 6 + Math.cos(i / 8) * 4, 1, 55, scene === 2 ? '#51447d' : '#655090')
    for (let i = 0; i < 192; i++) rect(i, 76 + Math.sin(i / 14) * 5, 1, 48, ink)
    if (scene === 2) {
      for (let i = 0; i < 70; i++)
        dot(fraction(i) * 192, 82 + fraction(i * 7) * 32, 7, i % 2 ? '#316568' : '#284561')
      for (let y = 77; y < 120; y++) {
        let w = Math.floor((y - 70) * 1.2)
        rect(96 - w, y, 2 * w, 1, y % 7 ? '#856a93' : '#c392a7')
      }
      for (const x of [27, 163]) {
        rect(x, 17, 4, 75, ink)
        rect(x - 3, 86, 10, 6, ink)
        rect(x - 6, 41, 16, 19, '#482a55')
        rect(x - 4, 43, 12, 13, '#ffbe68')
        rect(x - 1, 45, 6, 9, light)
        for (let i = 0; i < 10; i++) rect(x + 2 - i, 32 + i, i * 2 + 1, 1, ink)
      }
      for (let i = 0; i < 52; i++) {
        let x = fraction(i) * 192,
          h = 12 + Math.floor(fraction(i * 5) * 16)
        dot(x, 2, 9, '#313d65')
        for (let j = 8; j < h; j += 3)
          dot(x + Math.sin(j), j, j > h - 5 ? 1 : 2, ['#8f64ae', '#da86b6', '#ae74b6'][i % 3])
      }
      for (let i = 0; i < 61; i++) {
        let x = fraction(i) * 192,
          y = 84 + fraction(i * 3) * 33
        if (Math.abs(x - 96) > 48) {
          dot(x, y, 2, i % 2 ? '#fc91ae' : '#bf8fcc')
          rect(x, y, 1, 1, light)
        }
      }
    } else {
      for (let i = 0; i < 50; i++) rect(fraction(i) * 192, 70 + fraction(i * 5) * 14, 2, 1, light)
      rect(0, 86, 192, 34, '#605381')
      railing(71)
      for (let j = 0; j < 6; j++) rect(0, 86 + j * 6, 192, 1, '#443760')
      for (let i = -1; i < 2; i++) ray(44, 61, 44 + i * 12, 92, ink, 3)
      ray(26, 62, 54, 45, ink, 11)
      ray(27, 63, 55, 46, '#baa4cc', 7)
      ray(53, 44, 61, 55, ink, 4)
      ray(22, 67, 29, 63, ink, 4)
      ray(31, 58, 36, 65, '#e6a978', 3)
      const stars = [
        [11, 15],
        [24, 27],
        [34, 21],
        [52, 28],
        [67, 11],
      ]
      stars.forEach(([x, y], i) => {
        if (i) ray(...stars[i - 1], x, y, '#a69ccb')
        sparkle(x, y, light)
      })
    }
  }
  const bg = ctx.getImageData(0, 0, 192, 120)
  return (ms) => {
    ctx.putImageData(bg, 0, 0)
    if (scene === 0) {
      for (let i = 0; i < 48; i++) {
        const y = 15 + Math.floor((fraction(i) * 59 + ms / 29) % 51),
          x = 4 + Math.floor(fraction(i * 17) * 179)
        if (x % 39 > 7) ray(x, y, x - 1, y + 4, '#ebfbff88')
      }
    } else if (scene === 1) {
      for (let i = 0; i < 4; i++) {
        const x = 200 - ((i * 15 + ms / 99) % 220),
          y = 26 + 4 * Math.sin(ms / 600 + i)
        ray(x, y, x + 3, y + 1, ink)
        ray(x + 3, y + 1, x + 6, y, ink)
      }
    } else if (scene === 2) {
      for (let i = 0; i < 22; i++) {
        const x = fraction(i) * 192 + Math.cos(ms / 930 + i) * 6,
          y = fraction(i * 8) * 52 + 36 + Math.sin(ms / 811 + i) * 6
        dot(x, y, 2, '#ffdc6644')
        rect(x, y, 1, 1, light)
      }
    } else {
      const x = 175 - (ms % 4300) / 11
      if (x > 74) ray(x, 60 - x / 3, x + 14, 55 - x / 3, light)
    }
  }
}
