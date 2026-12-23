import { icon } from './icons.ts'
import { dayKey, monthProgress, type Save } from './storage.ts'
import type { Position } from './game.ts'

export const number = (n: number) => n.toLocaleString('ru-RU')
export const dateLabel = (day: string) => new Date(day + 'T12:00:00')
  .toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
const title = (s: string) => '<h2 id="modal-title">' + s + '</h2>'
const action = (key: string, label: string, cls = 'primary') =>
  `<button class="wide ${cls}" data-action="${key}">${label}</button>`

export const rules = title('Как играть') + `
  <p>Очистите поле, выбирая по две цифры. Они должны совпадать или давать в сумме 10.</p>
  <div class="examples"><b>4</b><b>4</b><span>или</span><b>3</b><b>7</b></div>
  <p><strong>Соединяйте по прямой</strong> в любом направлении, в том числе по диагонали. Между цифрами могут быть только пустые клетки.</p>
  <p>Последняя цифра строки соединяется с первой цифрой следующей. Пустая строка исчезает.</p>
  <p><strong>Нет пар?</strong> Нажмите «Добавить». Уцелевшие цифры повторятся внизу в том же порядке. Есть 4 добавления на этап. Когда закончатся и они, и пары, партия завершится.</p>
  <p>Очистите поле, чтобы перейти дальше. Подсказки бесплатны. Если выбрать цифру, подсказка по возможности найдёт пару для неё.</p>
  <div class="points"><span>Соседняя пара <b>+1</b></span><span>Через пустоты <b>+4</b></span>
  <span>За строку <b>+10</b></span><span>За поле <b>+150</b></span></div>
  ` + action('close', 'Понятно')

export function settings(save: Save, offline: string, saved: boolean) {
  const toggle = (id: 'sound' | 'vibration', label: string) =>
    `<button class="switch" role="switch" aria-checked="${save[id]}" data-action="${id}">${label}<span></span></button>`
  return title('Настройки') + `
    <h3>Тема</h3>
    <div class="themes">${['Системная', 'Светлая', 'Тёмная'].map((name, i) => {
      const mode = ['auto', 'light', 'dark'][i]
      return `<button aria-pressed="${save.theme === mode}" data-action="${mode}">${name}</button>`
    }).join('')}</div>
    ${save.openedLetters?.length ?
      `<button class="switch" role="switch" aria-checked="${!!save.sunset}" data-action="sunset">Фон «Лавандовый закат»<span></span></button>` : ''}
    ${toggle('sound', 'Звук')}
    ${'vibrate' in navigator ? toggle('vibration', 'Вибрация') : ''}
    <div class="info" id="offline">${offline}</div>
    <div class="info">${saved ? 'Прогресс сохранён на устройстве' : 'Хранилище недоступно. Прогресс может пропасть.'}</div>
    ` + action('confirm', icon('reset') + (save.active ? 'Начать задачу заново' : 'Новая игра'), 'soft')
}

export function confirmRestart(day: string) {
  return title(day ? 'Начать задачу заново?' : 'Начать новую игру?') +
    '<p>Текущая ' + (day ? 'задача' : 'партия') + ' начнётся с первого хода. Рекорд и награды сохранятся.</p>' +
    action('new', 'Начать заново') + action('close', 'Продолжить игру', 'soft')
}

export function calendar(save: Save, month: Date) {
  const m = month.getMonth()
  const key = dayKey(month).slice(0, 7)
  const { count, total } = monthProgress(save.completed, key)
  const today = dayKey()
  const scores = Object.entries(save.completed).filter(([d]) => d.startsWith(key))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
  const days = Array.from({ length: total }, (_, i) => {
    const day = key + '-' + String(i + 1).padStart(2, '0')
    const done = day in save.completed
    const label = done ? ', выполнено' : save.daily[day] ? ', в процессе' : ''
    return `<button class="${day === today ? 'today ' : ''}${done ? 'done' : save.daily[day] ? 'started' : ''}"
      data-action="day" data-day="${day}" ${day > today ? 'disabled' : ''} aria-label="${dateLabel(day) + label}">${i + 1}</button>`
  }).join('')
  const season = ['Зимняя', 'Весенняя', 'Летняя', 'Осенняя'][Math.floor(((m + 1) % 12) / 3)]
  return title('Задача дня') + `
    <div class="month"><button aria-label="Предыдущий месяц" data-action="prev">${icon('prev')}</button>
      ${month.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
      <button aria-label="Следующий месяц" data-action="next" ${key >= today.slice(0, 7) ? 'disabled' : ''}>${icon('next')}</button></div>
    <div class="calendar">
    ${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(d => '<span>' + d + '</span>').join('')}
    ${'<i></i>'.repeat((month.getDay() + 6) % 7)}${days}
    </div>
    <p class="info">Выберите день и очистите одно поле. Классическая партия сохранится.</p>
    <div class="medals">
      <strong>${season} коллекция · ${count} из ${total}</strong>
      <div>${[3, 7, 14, total].map(n => `<span class="${n <= count ? 'earned' : ''}">${icon(n === total ? 'trophy' : 'star')}${n}</span>`).join('')}</div>
      ${count === total
        ? action('month-reward', save.openedLetters?.includes(key) ? 'Перечитать письмо' : 'Открыть награду')
        : '<p class="month-secret">В этом месяце спрятана ещё одна пара.</p>'}
    </div>
    ${count ? `<details class="ranking"><summary>Личный турнир за месяц</summary>
      <p class="info">Три лучших результата за разные дни. Переиграйте задачу, чтобы поднять её в таблице.</p>
      ${scores.slice(0, 3).map(([day, score], i) =>
        `<button data-action="day" data-day="${day}">${i + 1}. ${dateLabel(day)}<strong>${number(score)}</strong></button>`).join('')}
      </details>` : ''}
  ` + action('today', save.completed[today] ? 'Итоги сегодняшней задачи' : save.daily[today] ? 'Продолжить задачу дня' : 'Играть сегодня')
}

export function result(p: Position, active: string, cleared: boolean, canUndo: boolean) {
  const heading = !cleared ? 'Ходов больше нет' : active ? 'Задача решена!' : 'Этап ' + p.stage + ' пройден!'
  return `<div class="result">${icon(cleared ? 'trophy' : 'stage')}${title(heading)}
    <p>${cleared ? 'Поле очищено! Бонус +150 уже в счёте.' : 'Все добавления использованы. Можно попробовать ещё раз.'}</p>
    <strong>${number(p.score)}</strong><p>Общий счёт</p></div>` +
    (cleared ? (active ? action('classic', 'Вернуться в классику') + action('calendar', 'Другие задачи', 'soft')
      : action('next-stage', 'Этап ' + (p.stage + 1) + ' ' + icon('next')))
      : action('new', active ? 'Попробовать ещё раз' : 'Новая игра') + (canUndo ? action('undo', 'Отменить ход', 'soft') : '')) +
    (active && cleared ? action('reset-day', 'Переиграть задачу', 'soft') : '')
}
