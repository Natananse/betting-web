import { t } from '../shell'
import type { Room } from './room'

export const scenery = `
  <div class="sb-landscape" aria-hidden="true"></div>
  <svg class="sb-trail" aria-hidden="true">
    <defs>
      <linearGradient id="sb-fire" x1="0" y1="0" x2="1" y2="0">
        <stop stop-color="#ff5b1a" stop-opacity=".3"/>
        <stop offset=".55" stop-color="#ff8a15"/>
        <stop offset="1" stop-color="#fff89a"/>
      </linearGradient>
      <path id="sb-course"/>
    </defs>
    <g fill="none" stroke-linecap="round">
      <use href="#sb-course" stroke="#ff7a16" opacity=".3" stroke-width="15"/>
      <use href="#sb-course" stroke="#ff5919" stroke-width="7"/>
      <use href="#sb-course" stroke="url(#sb-fire)" stroke-width="5"/>
      <use href="#sb-course" stroke="#fff5bc" stroke-width="2" stroke-dasharray="2 37 1 22" class="sb-embers"/>
    </g>
  </svg>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/art/skybound-plane.svg#rotor">
    <img class="sb-plane" src="/art/skybound-plane.svg" alt="" draggable="false">
  </picture>
  <div class="sb-readout">
    <span class="sb-phase" role="status"></span>
    <strong><span class="sb-number">—</span><small></small></strong>
    <div class="sb-meter"><div></div></div>
  </div>`

export function createScene(stage: HTMLElement) {
  const path = stage.querySelector<SVGPathElement>('#sb-course')!
  const plane = stage.querySelector<HTMLElement>('.sb-plane')!
  const phaseLabel = stage.querySelector<HTMLElement>('.sb-phase')!
  const number = stage.querySelector<HTMLElement>('.sb-number')!
  const unit = stage.querySelector('small')!
  const meter = stage.querySelector<HTMLElement>('.sb-meter div')!
  const readout = stage.querySelector<HTMLElement>('.sb-readout')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let room: Room | undefined
  let receivedAt = 0
  let frame = 0
  let width = stage.clientWidth
  let height = stage.clientHeight

  function paint() {
    const waiting = room?.phase === 'betting'
    const flying = room?.phase === 'flying'
    const elapsed = reduced.matches ? 0 : Math.min(300, performance.now() - receivedAt)
    if (waiting && room) {
      const left = Math.max(0, room.startsAt - room.now - elapsed)
      number.textContent = (Math.ceil(left / 100) / 10).toFixed(1)
      meter.style.transform = 'scaleX(' + left / 8000 + ')'
    }
    // Keep the aircraft below the readout until it has crossed the middle of the valley.
    const seconds = !room || waiting ? 0 : Math.max(0, room.now - room.startsAt + elapsed) / 1000
    const progress = 1 - Math.exp(-seconds / 4.6)
    const wave = reduced.matches ? 0 : Math.sin(performance.now() / 650)
    const compact = width < 600
    const climb = progress ** (compact ? 5 : 4)
    const x = width * (0.09 + (compact ? 0.585 : 0.64) * progress)
    const y = height * (0.804 - 0.42 * climb) + wave * (compact ? 2 : 4)
    const pitch = -7 - 24 * climb + 2 * wave
    readout.style.left = (flying ? 50 - (compact ? 14 : 6) * climb : 50) + '%'
    plane.style.transform = `translate3d(${x}px,${y}px,0) rotate(${pitch}deg) translate(-6%,-45%)`
    if (!waiting && room) {
      const base = height * 0.915
      path.setAttribute(
        'd',
        `M-10 ${base} C${x * 0.4} ${base} ${x * 0.7} ${y + (base - y) * 0.78} ${x + 6} ${y - 1}`
      )
    }
    if ((waiting || flying) && !reduced.matches) frame = requestAnimationFrame(paint)
  }
  const observer = new ResizeObserver(() => {
    width = stage.clientWidth
    height = stage.clientHeight
    cancelAnimationFrame(frame)
    paint()
  })
  observer.observe(stage)
  return {
    update(next?: Room) {
      room = next
      receivedAt = performance.now()
      const phase = next?.phase ?? 'connecting'
      if (stage.dataset.phase !== phase) {
        stage.dataset.phase = phase
        phaseLabel.textContent = {
          betting: t('Takeoff in', 'ለመነሳት'),
          flying: t('In flight', 'በበረራ ላይ'),
          ended: t('Flight ended', 'በረራው አለቀ'),
          connecting: t('Connecting…', 'በመገናኘት ላይ…'),
        }[phase]
        unit.textContent = next ? (phase === 'betting' ? t('s', 'ሰ') : '×') : ''
      }
      if (phase !== 'betting') number.textContent = next?.multiplier.toFixed(2) ?? '—'
      cancelAnimationFrame(frame)
      paint()
    },
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
    },
  }
}
