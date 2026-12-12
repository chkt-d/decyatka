import { WIDTH, pairPoints, type Board } from './game.ts'

// Called only for a legal match. A neighboring diagonal or vertical pair can
// also be consecutive in reading order. Prefer the short, direct connection.
export function connection(board: Board, a: number, b: number) {
  const rows = Math.abs(Math.floor(a / WIDTH) - Math.floor(b / WIDTH))
  const columns = Math.abs(a % WIDTH - b % WIDTH)
  return {
    equal: board[a] === board[b],
    wrap: rows === 1 && columns > 1,
    distant: pairPoints(a, b) === 4,
  }
}

interface Point { x: number; y: number }

const star = '<path d="M0 -1Q.12 -.13 .82 0Q.12 .13 0 1Q-.12 .13 -.82 0Q-.12 -.13 0 -1"/>'

function at({ x, y }: Point, content: string) {
  return `<g transform="translate(${x} ${y})">${content}</g>`
}

function beam(start: Point, end: Point, twin: boolean, delay: number, duration: number) {
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const angle = Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI
  const paths = twin ? [-1, 1].map(side =>
    `M0 0 Q${length / 2} ${side * Math.min(length * .43, 9)} ${length} 0`).join(' ')
    : `M0 0 H${length}`
  return at(start, `<g transform="rotate(${angle})" style="--delay:${delay}ms;--travel:${duration}ms;--length:${length}px">
    <g class="ribbon">
      <path d="${paths}" stroke="var(--magic)" stroke-width="9" opacity=".27"/>
      <path d="${paths}" stroke="var(--magic)" stroke-width="5"/>
      <path d="${paths}" stroke="var(--light)" stroke-width="2"/>
    </g>
    <g class="comet"><g transform="scale(8)">${star}</g></g>
  </g>`)
}

function burst(point: Point, size: number, delay: number, count: number) {
  return at(point, `<g style="--delay:${delay}ms">
    <circle class="wave" r="${size * .72}"/>
    ${Array.from({ length: count }, (_, n) =>
      `<g transform="rotate(${360 * n / count + 18})">
        <g class="mote" style="--radius:${size * (n % 2 ? .72 : .96)}px">
          <g transform="scale(${size * (n % 2 ? .11 : .16)})">${star}</g>
        </g>
      </g>`).join('')}
  </g>`)
}

// Snapshot the old cell centers before render() removes cells and collapses
// rows. The SVG is attached to the scrolling grid, not the page viewport.
export function makeEffect(grid: HTMLElement, board: Board, a: number, b: number, rows: number[]) {
  const cell = (i: number) => grid.children[i] as HTMLElement
  const center = (i: number): Point => ({
    x: cell(i).offsetLeft + cell(i).offsetWidth / 2,
    y: cell(i).offsetTop + cell(i).offsetHeight / 2,
  })
  const { equal, wrap, distant } = connection(board, a, b)
  const start = center(a)
  const end = center(b)
  const width = grid.clientWidth
  const size = cell(a).offsetWidth
  const height = cell(a).offsetHeight
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const effect = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  effect.setAttribute('class', 'connection ' + (equal ? 'twins' : 'ten'))
  effect.setAttribute('aria-hidden', 'true')
  effect.setAttribute('viewBox', `0 0 ${width} ${grid.clientHeight}`)

  const digit = (i: number) => at(center(i), `<g class="vanish">
    <rect x="${-size / 2}" y="${-height / 2}" width="${size}" height="${height}" rx="${size * .22}"/>
    <text font-size="${size * .63}" y="${size * .22}">${board[i]}</text>
  </g>`)

  let trail: string
  if (wrap) {
    // Continue on the opposite edge, reversing both segments for a reverse tap.
    const exit = { x: a < b ? width - 3 : 3, y: start.y }
    const entry = { x: width - exit.x, y: end.y }
    trail = beam(start, exit, equal, 0, 115) + beam(entry, end, equal, 115, 115)
      + [exit, entry].map(p => at(p, `<ellipse class="gate" rx="6" ry="${height * .38}"/>`)
        + burst(p, size * .7, 100, 8)).join('')
  } else {
    const travel = distant ? 225 : 170
    trail = beam(start, mid, equal, 0, travel) + beam(end, mid, equal, 0, travel)
  }
  const join = wrap ? end : mid
  const impact = wrap || distant ? 210 : 165
  const symbol = equal ? '=' : '10'
  const sweep = rows.map(row =>
    at({ x: width / 2, y: center(row * WIDTH).y },
      `<rect class="sweep" x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}" rx="12"/>`)
  ).join('')
  effect.innerHTML = sweep + trail + digit(a) + digit(b)
    + burst(join, size, impact, distant ? 12 : 8)
    + at(join, `<g class="seal" style="--delay:${impact}ms">
        <circle r="${size * .37}"/>
        <text font-size="${size * (equal ? .56 : .41)}" y="${size * (equal ? .16 : .14)}">${symbol}</text>
      </g>`)
  return effect
}
