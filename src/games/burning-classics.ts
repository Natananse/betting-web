import type { Round, ScreenGame, ScreenState } from './types'
import { arcadeHeader } from '../arcade-header'
import { icon } from '../icons'
import { dictionary, esc, format, t } from '../shell'
import { art, cabinet, createReels, type Result } from '../burning-classics/reels'
import { history, instructions } from '../burning-classics/details'
import '../burning-classics/game.css'

function page() {
  const d = dictionary()
  const help = t('Paytable', 'የክፍያ ሰንጠረዥ')
  const proof = t('Fairness & seeds', 'ፍትሃዊነት እና ዘሮች')
  return `<main class="game-burning-classics">
    ${arcadeHeader()}
    <button class="bc-intro" aria-label="${t('Skip intro', 'መግቢያውን ዝለል')}">
      <img src="${art}intro.png" alt="Burning Classics" fetchpriority="high">
    </button>
    <section class="bc-machine" inert>
      <h1><img src="${art}title.webp" alt="Burning Classics"></h1>
      ${cabinet()}
      <div class="bc-message" role="status"></div>
      <div class="bc-controls">
        <div class="bc-bet">
          <label for="bc-amount">${t('Total bet', 'ጠቅላላ ውርርድ')}</label>
          <div class="bc-step">
            <button data-step="-1" aria-label="${t('Decrease bet', 'ውርርድ ቀንስ')}">−</button>
            <input id="bc-amount" data-stake type="number" min="1" max="10000" required inputmode="numeric">
            <button data-step="1" aria-label="${t('Increase bet', 'ውርርድ ጨምር')}">+</button>
          </div>
        </div>
        <div class="bc-presets">
          ${[10, 50, 100, 500].map(n => `<button data-quick="${n}">${n}</button>`).join('')}
        </div>
        <div class="bc-win">
          <span>${t('Win', 'ድል')}</span>
          <strong data-win>0</strong>
        </div>
        <button class="bc-spin" data-start disabled>${t('Spin', 'አሽከርክር')}</button>
        <button class="bc-spin" data-skip hidden>${t('Skip', 'ዝለል')}</button>
      </div>
      <div class="game-error" role="alert"></div>
      <footer>
        <button data-help>${icon('info')}${help}</button>
        <button data-history>${icon('history')}${d.history}</button>
        <button data-fair>${icon('shield')}${proof}</button>
        <span class="game-notice">${d.cashNotice}</span>
      </footer>
      <dialog class="bc-proof" aria-labelledby="bc-proof-title">
        <button class="dialog-close" aria-label="${d.close}">${icon('close')}</button>
        <h2 id="bc-proof-title">${proof}</h2><p>${d.howVerify}</p>
        <strong>${d.hash}</strong><code></code>
        <label>${d.client}<input data-seed maxlength="128" spellcheck="false"></label>
      </dialog>
    </section>
  </main>`
}

const game: ScreenGame = {
  fields: [],
  mount(root, showDialog, signal) {
    root.innerHTML = page()
    const d = dictionary()
    const get = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
    const intro = get('.bc-intro')
    const machine = get('.bc-machine')
    const stake = get<HTMLInputElement>('[data-stake]')
    const start = get<HTMLButtonElement>('[data-start]')
    const skip = get<HTMLButtonElement>('[data-skip]')
    const help = get<HTMLButtonElement>('[data-help]')
    const proof = get<HTMLDialogElement>('.bc-proof')
    const seed = get<HTMLInputElement>('[data-seed]')
    const sound = get('[data-sound]')
    const message = get('.bc-message')
    const win = get('[data-win]')
    const reels = createReels(root)
    let current: ScreenState
    let last = ''
    let spinning = false
    const tip = t('3 bells award 8 free spins', '3 ደወሎች 8 ነጻ ዙሮችን ይሰጣሉ')
    message.textContent = tip

    function dismiss() {
      clearTimeout(timeout)
      intro.hidden = true
      machine.inert = false
    }
    const timeout = window.setTimeout(dismiss, 1700)
    intro.onclick = dismiss
    skip.onclick = () => reels.skip()
    help.onclick = () => showDialog(instructions(current.rules))
    get('[data-history]').onclick = () => showDialog(history(current.history))
    get('[data-fair]').onclick = () => proof.showModal()
    get('.bc-proof button').onclick = () => proof.close()
    const full = root.querySelector<HTMLButtonElement>('[data-full]')
    if (full) full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {
        full.hidden = true
      }
    }
    signal.addEventListener('abort', () => {
      clearTimeout(timeout)
      reels.skip()
      if (document.fullscreenElement) void document.exitFullscreen()
    })

    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-step]')) {
      button.onclick = () => {
        stake.value = String(Math.min(10000, Math.max(1, Math.round(current.stake) + Number(button.dataset.step))))
        stake.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }

    function controls() {
      const { disabled, stake: amount, commit } = current
      const locked = disabled || spinning
      if (document.activeElement !== stake) stake.value = String(amount)
      stake.disabled = locked
      for (const button of root.querySelectorAll<HTMLButtonElement>('[data-step], [data-quick]')) {
        const { step, quick } = button.dataset
        button.disabled = locked || (step === '-1' && amount === 1) || (step === '1' && amount === 10000)
        if (quick) button.setAttribute('aria-pressed', String(+quick === amount))
      }
      start.disabled = locked || !commit || !stake.validity.valid
      start.hidden = spinning
      skip.hidden = !spinning
      get<HTMLButtonElement>('[data-fair]').disabled = locked || !commit
      get<HTMLButtonElement>('[data-history]').disabled = spinning
      help.disabled = !current.rules.paytable
      const error = !navigator.onLine ? d.offline : current.error
      const invalid = !stake.validity.valid && !locked
      get('.game-error').innerHTML = error
        ? esc(error) + (navigator.onLine ? ` <button data-retry>${d.retry}</button>` : '')
        : invalid ? t('Bet 1–10,000 whole coins.', 'ከ1 እስከ 10,000 ሙሉ ሳንቲሞች ያስገቡ።') : ''
    }

    async function present(round: Round) {
      spinning = true
      win.textContent = '0'
      const result = round.view as Result
      const total = result.bonusSpins.length
      const lines = result.lines.length
      controls()
      try {
        await reels.play(result, current.rules.paylines, (index, landed) => {
          if (!index) {
            message.textContent = landed
              ? t('8 free spins awarded', '8 ነጻ ዙሮች አግኝተዋል')
              : t('Spinning…', 'በመዞር ላይ…')
            return
          }
          const title = `${t('Free spin', 'ነጻ ዙር')} ${index} / ${total}`
          message.textContent = landed ? `${title} · ${format(result.bonusSpins[index - 1].multiplier)}×` : title
        })
      } finally {
        spinning = false
        win.textContent = format(round.payout)
        const summary = total
          ? `${total} ${t('free spins', 'ነጻ ዙሮች')}`
          : lines === 1 ? t('1 winning line', '1 አሸናፊ መስመር') : `${lines} ${t('winning lines', 'አሸናፊ መስመሮች')}`
        message.textContent = lines || total ? `${summary} · ${format(result.multiplier)}×` : t('No winning lines', 'አሸናፊ መስመር የለም')
        controls()
      }
    }

    return data => {
      current = data
      reels.setSound(data.sound)
      sound.innerHTML = icon(data.sound ? 'audio' : 'mute', 19)
      sound.setAttribute('aria-pressed', String(data.sound))
      get('.bc-proof code').textContent = data.commit?.serverSeedHash ?? ''
      if (seed.value !== data.clientSeed) seed.value = data.clientSeed
      if (data.round && data.round.id !== last) {
        last = data.round.id
        void present(data.round)
      } else controls()
    }
  },
}
export default game
