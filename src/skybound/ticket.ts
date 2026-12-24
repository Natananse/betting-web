import { icon } from '../icons'
import { format, t } from '../shell'
import type { Room } from './room'

export type TicketAction = { flightId: number; slot: number } & (
  | { type: 'bet'; bet: number; autoCashout: number | null }
  | { type: 'cashout' | 'cancel'; betId: string }
)

export function ticket(slot: number) {
  const bet = t('Bet', 'ውርርድ')
  const auto = t('Auto cash-out', 'ራስ-ሰር መሰብሰቢያ')
  return `<form class="sb-ticket" data-slot="${slot}" aria-label="${bet} ${slot}">
    <fieldset disabled>
      <div class="sb-modes">
        <label><input type="radio" name="mode" value="manual" checked><span>${bet}</span></label>
        <label><input type="radio" name="mode" value="auto" aria-label="${auto}"><span>${t('Auto', 'ራስ-ሰር')}</span></label>
      </div>
      <div class="sb-stake">
        <button type="button" data-delta="-1" aria-label="${t('Decrease bet', 'ውርርድ ቀንስ')}">−</button>
        <input name="stake" type="number" inputmode="numeric" min="1" max="10000" required value="4.00"
          aria-label="${t('Bet amount', 'የውርርድ መጠን')}">
        <button type="button" data-delta="1" aria-label="${t('Increase bet', 'ውርርድ ጨምር')}">+</button>
      </div>
      <div class="sb-quick">${[4, 10, 40, 100]
        .map((n) => `<button type="button" data-amount="${n}">${n}</button>`)
        .join('')}</div>
      <label class="sb-target" hidden>${auto}
        <input name="target" type="number" inputmode="decimal" min="1.01" max="1000"
          step="0.01" value="2.00" required disabled aria-label="${t('Target multiplier', 'የታለመ ብዜት')}">×
      </label>
    </fieldset>
    <button class="sb-submit" type="submit" disabled>
      <b></b><span><span class="sb-amount"></span> <em>${t('coins', 'ሳንቲም')}</em></span>
      <small>${t('Next flight', 'ቀጣይ በረራ')} ${icon('right', 14)}</small>
    </button>
    <div class="sb-error" role="alert"></div>
  </form>`
}

export function bindTicket(form: HTMLFormElement, submit: (data: TicketAction) => Promise<void>) {
  const slot = Number(form.dataset.slot)
  const fields = form.querySelector('fieldset')!
  const stake = form.elements.namedItem('stake') as HTMLInputElement
  const target = form.elements.namedItem('target') as HTMLInputElement
  const auto = form.querySelector<HTMLInputElement>('[value="auto"]')!
  const manual = form.querySelector<HTMLInputElement>('[value="manual"]')!
  const button = form.querySelector<HTMLButtonElement>('.sb-submit')!
  const amount = button.querySelector<HTMLElement>('.sb-amount')!
  const label = button.querySelector('b')!
  const error = form.querySelector<HTMLElement>('.sb-error')!
  let room: Room | undefined
  let pending: TicketAction | undefined
  let currentId = ''
  let dismissed = ''

  function displayStake(value: number) {
    stake.value = value < 1000 ? value.toFixed(2) : String(value)
  }

  function openBet() {
    const bets = room?.mine.filter((b) => b.slot === slot && b.id !== dismissed)
    return bets?.find((b) => b.payout === null) ?? bets?.[0]
  }

  function update(next?: Room) {
    if (next && next !== room && next.mine === room?.mine && button.dataset.mode !== 'cashout') return
    if (room?.id !== next?.id || room?.phase !== next?.phase) error.textContent = ''
    room = next
    const wager = openBet()
    const settled = wager && wager.payout !== null
    const flying = room?.phase === 'flying' && room.id === wager?.flightId
    const mode = !wager ? 'bet' : settled ? 'result' : flying ? 'cashout' : 'cancel'
    // A live snapshot can confirm a booking before the HTTP reply arrives.
    // Keep cash-out available even if that reply is lost.
    if (pending?.type === 'bet' && wager?.flightId === pending.flightId) pending = undefined
    if (wager && wager.id !== currentId) {
      displayStake(wager.bet)
      if (wager.autoCashout) {
        auto.checked = true
        target.value = wager.autoCashout.toFixed(2)
      } else manual.checked = true
    }
    currentId = wager?.id ?? ''
    target.disabled = !auto.checked
    target.parentElement!.hidden = !auto.checked
    fields.disabled = !!wager || !!pending || !room
    button.disabled = !room || !!pending || (mode === 'cashout' && room.multiplier < 1.01)
    button.dataset.mode = mode
    const value = Number(stake.value)
    let display = stake.validity.valid ? format(value) + '.00' : '—'
    let text = t('Bet', 'ውርርድ አስገባ')
    if (wager && room) {
      if (settled) {
        text = wager.cashout
          ? t('Collected', 'ተሰበሰበ') + ' · ' + wager.cashout.toFixed(2) + '×'
          : t('Flight ended', 'በረራው አለቀ')
        display = wager.payout ? '+' + format(wager.payout) : '−' + format(wager.bet)
      } else if (flying) {
        text = t('Cash out', 'አሁን ውሰድ')
        const coins = (wager.bet * Math.round(room.multiplier * 100)) / 100
        display = (Number.isInteger(coins) ? '' : '≈ ') + format(Math.round(coins))
      } else {
        text =
          wager.flightId === room.id
            ? t('Cancel bet', 'ውርርድ ሰርዝ')
            : t('Cancel next bet', 'ቀጣዩን ውርርድ ሰርዝ')
      }
    }
    label.textContent = pending || !room ? '…' : text
    button.classList.toggle('sb-queued', mode === 'bet' && !!room && room.phase !== 'betting')
    amount.textContent = display
    for (const quick of form.querySelectorAll<HTMLButtonElement>('[data-amount]'))
      quick.setAttribute('aria-pressed', String(Number(quick.dataset.amount) === value))
  }

  stake.onfocus = () => stake.select()
  stake.onblur = () => {
    if (stake.validity.valid) displayStake(Number(stake.value))
  }
  form.oninput = () => {
    error.textContent = ''
    update(room)
  }
  form.onclick = (event) => {
    const option = (event.target as Element).closest<HTMLButtonElement>('[data-amount],[data-delta]')
    if (!option || fields.disabled) return
    const next = option.dataset.amount
      ? Number(option.dataset.amount)
      : Math.floor(Number(stake.value)) + Number(option.dataset.delta)
    displayStake(Math.min(10000, Math.max(1, next)))
    error.textContent = ''
    update(room)
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (!room || pending || button.disabled) return
    const wager = openBet()
    if (wager && wager.payout !== null) {
      // Dismissing a result only opens the controls. Placing another bet takes a separate action.
      dismissed = wager.id
      update(room)
      return
    }
    const action: TicketAction = wager
      ? {
          type: button.dataset.mode === 'cashout' ? 'cashout' : 'cancel',
          slot,
          flightId: wager.flightId,
          betId: wager.id,
        }
      : {
          type: 'bet',
          slot,
          flightId: room.phase === 'betting' ? room.id : room.id + 1,
          bet: Number(stake.value),
          autoCashout: auto.checked ? Number(target.value) : null,
        }
    pending = action
    error.textContent = ''
    update(room)
    try {
      await submit(action)
    } catch (e) {
      if (pending === action) error.textContent = (e as Error).message
    } finally {
      if (pending === action) pending = undefined
      update(room)
    }
  }
  update()
  return update
}
