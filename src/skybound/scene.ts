import { t } from '../shell'
import type { Room } from './room'

export const scenery = `
  <canvas class="sb-trail" aria-hidden="true"></canvas>
  <img class="sb-plane" src="/art/skybound-racer.webp" alt="" draggable="false">
  <div class="sb-readout">
    <span class="sb-phase" role="status"></span>
    <strong><span class="sb-number">—</span><small></small></strong>
    <div class="sb-meter"><div></div></div>
  </div>`

export function createScene(stage: HTMLElement) {
  const chart = stage.querySelector('canvas')!
  const ctx = chart.getContext('2d')!
  const plane = stage.querySelector('img')!
  const phaseLabel = stage.querySelector<HTMLElement>('.sb-phase')!
  const number = stage.querySelector<HTMLElement>('.sb-number')!
  const unit = stage.querySelector('small')!
  const meter = stage.querySelector<HTMLElement>('.sb-meter div')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let mountains = false
  let room: Room | undefined
  let receivedAt = 0
  let frame = 0
  let width = 0
  let height = 0

  function plot(x: number, y: number) {
    ctx.clearRect(0, 0, width, height)
    ctx.beginPath()
    ctx.moveTo(0, height)
    ctx.quadraticCurveTo(x / 2, height, x, y)
    ctx.strokeStyle = mountains ? '#ffb139' : '#e7083e'
    ctx.lineWidth = Math.min(5, Math.max(3, width / 260))
    ctx.stroke()
    ctx.lineTo(x, height)
    ctx.closePath()
    ctx.fillStyle = mountains ? '#ff781533' : '#e7083e5c'
    ctx.fill()
  }

  function paint() {
    cancelAnimationFrame(frame)
    const waiting = room?.phase === 'betting'
    const flying = room?.phase === 'flying'
    // Only interpolate movement and the countdown. The server supplies every displayed multiplier.
    const elapsed = reduced.matches ? 0 : Math.min(300, performance.now() - receivedAt)
    if (waiting && room) {
      const left = Math.max(0, room.startsAt - room.now - elapsed)
      number.textContent = (Math.ceil(left / 100) / 10).toFixed(1)
      meter.style.transform = 'scaleX(' + left / 8000 + ')'
    }
    const seconds = !room || waiting ? 0 : Math.max(0, room.now - room.startsAt + elapsed) / 1000
    // Level off as the aircraft approaches the ceiling, then bank gently on long flights.
    const climb = Math.min(1, seconds / 5.5)
    const progress = 1 - (1 - climb) ** 1.55
    const cruise = reduced.matches ? 0 : Math.max(0, seconds - 5.5)
    const drift = (1 - Math.cos(cruise * 1.1)) / 2
    const compact = width < 600
    const x = width * (0.045 + (compact ? 0.675 : 0.703) * progress - drift * 0.045)
    const y = height * (0.965 - 0.74 * progress ** (compact ? 4.5 : 3.5) + drift * 0.16)
    const pitch = (mountains ? -10 : 5) - 9 * progress + 5 * Math.sin(cruise * 1.1)
    const anchor = mountains ? '-7%,-45%' : '-9%,-96%'
    plane.style.transform = `translate3d(${x}px,${y}px,0) rotate(${pitch}deg) translate(${anchor})`
    if (flying) plot(x, y)
    if ((waiting || flying) && !reduced.matches) frame = requestAnimationFrame(paint)
  }

  const observer = new ResizeObserver(() => {
    width = stage.clientWidth
    height = stage.clientHeight
    const scale = Math.min(2, window.devicePixelRatio)
    chart.width = Math.round(width * scale)
    chart.height = Math.round(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    paint()
  })
  observer.observe(stage)
  function changeScenery(enabled: boolean) {
    mountains = enabled
    stage.classList.toggle('sb-mountains', mountains)
    plane.src = mountains
      ? '/art/skybound-plane.svg' + (reduced.matches ? '#rotor' : '')
      : '/art/skybound-racer.webp'
    paint()
  }
  function onMotionChange() {
    changeScenery(mountains)
  }
  reduced.addEventListener('change', onMotionChange)
  return {
    changeScenery,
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
        unit.textContent = next ? (phase === 'betting' ? t('s', 'ሰ') : 'x') : ''
      }
      if (phase !== 'betting') number.textContent = next?.multiplier.toFixed(2) ?? '—'
      paint()
    },
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change', onMotionChange)
    },
  }
}
