const monthLabel = (month: string) => new Date(month + '-01T12:00:00')
  .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })

const fireflies = Array.from({ length: 22 }, (_, i) =>
  `<i style="--left:${(i * 43 + 7) % 98}%;--top:${(i * 29 + 17) % 95}%;--delay:${i % 7 * -.7}s;--size:${i % 4 + 2}px"></i>`).join('')

const sparks = Array.from({ length: 32 }, (_, i) => {
  const angle = i * Math.PI * 2 / 32
  const distance = 80 + i % 5 * 28
  return `<i style="--x:${Math.round(Math.cos(angle) * distance)}px;--y:${Math.round(Math.sin(angle) * distance * .78)}px;--delay:${i % 5 * 36}ms"></i>`
}).join('')

export function reward(month: string, total: number) {
  const tile = (side: string, label: string) => `<button class="seal-tile" data-action="reward-pair"
    data-side="${side}" aria-label="${label}" aria-pressed="false">5</button>`
  return `
    <div class="reward-scene">
      <div class="reward-fireflies" aria-hidden="true">${fireflies}</div>
      <div class="reward-heading">
        <p class="reward-date">${monthLabel(month)} <span aria-hidden="true">·</span> ${total} из ${total}</p>
        <h2 id="modal-title">Последняя пара</h2>
        <p id="reward-instruction">Соедини две пятёрки, чтобы открыть письмо.</p>
      </div>
      <div class="reward-envelope" role="group" aria-describedby="reward-instruction" aria-label="Печать на конверте">
        <div class="envelope-flap" aria-hidden="true"></div>
        <div class="seal-ripple" aria-hidden="true"></div>
        <div class="seal-sparks" aria-hidden="true">${sparks}</div>
        <div class="seal-pair">${tile('left', 'Левая пятёрка')}<span aria-hidden="true">✦</span>${tile('right', 'Правая пятёрка')}</div>
      </div>
    </div>`
}

export function letter(month: string) {
  return `
    <div class="reward-scene letter-scene">
      <div class="reward-fireflies" aria-hidden="true">${fireflies}</div>
      <div class="reward-letter">
        <div class="letter-seal" aria-hidden="true">♥</div>
        <p class="reward-date">${monthLabel(month)}</p>
        <h2 id="modal-title" tabindex="-1">Для тебя</h2>
        <p>Ты собрала все пары этого месяца.<br>А моя любимая пара — мы с тобой.</p>
        <p>В субботу у нас свидание. Десерт выбираешь ты, остальное я придумал.</p>
      </div>
      <div class="letter-actions">
        <p>✦ <strong>Лавандовый закат</strong> теперь в настройках</p>
        <button data-action="reward-calendar">К календарю</button>
      </div>
    </div>`
}
