import type { Round, ScreenGame } from './types'
import { coin, icon } from '../icons'
import { dictionary, esc, format, state, t } from '../shell'
import { buildRoad, factor, type LaneOdds } from '../hen-road/road'
import '../hen-road/game.css'

const modes = {
  easy: ['Easy', 'ቀላል'],
  medium: ['Medium', 'መካከለኛ'],
  hard: ['Hard', 'ከባድ'],
  expert: ['Expert', 'ባለሙያ'],
}
const difficulty = (mode: keyof typeof modes) => modes[mode][state.lang === 'am' ? 1 : 0]

function page() {
  const d = dictionary()
  const help = t('How to play', 'አጨዋወት')
  const amount = t('Bet amount', 'የውርርድ መጠን')
  return `<main class="game-hen-road">
    <header class="hr-header">
      <a href="#/lobby" aria-label="${d.home}">${icon('left', 21)}<span>${d.home}</span></a>
      <h1>
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#ffca26" stroke="#ffe289" stroke-width="2" d="M20 4Q24 0 28 4L44 20Q48 24 44 28L28 44Q24 48 20 44L4 28Q0 24 4 20Z"/>
          <path fill="#201c30" d="M13 21Q16 21 19 24Q24 24 25 20Q25 16 29 16Q26 12 30 13Q33 11 32 16L34 18L37 20L33 21Q33 29 27 30L30 33H27L24 30H22L20 33H17L19 29Q14 27 13 21Z"/>
        </svg>${t('HEN <span>ROAD</span>', 'የዶሮ <span>መንገድ</span>')}
      </h1>
      <a href="#/wallet" title="${d.balance}" class="hr-balance">${coin}<strong id="top-balance">${format(state.me!.balance)}</strong>${icon('down', 14)}</a>
      <button data-act="lang" aria-label="${d.lang}">${icon('globe')}<span>${t('EN', 'አማ')}</span></button>
      <button data-sound aria-label="${d.sound}"></button>
      <button data-help aria-label="${help}">${icon('info')}<span>${help}</span></button>
    </header>
    <div class="hr-wrap">
      <section class="hr-status" aria-live="polite" aria-atomic="true">
        <div>${t('Lane', 'መስመር')} <b class="hr-position"></b></div>
        <span class="hr-progress" aria-hidden="true"></span>
        <div>${t('Multiplier', 'ብዜት')} <b class="hr-current"></b></div>
        <div>${t('Next hop', 'ቀጣይ ዝላይ')} <b class="hr-next"></b></div>
      </section>
      <div class="hr-road"></div>
      <section class="hr-controls">
        <fieldset class="hr-bet" disabled>
          <label for="hr-stake">${amount}</label>
          <div class="hr-amount">
            <button data-delta="-10" aria-label="${t('Decrease bet', 'ውርርድ ቀንስ')}">−</button>
            ${coin}<input id="hr-stake" data-stake type="number" required inputmode="numeric" min="1" max="10000" value="100">
            <button data-delta="10" aria-label="${t('Increase bet', 'ውርርድ ጨምር')}">+</button>
          </div>
          <div class="hr-quick">${[10, 50, 100, 500].map((n) => `<button data-quick="${n}">${n}</button>`).join('')}</div>
        </fieldset>
        <fieldset class="hr-mode" disabled>
          <legend>${t('Difficulty', 'የችግር ደረጃ')}</legend>
          <div class="hr-choices">${(Object.keys(modes) as (keyof typeof modes)[])
            .map(
              (key, i) =>
                `<label><input type="radio" name="difficulty" data-field="difficulty" value="${key}">
              <span><i aria-hidden="true">${Array.from(
                { length: 4 },
                (_, j) => `<i style="height:${j * 3 + 5}px;opacity:${j <= i ? 1 : 0.2}"></i>`,
              ).join('')}</i>${difficulty(key)}</span></label>`,
            )
            .join('')}
          </div>
          <div class="hr-chance">${icon('shield', 16)}${t('Safe hop chance', 'በደህና የማለፍ ዕድል')} <b></b></div>
        </fieldset>
        <div class="hr-actions">
          <button data-start disabled><b>${t('Place bet', 'ውርርድ አስገባ')} ${icon('play', 22)}</b><span>${coin}<span></span></span></button>
          <button data-action="hop" hidden disabled><b>${t('Hop', 'ዝለል')} ${icon('arrow', 24)}</b><span></span></button>
          <button data-action="cashout" hidden disabled><b>${t('Cash out', 'አሁን ውሰድ')}</b><span>${coin}<span></span></span></button>
        </div>
        <div class="game-error" role="alert"></div>
      </section>
      <div class="hr-info">
        <span class="game-notice">18+ &nbsp;·&nbsp; ${d.cashNotice}</span>
        <button data-proof>${icon('shield', 17)}${t('Fairness & seeds', 'ፍትሃዊነት እና ዘሮች')}${icon('down', 14)}</button>
      </div>
      <div class="hr-proof" hidden>
        <div><span></span><code></code></div>
        <label>${d.client}<input data-seed maxlength="128" required></label>
      </div>
      <section class="hr-log">
        <h2>${icon('history', 20)}${d.history}</h2>
        <div class="hr-history"></div>
      </section>
      <footer><a href="#/lobby">eat<span>.</span>bet</a>97% RTP<a href="#/responsible">${d.responsible}</a></footer>
    </div>
  </main>`
}

function help() {
  return `<h2>${t('How to play', 'አጨዋወት')}</h2>
    <p>${t(
      'Choose a difficulty and bet 1–10,000 play coins. Tap Hop or the gold marker to move one lane. Each hop has the same chance of success at your chosen difficulty. Timing the cars has no effect.',
      'የችግር ደረጃ ይምረጡና ከ1 እስከ 10,000 የጨዋታ ሳንቲሞች ይወራረዱ። አንድ መስመር ለመሻገር «ዝለል» ወይም ወርቃማውን ምልክት ይጫኑ። በመረጡት ደረጃ የእያንዳንዱ ዝላይ ዕድል እኩል ነው። መኪናዎቹ ሲያልፉ መጠበቅ ውጤቱን አይቀይርም።',
    )}</p>
    <p>${t(
      'Cash out after any safe hop or keep crossing to raise the multiplier. A hit ends the round with zero payout. Clear lane 12 to collect automatically.',
      'በደህና ከተሻገሩ በኋላ ሳንቲሞቹን ይውሰዱ ወይም ብዜቱን ለመጨመር ይቀጥሉ። መኪና ከገጨዎት ዙሩ ያለ ክፍያ ያበቃል። 12ኛውን መስመር ሲሻገሩ ሳንቲሞቹ በራስ-ሰር ይከፈላሉ።',
    )}</p>
    <p>${t(
      'Payout includes your bet. Multipliers are shown rounded. The full amount is rounded to whole coins, with the fractional part giving the chance of rounding up.',
      'ክፍያው የተወራረዱትን ያካትታል። የሚታዩት ብዜቶች የተጠጋጉ ናቸው። ክፍያው በክፍልፋዩ ዕድል ወደ ሙሉ ሳንቲም ይጠጋጋል።',
    )}</p>
    <strong>97% RTP · 18+</strong><p>${dictionary().noCash}</p>`
}

function historyRows(history: Round[]) {
  const d = dictionary()
  if (!history.length) return `<p>${d.noHistory}</p>`
  return `<table>
    <thead><tr><th>${t('Time', 'ሰዓት')}</th><th>${t('Difficulty', 'ደረጃ')}</th><th>${d.bet}</th>
      <th>${t('Lanes', 'መስመሮች')}</th><th>${d.payout}</th><th></th></tr></thead>
    <tbody>${history
      .slice(0, 12)
      .map((r) => {
        const done = r.status === 'settled'
        return `<tr>
        <td>${new Date(r.createdAt).toLocaleTimeString(state.lang === 'am' ? 'am-ET' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</td>
        <td>${difficulty(r.options.difficulty)}</td><td>${format(r.stake)}</td><td>${r.view.cleared}</td>
        <td class="${r.payout ? 'hr-paid' : ''}">${done ? format(r.payout) : t('In play', 'በጨዋታ ላይ')}</td>
        <td>${done ? `<button data-nav="verify/${esc(r.id)}">${t('Verify', 'አረጋግጥ')} ↗</button>` : ''}</td></tr>`
      })
      .join('')}</tbody></table>`
}

const game: ScreenGame = {
  fields: [{ key: 'difficulty', label: ['Difficulty', 'ደረጃ'], type: 'select', initial: 'easy' }],
  tones(round) {
    if (round.payout) return [523, 659, 784, 1047]
    if (round.view.hit) return [260, 164, 98]
    const note = 330 * 2 ** (round.view.cleared / 12)
    return [note, note * 1.5]
  },
  mount(root, showDialog) {
    root.innerHTML = page()
    const el = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
    const stage = el('.hr-road')
    const stake = el<HTMLInputElement>('[data-stake]')
    const seed = el<HTMLInputElement>('[data-seed]')
    const actions = el('.hr-actions')
    const start = el<HTMLButtonElement>('[data-start]')
    const hop = el<HTMLButtonElement>('[data-action="hop"]')
    const cashout = el<HTMLButtonElement>('[data-action="cashout"]')
    const soundButton = el('[data-sound]')
    let updateRoad: ReturnType<typeof buildRoad> | undefined
    let previousHistory: Round[] | undefined
    let returnFocus = false

    el('[data-help]').onclick = () => showDialog(help())
    stage.onclick = (event) => {
      if (!actions.inert && (event.target as Element).closest('[data-state="next"] .hr-token'))
        hop.click()
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-delta]')) {
      btn.onclick = () => {
        stake.value = String(
          Math.max(1, Math.min(10000, Math.floor(+stake.value) + Number(btn.dataset.delta))),
        )
        stake.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
    function focusHop() {
      if (returnFocus && document.activeElement === document.body && !hop.disabled)
        hop.focus({ preventScroll: true })
      returnFocus = false
    }
    return ({
      round,
      history,
      disabled,
      error,
      rules,
      options,
      stake: bet,
      sound,
      commit,
      clientSeed,
      showProof,
    }) => {
      const active = round?.status === 'active'
      const settled = round?.status === 'settled'
      const cleared = round?.view.cleared ?? 0
      const odds: LaneOdds | undefined = rules.difficulties?.[options.difficulty]
      const next = odds?.multipliers[cleared]

      if (!odds) {
        stage.textContent = error ? t('Road unavailable', 'ጨዋታው አልተገኘም') : dictionary().loading
      } else {
        if (!updateRoad) {
          updateRoad = buildRoad(stage, rules.lanes)
          el('.hr-progress').innerHTML = '<i></i>'.repeat(rules.lanes)
        }
        const jump = updateRoad(odds, round)
        if (jump) {
          // A second tap on Hop must not start a fresh bet while the hen is landing.
          actions.inert = true
          jump.onfinish = () => {
            actions.inert = false
            focusHop()
          }
        }
        const banner = el('.hr-banner')
        banner.hidden = !settled
        if (settled) {
          const outcome = round.view.hit
            ? t('Hit on lane', 'ግጭት በመስመር') + ' ' + (cleared + 1)
            : cleared === rules.lanes
              ? t('Road cleared!', 'ተሻግረዋል!')
              : t('Cashed out', 'ተሰብስቧል')
          banner.textContent = outcome + ' · ' + format(round.payout) + ' ' + dictionary().coinUnit
        }
        el('.hr-position').textContent = cleared + ' / ' + rules.lanes
        root
          .querySelectorAll('.hr-progress i')
          .forEach((step, i) => step.classList.toggle('passed', i < cleared))
        el('.hr-current').textContent = factor(round?.view.multiplier ?? 1)
        el('.hr-next').textContent = !settled && next ? factor(next) : '—'
        el('.hr-chance b').textContent = format(Number((odds.chance * 100).toFixed(2))) + '%'
      }

      soundButton.setAttribute('aria-pressed', String(sound))
      soundButton.innerHTML = icon(sound ? 'audio' : 'mute', 20)
      if (Number(stake.value) !== bet) stake.value = String(bet)
      for (const group of root.querySelectorAll('fieldset')) group.disabled = disabled || active
      for (const field of root.querySelectorAll<HTMLInputElement>('[data-field]'))
        field.checked = field.value === options.difficulty
      for (const quick of root.querySelectorAll<HTMLButtonElement>('[data-quick]'))
        quick.setAttribute('aria-pressed', String(+quick.dataset.quick! === bet))
      if (disabled && actions.querySelector('button:focus-visible')) returnFocus = true
      start.hidden = active
      start.disabled =
        active || disabled || !commit || !odds || !stake.validity.valid || !clientSeed
      start.querySelector('span span')!.textContent = format(bet)
      hop.hidden = cashout.hidden = !active
      hop.disabled = !active || disabled || !next
      hop.querySelector('span')!.textContent = next ? factor(next) : ''
      cashout.disabled = !active || disabled || !cleared
      const amount = bet * (round?.view.multiplier ?? 1)
      cashout.querySelector('span span')!.textContent = cleared
        ? (Number.isInteger(amount) ? '' : '≈ ') + format(Math.round(amount))
        : '—'
      if (!disabled && !actions.inert) focusHop()
      const feedback = el('.game-error')
      if (!navigator.onLine) feedback.textContent = dictionary().offline
      else if (error)
        feedback.innerHTML = `${esc(error)} <button data-retry>${dictionary().retry}</button>`
      else if (!active && !stake.validity.valid)
        feedback.textContent = t('Enter 1–10,000 whole coins.', 'ከ1 እስከ 10,000 ሙሉ ሳንቲሞች ያስገቡ።')
      else
        feedback.textContent = !active && !clientSeed ? t('Enter a client seed.', 'ዘር ያስገቡ።') : ''
      el('[data-proof]').setAttribute('aria-expanded', String(showProof))
      el('.hr-proof').hidden = !showProof
      el('.hr-proof span').textContent = active
        ? dictionary().hash
        : t('Next server commitment', 'የሚቀጥለው የአገልጋይ ማረጋገጫ')
      el('.hr-proof code').textContent =
        (active ? round.serverSeedHash : commit?.serverSeedHash) ?? '—'
      seed.value = active ? round.clientSeed : clientSeed
      seed.disabled = active || disabled
      if (previousHistory !== history) {
        el('.hr-history').innerHTML = historyRows(history)
        previousHistory = history
      }
    }
  },
}
export default game
