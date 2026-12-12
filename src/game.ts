export const WIDTH = 9
export const REFILLS = 4

// A zero is an erased cell. Missing cells at the end were never dealt.
export type Board = readonly number[]
export type Pair = readonly [number, number]
export interface Position {
  board: Board
  stage: number
  score: number
  refills: number
}
export type Status = 'playing' | 'refill' | 'lost' | 'cleared'
const row = (index: number) => Math.floor(index / WIDTH)
const col = (index: number) => index % WIDTH

export function compatible(a: number, b: number): boolean {
  return Number.isInteger(a) && Number.isInteger(b) &&
    a >= 1 && a <= 9 && b >= 1 && b <= 9 && (a === b || a + b === 10)
}

// Trace only forward. The horizontal ray also continues at the next line.
function* visible(board: Board, start: number): Generator<number> {
  const end = Math.min(board.length, (row(start) + 2) * WIDTH)
  let next = start + 1
  while (next < end && !board[next]) next++
  if (next < end) yield next

  for (const dx of [-1, 0, 1]) {
    let x = col(start) + dx
    for (let i = start + WIDTH + dx; x >= 0 && x < WIDTH && i < board.length; i += WIDTH + dx) {
      if (board[i]) {
        if (next >= end || i !== next) yield i
        break
      }
      x += dx
    }
  }
}

export function canMatch(board: Board, a: number, b: number): boolean {
  if (a === b || !compatible(board[a], board[b])) return false
  for (const i of visible(board, Math.min(a, b))) {
    if (i === Math.max(a, b)) return true
  }
  return false
}

export function* moves(board: Board): Generator<Pair> {
  for (let i = 0; i < board.length; i++) {
    if (!board[i]) continue
    for (const j of visible(board, i)) {
      if (compatible(board[i], board[j])) yield [i, j]
    }
  }
}

export function status({ board, refills }: Position): Status {
  if (!board.some(Boolean)) return 'cleared'
  if (!moves(board).next().done) return 'playing'
  return refills ? 'refill' : 'lost'
}

export function pairPoints(a: number, b: number): number {
  const adjacent = Math.abs(a - b) === 1 ||
    (Math.abs(row(a) - row(b)) <= 1 && Math.abs(col(a) - col(b)) <= 1)
  return adjacent ? 1 : 4
}

function erase(board: Board, a: number, b: number) {
  const next = board.slice()
  next[a] = next[b] = 0
  const removed: number[] = []
  for (let start = row(next.length - 1) * WIDTH; start >= 0; start -= WIDTH) {
    if (!next.slice(start, start + WIDTH).some(Boolean)) {
      next.splice(start, WIDTH)
      removed.push(row(start))
    }
  }
  return { next, removed }
}

export function match(pos: Position, a: number, b: number) {
  if (!canMatch(pos.board, a, b)) return null
  const { next, removed } = erase(pos.board, a, b)
  const points = pairPoints(a, b) + removed.length * 10 + (next.length ? 0 : 150)
  return { position: { ...pos, board: next, score: pos.score + points }, points, removed }
}

export function refill(pos: Position): Position | null {
  if (pos.refills <= 0 || !pos.board.some(Boolean)) return null
  return {
    ...pos,
    board: pos.board.concat(pos.board.filter(Boolean)),
    refills: pos.refills - 1,
  }
}

function randomSource(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function deal(seed: number, stage = 1, score = 0) {
  const rand = randomSource(seed ^ Math.imul(stage, 0x9e3779b1))
  const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)]
  const size = WIDTH * (stage <= 2 ? 4 : stage <= 5 ? 6 : 8)
  const board: number[] = Array(size).fill(0)
  const solution: Pair[] = []
  // Simulate clearing unique cell IDs, including row collapse. Every nonempty
  // even position has two consecutive live cells in reading order.
  let ids = Array.from({ length: size }, (_, i) => i + 1)
  while (ids.length) {
    const options: Pair[] = []
    const distant: Pair[] = []
    ids.forEach((id, a) => {
      if (!id) return
      for (const b of visible(ids, a)) {
        const pair: Pair = [a, b]
        options.push(pair)
        if (pairPoints(a, b) === 4) distant.push(pair)
      }
    })
    const [a, b] = pick(distant.length && rand() < 0.72 ? distant : options)
    // Sample a few alternatives to avoid clusters of identical digits.
    const left = ids[a] - 1
    const right = ids[b] - 1
    let best = Infinity
    for (let trial = 0; trial < 4; trial++) {
      const value = 1 + Math.floor(rand() * 9)
      const other = rand() < 0.5 ? value : 10 - value
      let penalty = rand() * 2
      board.forEach((v, i) => {
        if (!v || i === left || i === right) return
        if (v === value || v === other) penalty += 0.14
        for (const [index, digit] of [[left, value], [right, other]]) {
          if (pairPoints(index, i) === 1 && compatible(v, digit)) penalty += v === digit ? 2 : 1
        }
      })
      if (penalty < best) {
        board[left] = value
        board[right] = other
        best = penalty
      }
    }
    solution.push([a, b])
    ids = erase(ids, a, b).next
  }
  return { position: { board, score, stage, refills: REFILLS } as Position, solution }
}

// Prefer a known winning continuation. After a deviation, favor closing rows
// and avoid immediate dead ends where possible.
export function hint(pos: Position, seed: number, selected = -1): Pair | null {
  if (pos.refills === REFILLS) {
    const { position, solution } = deal(seed, pos.stage)
    let board = position.board
    for (const [a, b] of solution) {
      if (board.length === pos.board.length && board.every((v, i) => pos.board[i] === v)
        && (selected < 0 || selected === a || selected === b)) return [a, b]
      board = erase(board, a, b).next
    }
  }
  let best: Pair | null = null
  let max = -Infinity
  for (const pair of moves(pos.board)) {
    const result = match(pos, ...pair)!
    const value = result.points + (pair.includes(selected) ? 100 : 0)
    if (value <= max) continue
    const next = status(result.position)
    const rank = value - (next === 'lost' || next === 'refill' ? 50 : 0)
    if (rank > max) {
      max = rank
      best = pair
    }
  }
  return best
}
