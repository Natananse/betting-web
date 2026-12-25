import type { Round, ScreenGame, ScreenState, View } from './games/types'
import { icon } from './icons'
import { dictionary, esc, format, t } from './shell'

type Prefix = 'bc' | 'bf'
type SpinConfig = {
  prefix: Prefix
  page: () => string
  setup: (root: HTMLElement) => {
    skip: () => void
    setSound: (on: boolean) => void
    update?: (rules: View) => void
    play: (round: Round, rules: View) => Promise<void>
  }
  instructions: (rules: View) => string
  history: (rounds: Round[], rules: View) => string
}

export function spinControls(prefix: Prefix): string {
  const d = dictionary()
  const help = t('Paytable', 'የክፍያ ሰንጠረዥ')
  const proof = t('Fairness & seeds', 'ፍትሃዊነት እና ዘሮች')
  return `<div class="${prefix}-controls">
    <div class="${prefix}-bet">
      <label for="${prefix}-amount">${t('Total bet', 'ጠቅላላ ውርርድ')}</label>
      <div class="${prefix}-step">
        <button data-step="-1" aria-label="${t('Decrease bet', 'ውርርድ ቀንስ')}">−</button>
        <input id="${prefix}-amount" data-stake type="number" min="1" max="10000" required inputmode="numeric">
        <button data-step="1" aria-label="${t('Increase bet', 'ውርርድ ጨምር')}">+</button>
      </div>
    </div>
    <div class="${prefix}-presets">
      ${[10, 50, 100, 500].map(n => `<button data-quick="${n}">${n}</button>`).join('')}
    </div>
    <div class="${prefix}-win">
      <span>${t('Win', 'ድል')}</span>
      <strong data-win>0</strong>
    </div>
    <button class="${prefix}-spin" data-start disabled>${t('Spin', 'አሽከርክር')}</button>
    <button class="${prefix}-spin" data-skip hidden>${t('Skip', 'ዝለል')}</button>
  </div>
  <div class="game-error ${prefix}-error" role="alert"></div>
  <footer>
    <button data-help disabled>${icon('info')}${help}</button>
    <button data-history>${icon('history')}${d.history}</button>
    <button data-fair>${icon('shield')}${proof}</button>
    <span class="game-notice">${d.cashNotice}</span>
  </footer>
  <dialog class="${prefix}-proof" aria-labelledby="${prefix}-proof-title">
    <button class="dialog-close" aria-label="${d.close}">${icon('close')}</button>
    <h2 id="${prefix}-proof-title">${proof}</h2><p>${d.howVerify}</p>
    <strong>${d.hash}</strong><code></code>
    <label>${d.client}<input data-seed maxlength="128" spellcheck="false"></label>
  </dialog>`
}

export function spinGame(config: SpinConfig): ScreenGame {
  const { prefix, page, setup, instructions, history } = config
  const mount: ScreenGame['mount'] = (root, showDialog, signal) => {
    root.innerHTML = page()
    const d = dictionary()
    const get = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
    const intro = get(`.${prefix}-intro`)
    const machine = get(`.${prefix}-machine`)
    const stake = get<HTMLInputElement>('[data-stake]')
    const start = get<HTMLButtonElement>('[data-start]')
    const skip = get<HTMLButtonElement>('[data-skip]')
    const help = get<HTMLButtonElement>('[data-help]')
    const proof = get<HTMLDialogElement>(`.${prefix}-proof`)
    const seed = get<HTMLInputElement>('[data-seed]')
    const sound = get('[data-sound]')
    const win = get('[data-win]')
    const scene = setup(root)
    let current: ScreenState
    let last = ''
    let spinning = false
    let rules: View | undefined

    function dismiss() {
      clearTimeout(timeout)
      intro.hidden = true
      machine.inert = false
    }
    const timeout = window.setTimeout(dismiss, prefix === 'bf' ? 2000 : 1700)
    intro.onclick = dismiss
    skip.onclick = () => scene.skip()
    help.onclick = () => showDialog(instructions(current.rules))
    get('[data-history]').onclick = () => showDialog(history(current.history, current.rules))
    get('[data-fair]').onclick = () => proof.showModal()
    proof.querySelector<HTMLButtonElement>('.dialog-close')!.onclick = () => proof.close()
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
      scene.skip()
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
      start.disabled = locked || !commit || !rules || !stake.validity.valid
      start.hidden = spinning
      skip.hidden = !spinning
      get<HTMLButtonElement>('[data-fair]').disabled = locked || !commit
      get<HTMLButtonElement>('[data-history]').disabled = spinning || !rules
      help.disabled = !rules
      const error = !navigator.onLine ? d.offline : current.error
      const invalid = !stake.validity.valid && !locked
      get(`.${prefix}-error`).innerHTML = error
        ? esc(error) + (navigator.onLine ? ` <button data-retry>${d.retry}</button>` : '')
        : invalid ? t('Bet 1–10,000 whole coins.', 'ከ1 እስከ 10,000 ሙሉ ሳንቲሞች ያስገቡ።') : ''
    }

    async function present(round: Round, rules: View) {
      spinning = true
      win.textContent = '0'
      controls()
      try {
        await scene.play(round, rules)
      } finally {
        spinning = false
        win.textContent = format(round.payout)
        controls()
      }
    }

    return data => {
      current = data
      scene.setSound(data.sound)
      sound.innerHTML = icon(data.sound ? 'audio' : 'mute', 19)
      sound.setAttribute('aria-pressed', String(data.sound))
      proof.querySelector('code')!.textContent = data.commit?.serverSeedHash ?? ''
      if (seed.value !== data.clientSeed) seed.value = data.clientSeed
      if (rules !== data.rules) {
        rules = Object.keys(data.rules).length ? data.rules : undefined
        if (rules) scene.update?.(rules)
      }
      if (rules && data.round && data.round.id !== last) {
        last = data.round.id
        void present(data.round, rules)
      } else controls()
    }
  }
  return { fields: [], mount }
}
