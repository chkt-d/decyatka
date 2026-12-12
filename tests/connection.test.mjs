import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canMatch, deal, match } from '../src/game.ts'
import { connection } from '../src/connection.ts'

function check(layout, a, b, expected) {
  const cells = layout.replaceAll('.', '0').split('').map(Number)
  assert.ok(canMatch(cells, a, b))
  assert.deepEqual(connection(cells, a, b), expected)
  assert.deepEqual(connection(cells, b, a), expected)
}

test('одинаковые цифры, сумма десять и особый случай двух пятёрок', () => {
  check('22', 0, 1, { equal: true, wrap: false, distant: false })
  check('55', 0, 1, { equal: true, wrap: false, distant: false })
  check('37', 0, 1, { equal: false, wrap: false, distant: false })
})

test('переходы по краям в обоих направлениях и через пробелы', () => {
  check('1234567846', 8, 9, { equal: false, wrap: true, distant: false })
  check('123454......4', 5, 12, { equal: true, wrap: true, distant: true })
  check('..1............9', 2, 15, { equal: false, wrap: true, distant: true })
})

test('прямые линии приоритетнее переноса между строками', () => {
  check('1........9', 0, 9, { equal: false, wrap: false, distant: false })
  check('..8.......2', 2, 10, { equal: false, wrap: false, distant: false })
  check('...5...................5', 3, 23, { equal: true, wrap: false, distant: true })
  check('4.......6', 0, 8, { equal: false, wrap: false, distant: true })
})

test('тип эффекта совпадает с маршрутом до сдвига строк на 100 полях', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { position, solution } = deal(seed, 4)
    let p = position
    for (const [a, b] of solution) {
      const { equal, wrap, distant } = connection(p.board, a, b)
      const dx = Math.abs(b % 9 - a % 9)
      const dy = Math.floor(b / 9) - Math.floor(a / 9)
      assert.equal(equal, p.board[a] === p.board[b])
      assert.equal(wrap, dy !== 0 && dx !== 0 && dx !== dy)
      if (wrap) assert.ok(p.board.slice(a + 1, b).every(v => v === 0))
      assert.equal(distant, (wrap ? b - a : Math.max(dx, dy)) > 1)
      p = match(p, a, b).position
    }
  }
})
