import './style.css'
import './connection.css'
import './reward.css'
import { makeEffect } from './connection.ts'
import { WIDTH, deal, hint, match, refill, status, type Pair, type Position } from './game.ts'
import { advance, dayKey, load, monthProgress, persist, start, undo } from './storage.ts'
import { icon, type Icon } from './icons.ts'
import { calendar, confirmRestart, dateLabel, number, result, rules, settings } from './dialogs.ts'
import { play } from './audio.ts'
import { letter, reward } from './reward.ts'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
const board = el('board')
const scroll = el('scroll')
const dialog = document.querySelector('dialog')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const dark = matchMedia('(prefers-color-scheme: dark)')
const key = 'desyatka:v1:' + new URL('.', location.href).pathname
const save = load(key)
const run = () => save.active ? save.daily[save.active] : save.classic
let saved = true
let selected = -1
let suggestion: Pair | null = null
let press: { target: EventTarget | null; top: number } | null = null
let month = new Date()
month.setDate(1)
let offline = import.meta.env.PROD ? 'Подготовка к игре без сети…' : 'Режим разработки'
let noticeTimer = 0
let terminalTimer = 0
let rewardTimer = 0
let pendingReward = ''
let rewardMonth = ''
let screen = ''
const cell = (i: number) => board.children[i] as HTMLButtonElement
const sound = (...tones: number[]) => { if (save.sound) play(tones) }
const vibrate = (pattern: number | number[]) => { if (save.vibration) navigator.vibrate?.(pattern) }
const speak = (text: string) => { el('announcement').textContent = text }

document.querySelectorAll<HTMLElement>('[data-icon]').forEach(i => {
  i.outerHTML = icon(i.dataset.icon as Icon)
})

function theme() {
  const night = save.theme === 'dark' || (save.theme === 'auto' && dark.matches)
  document.documentElement.dataset.theme = night ? 'dark' : 'light'
  document.documentElement.toggleAttribute('data-sunset', !!save.sunset)
  document.querySelector('meta[name=theme-color]')!.setAttribute('content',
    save.sunset ? '#251637' : night ? '#301d50' : '#8053a9')
  const s = button('sound')
  s.innerHTML = icon(save.sound ? 'sound' : 'muted')
  s.setAttribute('aria-pressed', String(save.sound))
  s.title = save.sound ? 'Выключить звук' : 'Включить звук'
}

function notice(text = '', duration = 0) {
  clearTimeout(noticeTimer)
  el('message').hidden = !text
  el('message').textContent = text
  if (duration) noticeTimer = window.setTimeout(restoreMessage, duration)
}

function restoreMessage() {
  const state = status(run().current)
  notice(state === 'refill' ? 'Пар нет. Добавьте цифры' :
    state === 'lost' ? 'Ходов больше нет' : state === 'cleared' ? 'Поле очищено!' : '')
}

function store() {
  const ok = persist(key, save)
  if (saved && !ok) notice('Не удалось сохранить игру', 3200)
  saved = ok
}

function show(name: string, content: string) {
  clearTimeout(rewardTimer)
  screen = name
  dialog.dataset.screen = name
  delete dialog.dataset.phase
  el('content').innerHTML = content
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

function showLetter(key: string) {
  show('letter', letter(key))
  el('modal-title').focus({ preventScroll: true })
}

function openReward(key: string) {
  const { count, total } = monthProgress(save.completed, key)
  if (count !== total) return
  rewardMonth = key
  pendingReward = ''
  if (save.openedLetters?.includes(key)) {
    showLetter(key)
  } else {
    show('reward', reward(key, total))
    dialog.querySelector<HTMLButtonElement>('.seal-tile')?.focus({ preventScroll: true })
  }
}

function selectRewardTile(tile: HTMLElement) {
  if (screen !== 'reward' || dialog.dataset.phase === 'opening') return
  const other = dialog.querySelector<HTMLButtonElement>('.seal-tile[aria-pressed=true]')
  if (!other || other === tile) {
    tile.setAttribute('aria-pressed', String(!other))
    if (!other) {
      sound(659)
      vibrate(12)
    }
    return
  }

  tile.setAttribute('aria-pressed', 'true')
  dialog.dataset.phase = 'opening'
  save.openedLetters ??= []
  save.openedLetters.push(rewardMonth)
  save.sunset = true
  store()
  theme()
  sound(659, 784, 988, 1175, 1319, 1568)
  vibrate([18, 35, 18, 35, 55])
  const revealLetter = () => { if (dialog.open) showLetter(rewardMonth) }
  if (motion.matches) revealLetter()
  else rewardTimer = window.setTimeout(revealLetter, 870)
}

function finish() {
  const p = run().current
  const s = status(p)
  if (pendingReward && s === 'cleared') {
    openReward(pendingReward)
    return
  }
  if (s === 'lost' || s === 'cleared') {
    show('result', result(p, save.active, s === 'cleared', !!run().history.length))
  }
}

function updateSelection() {
  board.querySelectorAll('.chosen,.hinted,.wrong').forEach(node => {
    node.classList.remove('chosen', 'hinted', 'wrong')
    node.setAttribute('aria-pressed', 'false')
  })
  if (selected !== -1) {
    cell(selected).classList.add('chosen')
    cell(selected).setAttribute('aria-pressed', 'true')
  }
  suggestion?.forEach(i => cell(i).classList.add('hinted'))
}

function render(animateFrom = Infinity, removed: number[] = [], erased?: Pair) {
  clearTimeout(terminalTimer)
  const top = scroll.scrollTop
  selected = -1
  suggestion = null
  const p = run().current
  const state = status(p)
  const done = state === 'cleared' || state === 'lost'
  el('daily-mode').hidden = !save.active
  el('date').textContent = save.active ? 'Задача · ' + dateLabel(save.active) : ''
  el('stage').textContent = String(p.stage)
  el('score').textContent = number(p.score)
  const record = save.active ? Math.max(save.completed[save.active] ?? 0, p.score) : save.best
  el('best').textContent = number(record)
  el('game').classList.toggle('long-score', Math.max(record, p.score) >= 10000)
  el('remaining').textContent = String(p.refills)
  button('undo').disabled = !run().history.length || state === 'cleared'
  button('add').disabled = p.refills === 0 || done
  button('add').setAttribute('aria-label', 'Добавить цифры. Осталось ' + p.refills)
  button('add').classList.toggle('prompt', state === 'refill')
  button('hint').disabled = state === 'refill'
  button('hint').innerHTML = done ? icon('next') + 'Итоги' : icon('bulb') + 'Подсказка'
  if (erased && !removed.length) {
    // Keep the surrounding rows in place, including the ones above the viewport.
    board.querySelector('.connection')?.remove()
    for (const i of erased) cell(i).outerHTML = emptyCell
    updateSelection()
  } else {
    renderBoard(p, animateFrom, removed)
  }
  // A shorter board clamps this to its new bottom automatically.
  if (scroll.scrollTop !== top) scroll.scrollTop = top
  restoreMessage()
  if (done) terminalTimer = window.setTimeout(() => {
    if (!dialog.open) finish()
  }, motion.matches ? 0 : 660)
  store()
}

const emptyCell = '<span class="empty" aria-hidden="true"></span>'

function renderBoard(p: Position, animateFrom: number, removed: number[]) {
  const size = Math.max(8, Math.ceil(p.board.length / WIDTH)) * WIDTH
  const items = []
  for (let i = 0; i < size; i++) {
    const v = p.board[i]
    const row = Math.floor(i / WIDTH)
    const offset = removed.reduceRight((n, r) => n + Number(row + n >= r), 0)
    const className = v && i >= animateFrom ? 'pop' : offset && i < p.board.length ? 'fall' : ''
    const style = className === 'pop' ? 'animation-delay:' + Math.min(i - animateFrom, 45) * 7 + 'ms' :
      className === 'fall' ? '--shift:' + offset : ''
    items.push(v ? `<button class="tile ${className}" style="${style}" data-i="${i}" aria-pressed="false"
      aria-label="${v}, строка ${row + 1}, столбец ${i % WIDTH + 1}">${v}</button>`
      : emptyCell)
  }
  board.innerHTML = items.join('')
}

function reveal(i: number) {
  const c = cell(i)
  if (!c) return
  const top = c.offsetTop
  if (top < scroll.scrollTop || top + c.offsetHeight > scroll.scrollTop + scroll.clientHeight) {
    scroll.scrollTo({ top: top - scroll.clientHeight / 3, behavior: motion.matches ? 'auto' : 'smooth' })
  }
}

function playEffect(effect: SVGSVGElement, points: number) {
  board.append(effect)
  // Keep the score out of the way of the pair and its connection.
  const badge = document.createElement('span')
  badge.className = 'score-gain'
  badge.setAttribute('aria-hidden', 'true')
  badge.textContent = '+' + points
  el('score').append(badge)
  window.setTimeout(() => {
    effect.remove()
    badge.remove()
  }, 720)
}

function choose(i: number, keyboard: boolean) {
  const r = run()
  if (!r.current.board[i]) return
  if (selected === -1 || selected === i) {
    selected = selected === i ? -1 : i
    if (selected === -1 || !suggestion?.includes(i)) suggestion = null
    updateSelection()
    sound(494)
    vibrate(8)
    return
  }
  const pair = match(r.current, selected, i)
  if (!pair) {
    const prev = selected
    suggestion = null
    selected = i
    updateSelection()
    cell(prev).classList.add('wrong')
    speak('Пара не подходит')
    vibrate([14, 25, 14])
    sound(233)
    return
  }
  const effect = motion.matches ? null : makeEffect(board, r.current.board, selected, i, pair.removed)
  advance(r, pair.position)
  const state = status(r.current)
  if (!save.active) save.best = Math.max(save.best, r.current.score)
  else if (state === 'cleared') {
    const newDay = !Object.hasOwn(save.completed, save.active)
    save.completed[save.active] = Math.max(save.completed[save.active] || 0, r.current.score)
    r.history = []
    if (newDay) {
      const key = save.active.slice(0, 7)
      const { count, total } = monthProgress(save.completed, key)
      if (count === total) pendingReward = key
    }
  }
  if (pendingReward) sound(523, 659, 784, 988, 1047, 1319)
  else if (state === 'cleared') sound(523, 659, 784, 1047)
  else if (pair.removed.length) sound(587, 740, 880)
  else sound(659, 880)
  vibrate(state === 'refill' || state === 'lost' ? [20, 45, 20, 45, 20] : 15)
  speak('Плюс ' + pair.points + '. Счёт ' + r.current.score)
  render(Infinity, pair.removed, [selected, i])
  if (effect) playEffect(effect, pair.points)
  if (keyboard) focusNear(i)
}

function focusNear(index: number) {
  const tiles = Array.from(board.querySelectorAll<HTMLButtonElement>('button'))
  const target = tiles.find(tile => Number(tile.dataset.i) >= index) ?? tiles.at(-1)
  target?.focus({ preventScroll: true })
  if (target) reveal(Number(target.dataset.i))
}

function commit(position: Position) {
  const oldSize = run().current.board.length
  advance(run(), position)
  render(oldSize)
  reveal(oldSize)
  vibrate(18)
  sound(392, 494, 587)
}

function resetView() {
  pendingReward = ''
  dialog.close()
  scroll.scrollTop = 0
  render(0)
}

function goClassic() {
  save.active = ''
  resetView()
}

function goDay(day: string) {
  save.active = day
  save.daily[day] ??= start(day)
  resetView()
}

function rewind() {
  undo(run())
  render()
  sound(440, 349)
}

// Stop Add/Hint scrolling and remember the position before native button focus.
board.addEventListener('pointerdown', event => {
  press = { target: event.target, top: scroll.scrollTop }
  scroll.scrollTo({ top: press.top, behavior: 'auto' })
})
// A pan belongs to the browser. Never move it back to the start of the gesture.
board.addEventListener('pointercancel', () => { press = null })
board.addEventListener('click', event => {
  const tile = (event.target as Element).closest<HTMLElement>('[data-i]')
  const tap = press?.target === event.target ? press : null
  press = null
  if (tile) {
    choose(Number(tile.dataset.i), !tap && event.detail === 0 && document.activeElement === tile)
    if (tap && scroll.scrollTop !== tap.top) scroll.scrollTop = tap.top
  } else if (selected >= 0) {
    selected = -1
    suggestion = null
    updateSelection()
  }
})
board.addEventListener('keydown', event => {
  const i = Number((event.target as HTMLElement).dataset.i)
  const step = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowDown', WIDTH], ['ArrowUp', -WIDTH]]).get(event.key)
  if (step) {
    event.preventDefault()
    for (let j = i + step; j >= 0 && j < run().current.board.length; j += step) {
      if (run().current.board[j]) { focusNear(j); break }
    }
  }
})

button('add').onclick = () => {
  const next = refill(run().current)
  if (next) commit(next)
}
button('undo').onclick = rewind
button('hint').onclick = () => {
  const r = run()
  const pair = hint(r.current, r.seed, selected)
  if (!pair) { finish(); return }
  suggestion = pair
  if (!pair.includes(selected)) selected = -1
  updateSelection()
  reveal(selected === pair[0] ? pair[1] : pair[0])
  speak(pair.map(i => cell(i).getAttribute('aria-label')).join(' и '))
  sound(523, 659)
}
function toggleSound() {
  save.sound = !save.sound
  theme()
  store()
  sound(659)
}
function openSettings() { show('settings', settings(save, offline, saved)) }
function showMonth() { show('calendar', calendar(save, month)) }
function openCalendar() {
  month = new Date()
  month.setDate(1)
  showMonth()
}

button('back').onclick = goClassic
button('daily').onclick = openCalendar
button('settings').onclick = openSettings
button('sound').onclick = toggleSound
button('rules').onclick = () => show('rules', rules)

dialog.addEventListener('close', () => {
  if (!dialog.open) clearTimeout(rewardTimer)
})

dialog.addEventListener('click', event => {
  const action = (event.target as Element).closest<HTMLElement>('[data-action]')
  if (event.target === dialog) { dialog.close(); return }
  if (!action) return
  const id = action.dataset.action!
  switch (id) {
    case 'close': dialog.close(); break
    case 'light': case 'dark': case 'auto':
      save.theme = id; theme(); store(); openSettings(); break
    case 'sound': toggleSound(); openSettings(); break
    case 'sunset': save.sunset = !save.sunset; theme(); store(); openSettings(); break
    case 'vibration': save.vibration = !save.vibration; vibrate(25); store(); openSettings(); break
    case 'confirm': show('confirm', confirmRestart(save.active)); break
    case 'new': case 'reset-day':
      if (save.active) save.daily[save.active] = start(save.active)
      else save.classic = start()
      resetView()
      break
    case 'next-stage': {
      const r = run()
      const p = r.current
      r.current = deal(r.seed, p.stage + 1, p.score).position
      r.history = []
      resetView()
      break
    }
    case 'undo': dialog.close(); rewind(); break
    case 'prev': case 'next':
      month.setMonth(month.getMonth() + (id === 'prev' ? -1 : 1))
      showMonth()
      break
    case 'day': goDay(action.dataset.day!); break
    case 'today': goDay(dayKey()); break
    case 'classic': goClassic(); break
    case 'calendar': openCalendar(); break
    case 'month-reward': openReward(dayKey(month).slice(0, 7)); break
    case 'reward-pair': selectRewardTile(action); break
    case 'reward-calendar':
      month = new Date(rewardMonth + '-01T12:00:00')
      showMonth()
      break
  }
})

dark.addEventListener('change', theme)
theme()
render()
if (import.meta.env.PROD) {
  const ready = (message: string) => {
    offline = message
    if (screen === 'settings' && el('offline')) el('offline').textContent = message
  }
  if ('serviceWorker' in navigator) {
    const failed = () => ready('Офлайн-режим недоступен. Проверьте сеть и обновите страницу.')
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(registration => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          if (!registration.active && worker.state === 'redundant') failed()
        })
        return navigator.serviceWorker.ready
      })
      .then(() => ready('Готово к игре без интернета'))
      .catch(failed)
  } else ready('Офлайн-режим требует HTTPS и Service Worker')
}
