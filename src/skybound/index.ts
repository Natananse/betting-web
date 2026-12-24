import { api, dictionary, esc, format, state, t } from '../shell'
import { icon } from '../icons'
import { followRoom, verifyFlight, type Room, type FlightResult } from './room'
import { createScene, scenery } from './scene'
import { bindTicket, ticket, type TicketAction } from './ticket'
import { betLog, renderLog } from './log'
import './skybound.css'
import { arcadeHeader } from '../arcade-header'

function page() {
  const help = t('How to play', 'አጨዋወት')
  const history = t('Recent flights', 'የቅርብ ጊዜ በረራዎች')
  const sceneryLabel = t('Mountain scenery', 'የተራራ ገጽታ')
  return `<main class="skybound">
    ${arcadeHeader()}
    <div class="sb-bar">
      <h1><img src="/art/skybound-title.webp" alt="Skybound"></h1>
      <span class="sb-live"></span>
      <button data-scenery aria-pressed="false" title="${sceneryLabel}" aria-label="${sceneryLabel}">
        <img src="/art/thumbs/skybound.webp" alt="">
      </button>
      <button data-help title="${help}" aria-label="${help}">${icon('info', 20)}</button>
    </div>
    <div class="sb-wrap">
      <div class="sb-recent" aria-label="${history}">
        <div class="sb-results" id="sb-results"></div>
        <button data-history aria-label="${history}" aria-controls="sb-results" aria-expanded="false" title="${history}">${icon('history', 18)}</button>
      </div>
      <section class="sb-stage" aria-label="${t('Live flight', 'የቀጥታ በረራ')}">${scenery}</section>
      <div class="sb-controls">
        ${ticket(1)}${ticket(2)}
        <button type="button" class="sb-fold" aria-expanded="true"></button>
      </div>
      ${betLog()}
    </div>
  </main>`
}

function howToPlay() {
  return `<h2>${t('How to play', 'አጨዋወት')}</h2>
    <p>${t(
      'Everyone flies together. Place one or two independent bets of 1–10,000 play coins. During a flight, new bets go on the next flight. Cancel before takeoff for a full refund.',
      'ሁሉም አብረው ይበርራሉ። ከ1 እስከ 10,000 ሳንቲሞች አንድ ወይም ሁለት ጊዜ ይወራረዱ። በበረራ ላይ የሚገቡ ውርርዶች ለቀጣዩ በረራ ናቸው። ከመነሳቱ በፊት ከሰረዙ ሳንቲሞችዎ ይመለሳሉ።'
    )}</p>
    <p>${t(
      'Cash out from 1.01× before the flight ends. The server uses the multiplier when your request arrives. A flight can end instantly. Uncollected bets lose their stake.',
      'በረራው ከማለቁ በፊት ከ1.01× ጀምሮ ይሰብስቡ። ጥያቄዎ አገልጋዩ ላይ ሲደርስ ያለው ብዜት ያገለግላል። በረራው ወዲያው ሊያበቃ ይችላል። ያልተሰበሰበ ውርርድ ይጠፋል።'
    )}</p>
    <p>${t(
      'Auto cash-out collects at your chosen target even if you disconnect. At 1,000× all remaining bets collect. Payout includes the stake and rounds to whole coins with probability based on the fraction.',
      'ራስ-ሰር መሰብሰቢያ ግንኙነት ቢቋረጥም በመረጡት ብዜት ይሰበስባል። በ1,000× ሁሉም ቀሪ ውርርዶች ይሰበሰባሉ። ክፍያው የተወራረዱትን ያካትታል፤ በክፍልፋዩ ዕድል ወደ ሙሉ ሳንቲም ይጠጋጋል።'
    )}</p>
    <strong>99% RTP · 18+</strong><p>${dictionary().noCash}</p>`
}

export function mountSkybound(root: HTMLElement, url: string, showDialog: (html: string) => void) {
  root.innerHTML = page()
  const board = root.querySelector<HTMLElement>('.skybound')!
  const find = <T extends HTMLElement = HTMLElement>(s: string) => board.querySelector<T>(s)!
  const scene = createScene(find('.sb-stage'))
  const soundButton = find('[data-sound]')
  const live = find('.sb-live')
  const results = find('.sb-results')
  const log = find('.sb-log')
  const second = find('[data-slot="2"]')
  const fold = find<HTMLButtonElement>('.sb-fold')
  const history = find<HTMLButtonElement>('[data-history]')
  const background = find('[data-scenery]')
  const d = dictionary()
  const title = t('Flight', 'በረራ')
  const hashes = new Map<number, string>()
  let room: Room | undefined
  let connected = false
  let stopped = false
  let sound = localStorage.getItem('eat.sound') === 'on'
  let audio: AudioContext | undefined

  function setSound() {
    soundButton.innerHTML = icon(sound ? 'audio' : 'mute', 19)
    soundButton.setAttribute('aria-pressed', String(sound))
  }
  function playTone(hz: number) {
    if (!sound || !window.AudioContext || document.hidden) return
    audio ??= new AudioContext()
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.frequency.value = hz
    tone.connect(gain).connect(audio.destination)
    gain.gain.setValueAtTime(0.055, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25)
    tone.start()
    tone.stop(audio.currentTime + 0.26)
  }
  setSound()
  function setScenery(mountains: boolean) {
    background.setAttribute('aria-pressed', String(mountains))
    scene.changeScenery(mountains)
  }
  setScenery(localStorage.getItem('eat.skybound.mountains') === 'on')

  function showSecond(show: boolean) {
    second.hidden = !show
    fold.setAttribute('aria-expanded', String(show))
    fold.title = show ? t('Hide second bet', 'ሁለተኛ ውርርድ ደብቅ') : t('Add second bet', 'ሁለተኛ ውርርድ ጨምር')
    fold.setAttribute('aria-label', fold.title)
    fold.textContent = show ? '−' : '+'
  }
  showSecond(true)
  function expandHistory(open: boolean) {
    history.setAttribute('aria-expanded', String(open))
    results.classList.toggle('sb-expanded', open)
  }
  board.onkeydown = (event) => {
    if (event.key === 'Escape' && results.classList.contains('sb-expanded')) {
      expandHistory(false)
      history.focus()
    }
  }
  board.onpointerdown = (event) => {
    if (!(event.target as Element).closest('.sb-recent')) expandHistory(false)
  }
  function chips(data: Room) {
    history.disabled = !data.recent.length
    results.innerHTML = data.recent.length
      ? data.recent
          .map(
            (f) => `<button data-flight="${f.id}" title="${title} #${f.id}"
          class="${f.bust >= 10 ? 'sb-pink' : f.bust >= 2 ? 'sb-purple' : ''}">${f.bust.toFixed(
              2
            )}x</button>`
          )
          .join('')
      : `<span>${t('Waiting for the first result', 'የመጀመሪያውን ውጤት በመጠበቅ ላይ')}</span>`
    results.scrollLeft = 0
  }
  function update(data: Room) {
    if (stopped || (room && data.now < room.now)) return
    if (room && data.history[0]?.id !== room.history[0]?.id && data.history[0]?.payout) playTone(850)
    else if (room && room.phase !== data.phase && data.phase !== 'betting')
      playTone(data.phase === 'flying' ? 520 : 184)
    if (!room || data.recent[0]?.id !== room.recent[0]?.id) chips(data)
    if (!room || room.id !== data.id) {
      if (data.phase !== 'ended' && !hashes.has(data.id)) hashes.set(data.id, data.hash)
      if (!hashes.has(data.id + 1)) hashes.set(data.id + 1, data.nextHash)
      for (const id of hashes.keys()) if (id < data.id - 20) hashes.delete(id)
    }
    if (state.me && state.me.balance !== data.balance) {
      state.me.balance = data.balance
      window.dispatchEvent(new Event('account-update'))
    }
    if (!room || room.bets !== data.bets) {
      renderLog(log, data)
      const booked = data.mine.some(bet => bet.slot === 2 && bet.payout === null)
      if (booked && second.hidden) showSecond(true)
      fold.disabled = booked
    }
    room = data
    connected = true
    live.textContent = title + ' #' + data.id
    find<HTMLButtonElement>('[data-fair]').disabled = false
    scene.update(data)
    for (const render of tickets) render(data)
  }
  function disconnect() {
    if (!connected && live.textContent) return
    connected = false
    live.textContent = navigator.onLine
      ? t('Reconnecting…', 'እንደገና በመገናኘት ላይ…')
      : t('Offline', 'ከመስመር ውጭ')
    scene.update()
    for (const render of tickets) render()
  }
  async function submit(action: TicketAction) {
    const hash = hashes.get(action.flightId)
    const key = 'eat.commit.skybound-' + action.flightId
    if (action.type === 'bet' && hash && !localStorage.getItem(key)) localStorage.setItem(key, hash)
    const requestId = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
      n.toString(16).padStart(8, '0')
    ).join('')
    const body = { ...action, requestId }
    try {
      update(await api('/skybound', body))
    } catch (e) {
      // A lost reply can be retried with the same ID without charging twice.
      if ((e as { status?: number }).status || !navigator.onLine || stopped) throw e
      update(await api('/skybound', body))
    }
  }
  const tickets = Array.from(board.querySelectorAll('form'), (form) => bindTicket(form, submit))
  scene.update()
  const stopFollowing = followRoom(
    url,
    (data) => {
      if (!('type' in data)) update(data)
      else if (room?.id === data.id && room.phase === data.phase)
        update({ ...room, now: data.now, multiplier: data.multiplier, balance: data.balance })
    },
    disconnect
  )

  const commitment = (id: number, hash: string) =>
    `<p>${title} #${id} · SHA-256<code class="sb-code">${esc(hash)}</code></p>`
  function fairness() {
    if (!room) return
    showDialog(`<h2>${t('Flight fairness', 'የበረራ ፍትሃዊነት')}</h2>
      <p>${t(
        'The server commits to a seed for each flight in advance. Select a recent multiplier to check its seed and result after the flight ends.',
        'አገልጋዩ የእያንዳንዱን በረራ የዘር ማረጋገጫ ቀድሞ ያትማል። በረራው ሲያልቅ ዘሩንና ውጤቱን ለማረጋገጥ የቅርብ ጊዜ ብዜት ይምረጡ።'
      )}</p>
      ${commitment(room.id, room.hash)}${commitment(room.id + 1, room.nextHash)}`)
  }
  async function proof(id: number) {
    showDialog(`<h2>${title} #${id}</h2><div class="sb-proof">${d.loading}</div>`)
    const box = document.querySelector<HTMLElement>('#modal .sb-proof')!
    try {
      const result: FlightResult =
        room?.recent.find((f) => f.id === id) ?? (await api('/skybound/' + id))
      box.innerHTML = `<strong>${result.bust.toFixed(2)}×</strong>
        ${commitment(id, result.hash)}<p>${d.seed}<code class="sb-code">${esc(result.seed)}</code></p>`
      const saved = localStorage.getItem('eat.commit.skybound-' + id) ?? hashes.get(id)
      const verified = await verifyFlight(result, saved ?? result.hash)
      box.insertAdjacentHTML(
        'beforeend',
        verified
          ? `<b class="sb-paid">${icon('check')} ${
              saved
                ? t('Commitment and result verified', 'ማረጋገጫውና ውጤቱ ተረጋግጠዋል')
                : t('Seed matches the published result', 'ዘሩ ከታተመው ውጤት ጋር ይዛመዳል')
            }</b>`
          : d.failed
      )
    } catch (e) {
      box.textContent = (e as Error).message
    }
  }
  board.onclick = (event) => {
    const button = (event.target as Element).closest('button')
    if (!button) return
    const data = button.dataset
    if (data.sound !== undefined) {
      sound = !sound
      localStorage.setItem('eat.sound', sound ? 'on' : 'off')
      setSound()
      playTone(520)
    }
    if (data.tab) {
      for (const tab of board.querySelectorAll('[data-tab]'))
        tab.setAttribute('aria-pressed', String(tab === button))
      if (room) renderLog(log, room)
      find('.sb-rows').scrollTop = 0
    }
    if (button === fold) showSecond(second.hidden)
    if (button === history) expandHistory(!results.classList.contains('sb-expanded'))
    if (button === background) {
      const mountains = button.getAttribute('aria-pressed') !== 'true'
      localStorage.setItem('eat.skybound.mountains', mountains ? 'on' : 'off')
      setScenery(mountains)
    }
    if (data.help !== undefined) showDialog(howToPlay())
    if (data.fair !== undefined) fairness()
    if (data.flight) {
      expandHistory(false)
      void proof(Number(data.flight))
    }
    if (data.full !== undefined) {
      const change = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      void change.catch(() => {
        button.hidden = true
      })
    }
  }
  return () => {
    stopped = true
    stopFollowing()
    scene.destroy()
    if (audio) void audio.close()
    if (document.fullscreenElement) void document.exitFullscreen()
  }
}
