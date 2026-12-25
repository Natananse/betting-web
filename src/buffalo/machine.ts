import type { Round, View } from '../games/types'
import { esc, format, t } from '../shell'

type Jackpot = 'grand' | 'major' | 'mini'
type Value = number | Jackpot
type Coin = { cell: number; value: Value }
export type Result = {
  index: number
  coins: Coin[]
  respins: { coin: Coin | null; remaining: number }[]
  multiplier: number
}

const tiers: Jackpot[] = ['grand', 'major', 'mini']
// Sample prizes occupy the four boards only until the first paid round.
const preview: Value[][] = [
  [30, 10, 16, 6, 4, 4, 'mini', 10, 30, 20, 10, 6, 24, 10, 14],
  [16, 10, 30, 24, 10, 4, 14, 8, 12, 14, 20, 8, 24, 8, 30],
  [2, 12, 8, 8, 20, 6, 20, 'major', 24, 16, 12, 12, 4, 12, 8],
  [6, 12, 8, 4, 'major', 10, 8, 30, 10, 8, 10, 6, 14, 8, 16],
]

function coin(value: Value) {
  const text = typeof value === 'number' ? value : value.toUpperCase()
  return `<span class="bf-coin" data-value="${esc(value)}">${esc(text)}</span>`
}

export function cabinet() {
  const prizes = `<div class="bf-prizes">${tiers.map(name =>
    `<div class="bf-${name}">${name}<span data-jackpot="${name}"></span></div>`,
  ).join('')}</div>`
  return `<div class="bf-marquee">
      ${prizes}
      <h1><img src="/art/buffalo/title.webp" alt="Buffalo Hold and Win Extreme"></h1>
      ${prizes}
    </div>
    <div class="bf-play">
      <div class="bf-wheel">
        <div class="bf-disc">
          <img src="/art/buffalo/wheel.webp" alt="" draggable="false">
          <div class="bf-segments"></div>
        </div>
        <img class="bf-pointer" src="/art/buffalo/pointer.webp" alt="" draggable="false">
      </div>
      <div class="bf-boards" aria-hidden="true">
        ${preview.map(board => `<div class="bf-board">${board.map(value =>
          `<div class="bf-cell">${coin(value)}</div>`,
        ).join('')}</div>`).join('')}
      </div>
      <div class="bf-caption">Buffalo Bonus</div>
      <div class="bf-caption">Hold and Win Extreme</div>
    </div>`
}

export function landed(result: Result) {
  return [...result.coins, ...result.respins.flatMap(step => step.coin ? [step.coin] : [])]
}

export function sector(result: Result, rules: View) {
  const value = rules.segments[result.index]
  return value === 'hold' ? 'HOLD' : value + '×'
}

export function setup(root: HTMLElement) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!
  const cells = [...root.querySelectorAll<HTMLElement>('.bf-cell')]
  const disc = find('.bf-disc')
  const boards = find('.bf-boards')
  const labels = root.querySelectorAll<HTMLElement>('[data-jackpot]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const wheel = new Audio('/art/burning-classics/reels.mp3')
  const drop = new Audio('/art/bingo/ball.mp3')
  wheel.volume = .38
  drop.volume = .4
  let sound = false
  let stopped = false
  let angle = 0
  const active = new Set<Animation>()

  function update(rules: View) {
    for (const label of labels) {
      label.textContent = rules.jackpots[label.dataset.jackpot!] + '×'
    }
    find('.bf-segments').innerHTML = rules.segments.map((value: number | 'hold', index: number) =>
      `<div style="transform:rotate(${index * 360 / rules.segments.length}deg)">
        ${value === 'hold' ? '<span>HOLD</span>' : esc(value) + '×'}
      </div>`,
    ).join('')
  }

  function status(title: string, detail: string) {
    root.querySelector('.bf-summary')?.remove()
    find('.bf-status strong').textContent = title
    find('.bf-status span').textContent = detail
  }

  function effect(audio: HTMLAudioElement) {
    if (!sound || stopped || document.hidden) return
    audio.currentTime = 0
    void audio.play().catch(() => {})
  }

  async function animate(el: Element, frames: Keyframe[], duration: number) {
    if (stopped) return
    const animation = el.animate(frames, { duration })
    active.add(animation)
    try {
      await animation.finished
    } finally {
      active.delete(animation)
    }
  }

  function silence() {
    wheel.pause()
    drop.pause()
  }

  function skip() {
    stopped = true
    silence()
    active.forEach(animation => animation.finish())
  }

  function insert({ cell, value }: Coin) {
    cells[cell].innerHTML = coin(value)
    if (typeof value === 'string') {
      labels.forEach(label => {
        if (label.dataset.jackpot === value) label.parentElement!.classList.add('bf-hit')
      })
    }
    return cells[cell].firstElementChild!
  }

  async function reveal(item: Coin) {
    effect(drop)
    await animate(insert(item), [
      { transform: 'perspective(200px) rotateY(115deg) scale(.5)', opacity: .25 },
      { transform: 'perspective(200px) rotateY(-18deg) scale(1.2)', offset: .68 },
      { transform: 'perspective(200px) rotateY(0deg) scale(1)' },
    ], 290)
  }

  // Animation consumes the complete settled result. Neither Skip nor a respin
  // requests more coins or places another bet.
  async function play(round: Round, rules: View) {
    const result = round.view as Result
    const target = (360 - result.index * 360 / rules.segments.length) % 360
    const end = angle + 1080 + (target - angle + 360) % 360
    stopped = reduced.matches
    cells.forEach(cell => cell.replaceChildren())
    labels.forEach(label => label.parentElement!.classList.remove('bf-hit'))
    boards.classList.add('bf-running')
    status(t('Spinning…', 'በመዞር ላይ…'), t('Collecting coins', 'ሳንቲሞችን በመሰብሰብ ላይ'))
    effect(wheel)
    const coins = landed(result)
    try {
      const spin = animate(disc, [
        { transform: `rotate(${angle}deg)`, easing: 'cubic-bezier(.18,.52,.22,1)' },
        { transform: `rotate(${end}deg)` },
      ], 1850)
      disc.style.transform = `rotate(${target}deg)`
      angle = target
      await animate(boards, [], 460)
      for (const item of result.coins) {
        if (stopped) break
        await reveal(item)
      }
      await spin
      let remaining = rules.respins
      for (const step of result.respins) {
        if (stopped) break
        status('HOLD', t(`Respins left · ${remaining}`, `ቀሪ ነጻ ዙሮች · ${remaining}`))
        await animate(boards, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.55)' }, { filter: 'brightness(1)' }], 720)
        if (stopped) break
        if (step.coin) await reveal(step.coin)
        remaining = step.remaining
      }
    } finally {
      boards.classList.remove('bf-running')
      if (stopped && root.isConnected) coins.forEach(insert)
      const bonus = result.respins.length
      const title = bonus
        ? t(`HOLD · ${bonus} respins`, `HOLD · ${bonus} ነጻ ዙሮች`)
        : t(`${sector(result, rules)} wheel`, `${sector(result, rules)} መንኮራኩር`)
      status(title, t(`${format(result.multiplier)}× total`, `ጠቅላላ ${format(result.multiplier)}×`))
      const values = coins.map(c => c.value).join(', ')
      const paid = format(round.payout)
      const summary = document.createElement('span')
      summary.className = 'bf-summary'
      summary.textContent = t(`Landed ${values}. Payout ${paid} coins.`, `${values} ወድቀዋል። ክፍያ ${paid} ሳንቲሞች።`)
      find('.bf-status').append(summary)
    }
  }

  return {
    update, play, skip,
    setSound(on: boolean) {
      sound = on
      if (!on) silence()
    },
  }
}
