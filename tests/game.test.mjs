import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WIDTH, REFILLS, canMatch, compatible, moves, status, match, refill, hint, deal } from '../src/game.ts'
import { restore, advance, undo, dayKey, monthProgress, start } from '../src/storage.ts'

const position = (board, refills = 4) => ({ board, score: 0, stage: 1, refills })
const grid = (...lines) => lines.join('').split('').map(v => v === '.' ? 0 : Number(v))

test('ровно 9 столбцов, одинаковые или в сумме 10, без нулей', () => {
  assert.equal(WIDTH, 9)
  for (let i = 1; i <= 9; i++) {
    for (let j = 1; j <= 9; j++) assert.equal(compatible(i, j), i === j || i + j === 10)
  }
  for (const n of [0, -1, 10, 4.5, NaN, undefined]) assert.ok(!compatible(n, n))
  for (const pair of [[0, 0], [-1, 1], [1, 2], [0, 0.1]]) assert.ok(!canMatch([1, 9], ...pair))
})

for (const step of [-10, -9, -8, -1, 1, 8, 9, 10]) {
  test('направление ' + step + ' с пропусками, соседями и препятствием', () => {
    const b = Array(81).fill(0)
    b[40] = 4
    b[40 + 3 * step] = 6
    // Keep the sequential path from accidentally connecting the same cells.
    if (Math.abs(step) > 1) b[41] = b[39] = 3
    assert.ok(canMatch(b, 40, 40 + step * 3))
    b[40 + step] = 3
    assert.ok(!canMatch(b, 40, 40 + step * 3))
    b[40 + step] = 4
    assert.ok(canMatch(b, 40 + step, 40))
  })
}

test('через границу строки в обе стороны, в том числе через пустые края', () => {
  assert.ok(canMatch(grid('123456784','6'), 8, 9))
  const b = grid('1234564..','...6')
  assert.ok(canMatch(b, 12, 6))
  for (const blocker of [7, 8, 9, 11]) {
    const copy = b.slice()
    copy[blocker] = 2
    assert.ok(!canMatch(copy, 6, 12))
  }
  assert.ok(!canMatch(grid('4.......1','.......6.'), 0, 16))
  assert.ok(!canMatch(grid('4.......1','........6'), 0, 17))
  assert.ok(!canMatch(grid('1.......4','2........','6'), 8, 18))
  assert.ok(!canMatch(grid('4.......1','6.......4'), 0, 17))
})

test('альтернативный прямой путь и отсутствие дублей в списке пар', () => {
  assert.ok(canMatch(grid('4........','.........','6'), 0, 18))
  assert.ok(canMatch(grid('4....2...','6'), 0, 9))
  assert.deepEqual([...moves(grid('4........','6'))], [[0, 9]])
  assert.equal(match(position([2, 1]), 0, 1), null)
})

test('стоимость хода, удаление одной, двух и последней неполной строки', () => {
  const p = position(grid('1.......5','5........','123'))
  const m = match(p, 8, 9)
  assert.equal(m.points, 11)
  assert.deepEqual(m.position.board, grid('1........','123'))
  assert.equal(p.board[8], 5)
  const n = match(position(grid('..4......','2.1......','..6')), 2, 20)
  assert.equal(n, null)
  const two = match(position(grid('..4......','21.......','..6')), 2, 20)
  assert.equal(two.points, 24)
  assert.deepEqual(two.position.board, grid('21.......'))
  const last = match(position([2, 0, 8]), 2, 0)
  assert.equal(last.points, 164)
  assert.equal(status(last.position), 'cleared')
  assert.equal(refill(last.position), null)
  assert.equal(match(position(grid('....4....','....6')), 4, 13).points, 171)
})

test('добавление сохраняет порядок и дырки, включая конец неполной строки', () => {
  const p = position([2, 0, 7, 0])
  assert.equal(status(p), 'refill')
  let next = refill(p)
  assert.deepEqual(next.board, [2, 0, 7, 0, 2, 7])
  assert.equal(next.refills, 3)
  for (let i = 0; i < 3; i++) next = refill(next)
  assert.equal(next.refills, 0)
  assert.equal(refill(next), null)
  assert.equal(status(position([1, 4], 0)), 'lost')
  assert.equal(status(position([1, 9], 0)), 'playing')
  assert.equal(hint(p, 1), null)
})

test('подсказка учитывает выбранную цифру, даже после добавления', () => {
  assert.deepEqual(hint(position([1, 1, 3, 7], 2), 1, 3), [2, 3])
})

test('500 раскладок с доказанным решением, ростом и переносом счёта', () => {
  const layouts = new Set()
  for (let seed = 0; seed < 500; seed++) {
    const stage = seed % 9 + 1
    const { position: first, solution } = deal(seed, stage, 777)
    let p = first
    layouts.add(p.board.join(''))
    assert.equal(p.score, 777)
    assert.equal(p.refills, REFILLS)
    assert.equal(p.board.length, stage <= 2 ? 36 : stage <= 5 ? 54 : 72)
    assert.ok(p.board.every(n => Number.isInteger(n) && n > 0 && n < 10))
    for (const pair of solution) {
      assert.equal(status(p), 'playing')
      p = match(p, ...pair).position
    }
    assert.equal(status(p), 'cleared')
  }
  assert.equal(layouts.size, 500)
})

test('подсказки доводят свежую раскладку до конца', () => {
  let p = deal(223, 7).position
  while (p.board.length) p = match(p, ...hint(p, 223)).position
  assert.equal(status(p), 'cleared')
})

test('поиск пар совпадает с независимым перебором на полях с пробелами', () => {
  function reference(board, a, b) {
    if (!compatible(board[a], board[b])) return false
    const dx = (b % WIDTH) - (a % WIDTH)
    const dy = Math.floor(b / WIDTH) - Math.floor(a / WIDTH)
    if (dy <= 1 && board.slice(a + 1, b).every(x => x === 0)) return true
    if (dy === 0 || (dx !== 0 && Math.abs(dx) !== dy)) return false
    for (let k = 1; k < dy; k++) {
      if (board[a + k * (WIDTH + Math.sign(dx))]) return false
    }
    return true
  }
  for (let seed = 0; seed < 100; seed++) {
    const b = deal(seed, 6).position.board.map((v, i) => (v + i + seed) % 3 ? 0 : v)
    const actual = [...moves(b)].map(String).sort()
    const expected = []
    for (let a = 0; a < b.length; a++) {
      for (let z = a + 1; z < b.length; z++) {
        if (reference(b, a, z)) expected.push(String([a, z]))
      }
    }
    assert.deepEqual(actual, expected.sort())
  }
})

test('добавление при доступных парах и ограничение истории отмен', () => {
  const run = start('2026-03-07')
  const initial = run.current
  const next = refill(initial)
  advance(run, next)
  assert.deepEqual(next.board, [...initial.board, ...initial.board])
  undo(run)
  assert.deepEqual(run.current, initial)
  for (let i = 0; i < 30; i++) advance(run, { ...initial, score: i + 1 })
  for (let i = 0; i < 30; i++) undo(run)
  assert.equal(run.current.score, 6)
})

test('дата локальная, задача повторяема, история сохраняется и отменяется', () => {
  const day = dayKey(new Date(2026, 1, 3, 0, 1))
  assert.equal(day, '2026-02-03')
  assert.deepEqual(start(day), start(day))
  const save = restore(null)
  const first = save.classic.current
  advance(save.classic, refill(first))
  save.active = day
  save.daily[day] = start(day)
  const restored = restore(JSON.stringify(save))
  assert.deepEqual(restored, save)
  undo(restored.classic)
  assert.deepEqual(restored.classic.current, first)
  for (const broken of ['null', '{', '{}', JSON.stringify({ ...save, classic: { current: position([11]) } })]) {
    assert.equal(status(restore(broken).classic.current), 'playing')
  }
})

test('награда за месяц учитывает все действительные дни, включая високосный февраль', () => {
  for (const [month, length] of [['2025-02', 28], ['2024-02', 29], ['2026-04', 30], ['2026-12', 31]]) {
    const date = i => month + '-' + String(i).padStart(2, '0')
    const completed = { '2026-01-01': 150, [date(0)]: 150, [date(length + 1)]: 150 }
    for (let i = 1; i <= length; i++) if (i !== 2) completed[date(i)] = 150
    assert.deepEqual(monthProgress(completed, month), { count: length - 1, total: length })
    completed[date(2)] = 150
    assert.deepEqual(monthProgress(completed, month), { count: length, total: length })
  }
})
