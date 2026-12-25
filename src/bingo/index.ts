import { arcadeHeader } from '../arcade-header'
import { icon } from '../icons'
import { dictionary, format, t } from '../shell'
import { connectBingo, type Room, type Rules } from './room'
import { sidebar, renderSidebar, help, type Section, type Filter } from './tickets'
import { mountChat } from './chat'
import './bingo.css'

function gamePage() {
  const d = dictionary()
  return `<main class="game-bingo">
    ${arcadeHeader()}
    <div class="bi-hall">
      <div class="bi-loading" role="status">${t('Loading Bingo…', 'ቢንጎ በመጫን ላይ…')}</div>
      <div class="bi-layout" inert>
        ${sidebar()}
        <section class="bi-game" aria-label="${t('Bingo', 'ቢንጎ')}">
          <div class="bi-caller">
            <h1>${t('Bingo', 'ቢንጎ')}</h1>
            <strong class="bi-ball" data-ball aria-live="polite"></strong>
            <div class="bi-counter"><b>0</b><span>/</span>20</div>
            <div class="bi-trail"></div>
            <div class="bi-prompt"></div>
          </div>
          <div class="bi-board">${Array.from({length:80}, (_, i) =>
            `<button type="button" data-number="${i+1}" aria-pressed="false">${i+1}</button>`).join('')}
          </div>
          <div class="bi-controls">
            <button data-quick-pick>${icon('dice', 19)}${t('Quick pick', 'ፈጣን ምርጫ')}</button>
            <button data-clear>${t('Clear', 'አጽዳ')}</button>
            <div class="bi-stake">
              <button data-change="-1" aria-label="${t('Decrease bet','ውርርድ ቀንስ')}">−</button>
              <input type="number" inputmode="numeric" data-stake required min="1" max="10000" value="100" aria-label="${d.bet}">
              <button data-change="1" aria-label="${t('Increase bet','ውርርድ ጨምር')}">+</button>
            </div>
            <button data-place disabled>${t('Place ticket', 'ትኬት አስገባ')}</button>
          </div>
          <div class="bi-info"><button data-rates>${icon('grid', 15)} ${t('Paytable', 'የክፍያ ሰንጠረዥ')}</button>
            <span data-status role="status"></span>
            <button data-rules>${icon('info', 16)} ${t('Rules', 'ደንቦች')}</button>
          </div>
          <div class="bi-notice">${d.cashNotice}</div>
        </section>
        <aside class="bi-chat" aria-label="${t('Room chat','የክፍሉ ውይይት')}"></aside>
      </div>
    </div>
  </main>`
}

function quickPick() {
  const bag = Array.from({length: 80}, (_, i) => i + 1)
  return Array.from({length: 5}, () => bag.splice(Math.floor(Math.random() * bag.length), 1)[0])
}

// The dots describe completed draws only. Wait for five rounds before ranking.
function markFrequency(cells: HTMLButtonElement[], recent: Room['recent']) {
  if (recent.length < 5) return
  const counts = Array<number>(80).fill(0)
  for (const draw of recent) for (const n of draw.draw) counts[n - 1]++
  const ranked = cells.map((_, i) => i).sort((a, b) => counts[b] - counts[a])
  cells.forEach((cell, i) => {
    cell.classList.toggle('bi-more', ranked.slice(0, 5).includes(i))
    cell.classList.toggle('bi-less', ranked.slice(-5).includes(i))
    cell.title = t('Times drawn', 'የወጣበት ብዛት') + ' · ' + counts[i] + ' / ' + recent.length
  })
}

export function mountBingo(root: HTMLElement, url: string, showDialog: (html: string) => void) {
  root.innerHTML = gamePage()
  const game = root.querySelector<HTMLElement>('.game-bingo')!
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => game.querySelector<T>(selector)!
  const button = (selector: string) => get<HTMLButtonElement>(selector)
  const stake = get<HTMLInputElement>('[data-stake]')
  const cells = [...game.querySelectorAll<HTMLButtonElement>('[data-number]')]
  const side = get('.bi-side')
  const ball = get('[data-ball]')
  const sound = button('[data-sound]')
  const audio = new Audio('/art/bingo/ball.mp3')
  audio.volume = .35
  const controller = new AbortController()
  const { signal } = controller
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let volume = localStorage.getItem('eat.sound') === 'on'
  let room: Room | undefined
  let rules: Rules | undefined
  let section: Section = 'game'
  let filter: Filter = 'all'
  let size = 5
  let picks: number[] = []
  let locked = true
  let error = ''
  let notice = ''
  let lastDraw = ''
  let statusTimeout: number
  const playText = t('Place ticket', 'ትኬት አስገባ')
  const payLabel = t('Payout', 'ክፍያ')

  function dismissIntro() {
    get('.bi-loading').hidden = true
    get('.bi-layout').inert = false
  }
  const intro = window.setTimeout(dismissIntro, 820)
  get('.bi-loading').onclick = dismissIntro

  function soundDisplay() {
    sound.innerHTML = icon(volume ? 'audio' : 'mute', 19)
    sound.setAttribute('aria-pressed', String(volume))
  }
  soundDisplay()
  sound.onclick = () => {
    volume = !volume
    if (!volume) audio.pause()
    localStorage.setItem('eat.sound', volume ? 'on' : 'off')
    soundDisplay()
  }
  const full = game.querySelector<HTMLButtonElement>('[data-full]')
  if (full) full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { full.hidden = true }
  }

  function showDraw(data: Room) {
    const { phase, draw, startsAt, now } = data
    const countdown = Math.max(1, Math.ceil((startsAt - now) / 1000))
    const key = data.id + '-' + draw.length
    game.dataset.phase = phase
    const open = phase === 'betting'
    const prev = get('.bi-trail')
    const prompt = get('.bi-prompt')
    if (key !== lastDraw) {
      const called = draw.length > 0 && lastDraw.startsWith(data.id + '-')
      lastDraw = key
      ball.textContent = String(open ? countdown : draw[draw.length - 1])
      get('.bi-counter b').textContent = String(draw.length)
      prev.innerHTML = draw.slice(0, -1).map(n => `<span class="bi-ball">${n}</span>`).join('')
      if (called && !document.hidden) {
        if (!reduced.matches) ball.animate([
          { transform:'translateY(24%) rotate(-30deg) scale(.64)', opacity: .4 },
          { transform:'translateY(6%) rotate(4deg)', offset: .7 },
          { transform:'translateY(0)' },
        ], { duration: 310, easing: 'ease-out' })
        if (volume) {
          audio.currentTime = 0
          void audio.play().catch(() => {})
        }
      }
    }
    if (open) ball.textContent = String(countdown)
    prompt.hidden = !open
    if (open) prompt.innerHTML = `<strong>${t('Draw starts in', 'ዕጣው ሊጀምር')} ${countdown} ${t('seconds', 'ሰከንድ')}</strong>
      <span>${t('Pick 1–10 numbers', 'ከ1–10 ቁጥሮች ይምረጡ')}</span>`
  }

  function render() {
    const status = get('[data-status]')
    if (!room || !rules) {
      status.textContent = error || dictionary().loading
      return
    }
    const open = room.phase === 'betting'
    const full = room.mine.length >= rules.maxTickets
    const selected = new Set(room.mine.flatMap(item => item.picks))
    const called = new Set(room.draw)
    const last = room.draw.at(-1)
    cells.forEach((cell, i) => {
      const n = i + 1
      const active = picks.includes(n)
      cell.setAttribute('aria-pressed', String(active))
      cell.classList.toggle('bi-owned', selected.has(n))
      cell.classList.toggle('bi-called', called.has(n))
      cell.classList.toggle('bi-current', last === n)
      cell.disabled = locked || (!active && picks.length >= 10)
    })
    const pending = button('[data-place]')
    const valid = stake.validity.valid
    const nextIn = Math.ceil((room.nextAt - room.now) / 1000)
    const paid = room.mine.reduce((sum, item) => sum + (item.payout ?? 0), 0)
    pending.disabled = locked || !open || full || !valid || !picks.length
    pending.textContent = !open
      ? t('Next draw', 'ቀጣይ ዕጣ') + ' · ' + nextIn + t('s', 'ሰ')
      : full ? t('5 tickets placed', '5 ትኬቶች ገብተዋል') : playText
    button('[data-clear]').disabled = locked || !picks.length
    button('[data-quick-pick]').disabled = locked
    stake.disabled = locked
    button('[data-change="-1"]').disabled = locked || Number(stake.value) <= 1
    button('[data-change="1"]').disabled = locked || Number(stake.value) >= 10000
    const fallback = room.phase === 'ended' && room.mine.length
      ? `${payLabel} · ${format(paid)} ${dictionary().coinUnit}`
      : !open && !picks.length
        ? t('Pick for the next draw', 'ለቀጣዩ ዕጣ ይምረጡ')
        : `${picks.length} / 10 ${t('selected', 'ተመርጠዋል')}`
    status.textContent = error || (!valid ? t('Bet 1–10,000 whole coins', 'ከ1–10,000 ሙሉ ሳንቲሞች') : notice || fallback)
    status.classList.toggle('bi-error', !!error || !valid)
    renderSidebar(side, room, rules, section, filter, picks, size, locked)
  }

  function onAccepted(type: 'bet' | 'cancel') {
    if (type === 'bet') picks = []
    section = 'game'
    filter = 'mine'
    notice = type === 'bet' ? t('Ticket placed', 'ትኬት ገብቷል') : t('Bet refunded', 'ውርርድ ተመልሷል')
    clearTimeout(statusTimeout)
    statusTimeout = window.setTimeout(() => { notice = ''; render() }, 1600)
  }
  const send = connectBingo(url, signal, (next, prices, disabled, feedback) => {
    if (next && next.recent[0]?.id !== room?.recent[0]?.id) markFrequency(cells, next.recent)
    room = next
    rules = prices
    locked = disabled
    error = feedback
    if (room) showDraw(room)
    render()
  }, onAccepted)
  mountChat(get('.bi-chat'), signal)

  function openSection(next: Section) {
    section = next
    if (section === 'rates') size = picks.length || 5
    get('.bi-feed').scrollTop = 0
  }
  stake.oninput = render
  game.addEventListener('click', e => {
    const target = (e.target as HTMLElement).closest('button')
    if (!target || target.disabled) return
    const data = target.dataset
    if (data.help !== undefined || data.rules !== undefined) return showDialog(help(room))
    if (data.section) openSection(data.section as Section)
    else if (data.filter) {
      filter = data.filter as Filter
      get('.bi-feed').scrollTop = 0
    } else if (data.size) size = Number(data.size)
    else if (data.rates !== undefined) {
      openSection('rates')
      if (side.getBoundingClientRect().top >= window.innerHeight * .7) side.scrollIntoView({block:'start'})
    } else if (data.cancelTicket) return send({type:'cancel', ticketId:data.cancelTicket})
    else if (data.place !== undefined) return send({type:'bet', bet:stake.valueAsNumber, picks})
    else if (data.change) {
      stake.value = String(Math.max(1, Math.min(10000, Math.round(Number(stake.value)) + Number(data.change))))
    } else if (data.number || data.quickPick !== undefined || data.clear !== undefined) {
      const n = Number(data.number)
      if (data.quickPick !== undefined) picks = quickPick()
      else if (data.clear !== undefined) picks = []
      else if (picks.includes(n)) picks = picks.filter(v => v !== n)
      else if (picks.length < 10) picks.push(n)
      picks.sort((a, b) => a - b)
      if (picks.length) size = picks.length
      notice = ''
    } else return
    render()
  }, { signal })
  return () => {
    controller.abort()
    audio.pause()
    clearTimeout(intro)
    clearTimeout(statusTimeout)
    if (document.fullscreenElement) void document.exitFullscreen()
  }
}
