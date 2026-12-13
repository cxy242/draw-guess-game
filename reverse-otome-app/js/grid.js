// Decimal counts repeat the next palette code. Only built-in artwork is
// packed; the workshop and saved custom items still use ordinary strings.
function expand(line) {
  let row = '',
    count = 0
  for (let j = 0; j < line.length; j++) {
    const n = line.charCodeAt(j) - 48
    if (n >= 0 && n <= 9) count = count * 10 + n
    else {
      row += count ? line[j].repeat(count) : line[j]
      count = 0
    }
  }
  if (count) throw Error('像素图行数据有误')
  return row
}

// Blank margins are implicit. '=' duplicates the previous scanline.
export function grid(width, height, top, data) {
  const rows = Array(height).fill('.'.repeat(width))
  if (!data) return rows
  const lines = data.split('\n')
  if (top + lines.length > height) throw Error('像素图高度超出画布')
  for (let i = 0; i < lines.length; i++) {
    const row = lines[i] === '=' ? rows[top + i - 1] : expand(lines[i])
    if (row.length > width) throw Error('像素图宽度超出画布')
    rows[top + i] = row.padEnd(width, '.')
  }
  return rows
}

// Animation patches replace an exact span, including transparent pixels.
export function patches(data) {
  const rows = {}
  for (const line of data.split('\n')) {
    const [y, x, pixels] = line.split(' ')
    rows[y] = [Number(x), expand(pixels)]
  }
  return rows
}
