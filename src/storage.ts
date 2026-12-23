import { deal, REFILLS, WIDTH, type Position } from './game.ts'

export type Theme = 'auto' | 'light' | 'dark'
export interface Run {
  seed: number
  current: Position
  history: Position[]
}

export interface Save {
  classic: Run
  daily: Record<string, Run>
  active: string
  completed: Record<string, number>
  best: number
  theme: Theme
  sunset?: boolean
  openedLetters?: string[]
  sound: boolean
  vibration: boolean
}

export function dayKey(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(x => String(x).padStart(2, '0')).join('-')
}

export function monthProgress(completed: Save['completed'], month: string) {
  const [year, index] = month.split('-').map(Number)
  const total = new Date(year, index, 0).getDate()
  let count = 0
  for (let day = 1; day <= total; day++) {
    if (Object.hasOwn(completed, month + '-' + String(day).padStart(2, '0'))) count++
  }
  return { count, total }
}

export function start(day = ''): Run {
  const seed = day ? Number(day.replaceAll('-', '')) : crypto.getRandomValues(new Uint32Array(1))[0]
  return { seed, current: deal(seed).position, history: [] }
}

export function advance(run: Run, next: Position) {
  run.history.push(run.current)
  if (run.history.length > 24) run.history.shift()
  run.current = next
}

export function undo(run: Run) {
  run.current = run.history.pop() ?? run.current
}

function natural(x: number) {
  return Number.isSafeInteger(x) && x >= 0
}

function validPosition(p: Position) {
  return p && natural(p.stage) && p.stage > 0 && natural(p.score) &&
    natural(p.refills) && p.refills <= REFILLS && Array.isArray(p.board) &&
    p.board.length <= WIDTH * 8 * 2 ** (REFILLS - p.refills) &&
    p.board.every(v => natural(v) && v <= 9) &&
    p.board.every((_, i) => i % WIDTH !== 0 || p.board.slice(i, i + WIDTH).some(Boolean))
}

function validRun(r: Run) {
  return r && natural(r.seed) && validPosition(r.current) && Array.isArray(r.history) &&
    r.history.length <= 24 && r.history.every(validPosition)
}

export function restore(raw: string | null): Save {
  if (raw) {
    try {
      const data: Save = JSON.parse(raw)
      const datePattern = /^\d{4}-\d{2}-\d{2}$/
      if (validRun(data.classic) && natural(data.best) &&
          ['auto', 'light', 'dark'].includes(data.theme) &&
          typeof data.sound === 'boolean' && typeof data.vibration === 'boolean' &&
          data.daily && typeof data.daily === 'object' && !Array.isArray(data.daily) &&
          Object.entries(data.daily).every(([day, r]) => datePattern.test(day) && validRun(r)) &&
          data.completed && typeof data.completed === 'object' && !Array.isArray(data.completed) &&
          Object.entries(data.completed).every(([d, n]) => datePattern.test(d) && natural(n)) &&
          (data.active === '' || (datePattern.test(data.active) && data.daily[data.active]))) {
        if (typeof data.sunset !== 'boolean') delete data.sunset
        if (!Array.isArray(data.openedLetters) ||
            !data.openedLetters.every(month => typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month))) {
          delete data.openedLetters
        }
        return data
      }
    } catch { /* broken or incomplete JSON */ }
  }
  return { classic: start(), daily: {}, completed: {}, active: '', best: 0,
    theme: 'light', sound: true, vibration: true }
}

export function load(key: string) {
  try {
    return restore(localStorage.getItem(key))
  } catch {
    return restore(null)
  }
}

export function persist(key: string, data: Save): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch { return false }
}
