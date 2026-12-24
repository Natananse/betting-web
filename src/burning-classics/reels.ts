import { esc, t } from '../shell'

type Line = { line: number; count: number; symbol: string; multiplier: number }
export type Spin = { reels: string[][]; lines: Line[]; scatters: number; multiplier: number }
export type Result = Spin & { baseMultiplier: number; bonusSpins: Spin[] }

export const art = '/art/burning-classics/'
const initial = [
  ['cherry', 'lemon', 'plum'],
  ['plum', 'seven', 'cherry'],
  ['scatter', 'wild', 'orange'],
  ['orange', 'seven', 'lemon'],
  ['lemon', 'cherry', 'plum'],
]

export function symbol(name: string) {
  const names: Record<string, string> = {
    cherry: t('Cherries', 'ቼሪ'), plum: t('Plum', 'ፕለም'), lemon: t('Lemon', 'ሎሚ'),
    orange: t('Orange', 'ብርቱካን'), seven: t('Seven', 'ሰባት'),
    wild: t('Wild crown', 'ዘውድ'), scatter: t('Bell', 'ደወል'),
  }
  return `<img src="${art}${esc(name)}.webp" alt="${names[name]}" data-symbol="${esc(name)}" draggable="false">`
}

export function cabinet() {
  return `<div class="bc-cabinet">
    <div class="bc-reels">${initial.map(reel =>
      `<div class="bc-reel"><div class="bc-strip">${reel.map(symbol).join('')}</div></div>`,
    ).join('')}</div>
    <img class="bc-frame" alt="" src="${art}frame.webp" draggable="false">
  </div>`
}

// One settled wager includes the base spin and every free spin. The strips
// only animate that sequence, and skipping jumps straight to its last grid.
export function createReels(root: HTMLElement) {
  const strips = [...root.querySelectorAll<HTMLElement>('.bc-strip')]
  const audio = new Audio(art + 'reels.mp3')
  audio.volume = .45
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let sound = false
  let stopped = false
  let animations: Animation[] = []
  let previous = initial

  function show(spin: Spin, paths: number[][], bonus: boolean) {
    previous = spin.reels
    strips.forEach((strip, column) => {
      strip.innerHTML = spin.reels[column].map(symbol).join('')
      for (const win of spin.lines) {
        if (column < win.count) strip.children[paths[win.line - 1][column]].classList.add('bc-match')
      }
      if (bonus) strip.querySelectorAll('[data-symbol=scatter]').forEach(el => el.classList.add('bc-match'))
    })
  }

  function skip() {
    stopped = true
    audio.pause()
    animations.forEach(animation => animation.finish())
  }

  async function play(result: Result, paths: number[][], progress: (index: number, landed: boolean) => void) {
    stopped = reduced.matches
    const spins = [result, ...result.bonusSpins]
    for (const [index, spin] of spins.entries()) {
      if (stopped || !root.isConnected) break
      progress(index, false)
      if (sound && !document.hidden) {
        audio.currentTime = 0
        void audio.play().catch(() => {})
      }
      animations = strips.map((strip, col) => {
        const stripSymbols = [...spin.reels[col], ...initial[col], ...initial[(col + 1) % 5], ...previous[col]]
        strip.innerHTML = stripSymbols.map(symbol).join('')
        return strip.animate([
          { transform: 'translateY(-300%)', easing: 'cubic-bezier(.3,0,.5,1)' },
          { transform: 'translateY(2%)', offset: .92 },
          { transform: 'translateY(0)' },
        ], { duration: (820 + col * 130) * (index ? .76 : 1) })
      })
      await Promise.all(animations.map(animation => animation.finished))
      if (stopped || !root.isConnected) break
      show(spin, paths, !index && !!result.bonusSpins.length)
      if (index < spins.length - 1) {
        progress(index, true)
        // Keep the highlighted cells visible between spins, including the triggering bells.
        const hold = strips[0].animate([], { duration: index ? 430 : 950 })
        animations = [hold]
        await hold.finished
      }
    }
    animations = []
    if (stopped && root.isConnected) show(spins[spins.length - 1], paths, false)
  }

  return {
    play, skip,
    setSound(on: boolean) {
      sound = on
      if (!on) audio.pause()
    },
  }
}
