import { icon } from '../icons'
import type { Round } from '../games/types'
import hen from './hen.svg?raw'
import traffic from './traffic.svg?raw'
import './road.css'

export type LaneOdds = { chance: number; multipliers: number[] }
export const factor = (x: number) => x.toFixed(2) + '×'

const cars = ['taxi', 'car', 'van', 'car', 'taxi', 'van', 'car']
function lane(i: number) {
  const model = cars[i % cars.length]
  const time = model === 'van' ? 5.8 : model === 'taxi' ? 5.1 : 4.6
  const offset = [0.31, 0.75, 0.12, 0.61, 0.95, 0.37, 0.74][i % cars.length]
  return `<div class="hr-lane ${i % 2 ? 'up' : 'down'}">
    <div class="hr-traffic" style="--speed:${time}s;--offset:-${time * offset}s">
      <svg viewBox="0 0 100 180" style="color:${i % 3 ? '#ff3844' : '#178aff'}"><use href="#${model}"/></svg>
    </div>
    <div class="hr-token"><b></b>${icon('check')}</div>
    <div class="hr-gate"></div>
    <span class="hr-index">${String(i + 1).padStart(2, '0')}</span>
  </div>`
}

export function buildRoad(stage: HTMLElement, count: number) {
  stage.innerHTML = `${traffic}
    <div class="hr-world" aria-hidden="true">
      <div class="hr-verge"></div>
      ${Array.from({ length: count }, (_, i) => lane(i)).join('')}
      <div class="hr-verge hr-finish"></div>
      <div class="hr-bird">${hen}<span class="hr-stars">✦ ★ ✦</span></div>
    </div>
    <div class="hr-banner" role="status" hidden></div>`
  const world = stage.querySelector<HTMLElement>('.hr-world')!
  const bird = stage.querySelector<HTMLElement>('.hr-bird')!
  const lanes = Array.from(stage.querySelectorAll<HTMLElement>('.hr-lane'))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let previous: Round | null = null
  let previousOdds: LaneOdds | undefined
  return (odds: LaneOdds, round: Round | null) => {
    if (previous === round && previousOdds === odds) return
    const cleared: number = round?.view.cleared ?? 0
    const hit = round?.view.hit
    const at = cleared + Number(!!hit)
    const moved =
      round && previous?.id === round.id && at > previous.view.cleared && !previous.view.hit
    const settled = round?.status === 'settled'
    world.classList.toggle('hr-moving', !!moved)
    world.style.setProperty('--hr-at', String(at))
    stage.dataset.phase = hit ? 'hit' : settled ? 'paid' : round ? 'active' : 'ready'
    for (const [i, lane] of lanes.entries()) {
      const multiplier = odds.multipliers[i]
      lane.dataset.state =
        i < cleared
          ? 'safe'
          : i === cleared && hit
            ? 'hit'
            : i === cleared && !settled
              ? 'next'
              : 'future'
      lane.querySelector('b')!.textContent = factor(multiplier)
      lane.classList.toggle('hr-long', multiplier >= 100)
    }
    previous = round
    previousOdds = odds
    if (moved && !reduced.matches) {
      const jump = bird
        .querySelector('.hr-hen')!
        .animate(
          [
            { transform: 'translateY(0) rotate(0)' },
            { transform: 'translateY(-36%) rotate(-9deg)', offset: 0.42 },
            { transform: 'translateY(1%) rotate(4deg)', offset: 0.85 },
            { transform: 'translateY(0) rotate(0)' },
          ],
          { duration: 390, easing: 'ease-in-out' },
        )
      function swing(part: string, rotate: string) {
        bird.querySelector(part)!.animate([{ rotate: '0deg' }, { rotate }, { rotate: '0deg' }], 350)
      }
      swing('.hr-wing', '55deg')
      swing('.hr-front-leg', '-52deg')
      swing('.hr-back-leg', '45deg')
      return jump
    }
  }
}
