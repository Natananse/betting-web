import { api, dictionary, esc, format, state, t } from '../shell'
import { coin, icon } from '../icons'
import { followRoom, verifyFlight, type Room, type FlightResult } from './room'
import { createScene, scenery } from './scene'
import { bindTicket, ticket, type TicketAction } from './ticket'
import './skybound.css'

function page() {
  const d = dictionary()
  const help = t('How to play', 'አጨዋወት')
  const fairness = t('Fairness', 'ፍትሃዊነት')
  return `<main class="skybound">
    <header class="sb-header">
      <a href="#/lobby" class="sb-back" aria-label="${d.home}">${icon('left', 21)}<span>${
    d.home
  }</span></a>
      <h1 aria-label="Skybound"><svg viewBox="0 0 50 34" aria-hidden="true">
        <path fill="currentColor" d="M2 9 49 1 30 32l-3-15L2 9Zm14 6 8 3 2 10-5-5z"/>
        <path fill="#f57c16" d="M27 17 49 1 17 14Z"/>
      </svg>SKY<span>BOUND</span></h1>
      <a href="#/wallet" class="sb-wallet" title="${
        d.balance
      }">${coin}<strong id="top-balance">${format(state.me!.balance)}</strong>${icon('down', 14)}</a>
      <button type="button" data-act="lang" aria-label="${d.lang}">${icon('globe')}<span>${
    state.lang === 'am' ? 'አማ' : 'EN'
  }</span></button>
      <button type="button" data-sound aria-label="${t('Sound', 'ድምፅ')}"></button>
      <button type="button" data-help aria-label="${help}">${icon('info')}<span>${help}</span></button>
    </header>
    <div class="sb-wrap">
      <div class="sb-recent">
        ${icon('history', 19)}<strong>${t('Recent flights', 'የቅርብ ጊዜ በረራዎች')}</strong>
        <div class="sb-results"></div>
        <button data-fair aria-label="${fairness}" disabled>${icon(
    'shield',
    17
  )}<span>${fairness}</span></button>
      </div>
      <section class="sb-stage" aria-label="${t('Live flight', 'የቀጥታ በረራ')}">
        ${scenery}
        <div class="sb-live"><i></i><span></span></div>
        ${
          document.fullscreenEnabled
            ? `<button data-full aria-label="${t('Full screen', 'ሙሉ ማያ')}">${icon(
                'expand',
                17
              )}</button>`
            : ''
        }
      </section>
      <div class="sb-controls">${ticket(1)}${ticket(2)}</div>
      <section class="sb-log">
        <div class="sb-tabs">
          <button data-tab="live" aria-pressed="true">${t(
            'Live bets',
            'የቀጥታ ውርርዶች'
          )} <span>0</span></button>
          <button data-tab="mine" aria-pressed="false">${t('My bets', 'ውርርዶቼ')}</button>
          <small>18+ &nbsp; · &nbsp; ${d.noCash}</small>
        </div>
        <div class="sb-rows"></div>
      </section>
      <footer><a href="#/lobby">eat<span>.</span>bet</a> 18+ &nbsp; · &nbsp; ${
        d.noCash
      }<a href="#/responsible">${d.responsible}</a></footer>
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

function logRows(data: Room, personal: boolean) {
  const d = dictionary()
  const entries = personal ? data.history : data.bets
  if (!entries.length)
    return `<p>${
      personal ? d.noHistory : t('No bets on this flight yet.', 'በዚህ በረራ እስካሁን ውርርድ የለም።')
    }</p>`
  return `<table><thead><tr>
    <th>${personal ? t('Flight', 'በረራ') : d.name}</th><th>${d.bet}</th>
    <th>${t('Cash-out', 'መሰብሰቢያ')}</th><th>${d.payout}</th></tr></thead>
    <tbody>${entries
      .map((b) => {
        const owner =
          'player' in b
            ? b.mine
              ? t('You', 'እርስዎ')
              : esc(b.player)
            : `<button data-flight="${b.flightId}">#${b.flightId} ↗</button>`
        return `<tr><td>${owner}</td><td>${format(b.bet)}</td>
        <td>${b.cashout ? b.cashout.toFixed(2) + '×' : '—'}</td>
        <td class="${b.payout ? 'sb-paid' : ''}">${
          b.payout === null ? '—' : format(b.payout)
        }</td></tr>`
      })
      .join('')}</tbody></table>`
}

export function mountSkybound(root: HTMLElement, url: string, showDialog: (html: string) => void) {
  root.innerHTML = page()
  const board = root.querySelector<HTMLElement>('.skybound')!
  const find = <T extends HTMLElement = HTMLElement>(s: string) => board.querySelector<T>(s)!
  const scene = createScene(find('.sb-stage'))
  const soundButton = find('[data-sound]')
  const live = find('.sb-live span')
  const results = find('.sb-results')
  const rows = find('.sb-rows')
  const d = dictionary()
  const title = t('Flight', 'በረራ')
  const hashes = new Map<number, string>()
  let room: Room | undefined
  let connected = false
  let stopped = false
  let personal = false
  let lastLog = ''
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
  function updateLog() {
    if (!room) return
    const data = JSON.stringify(personal ? room.history : room.bets)
    if (data === lastLog) return
    lastLog = data
    rows.innerHTML = logRows(room, personal)
  }
  function chips(data: Room) {
    results.innerHTML = data.recent.length
      ? data.recent
          .map(
            (f) => `<button data-flight="${f.id}" title="${title} #${f.id}"
          class="${f.bust >= 10 ? 'sb-gold' : f.bust >= 2 ? 'sb-purple' : ''}">${f.bust.toFixed(
              2
            )}×</button>`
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
    room = data
    connected = true
    live.textContent = title + ' #' + data.id
    find<HTMLButtonElement>('[data-fair]').disabled = false
    find('[data-tab="live"] span').textContent = format(data.betCount)
    scene.update(data)
    for (const render of tickets) render(data)
    updateLog()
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
      personal = data.tab === 'mine'
      for (const tab of board.querySelectorAll('[data-tab]'))
        tab.setAttribute('aria-pressed', String(tab === button))
      lastLog = ''
      updateLog()
    }
    if (data.help !== undefined) showDialog(howToPlay())
    if (data.fair !== undefined) fairness()
    if (data.flight) void proof(Number(data.flight))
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
