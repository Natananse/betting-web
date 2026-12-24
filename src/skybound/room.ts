import { api, t } from '../shell'

export type FlightResult = { id: number; bust: number; hash: string; seed: string }
type Wager = { slot: number; bet: number; cashout: number | null; payout: number | null }
type Ticket = Wager & { id: string; flightId: number; autoCashout: number | null }
export type PublicBet = Wager & { player: string; mine: boolean }
type FlightBets = {
  id: number
  betCount: number
  paidCount: number
  totalPayout: number
  bets: PublicBet[]
}
export type Room = FlightBets & {
  now: number
  phase: 'betting' | 'flying' | 'ended'
  startsAt: number
  multiplier: number
  hash: string
  nextHash: string
  balance: number
  recent: FlightResult[]
  previous: FlightBets | null
  top: (PublicBet & { flightId: number })[]
  mine: Ticket[]
  history: Ticket[]
}

type Tick = Pick<Room, 'id' | 'now' | 'phase' | 'multiplier' | 'balance'> & { type: 'tick' }
export function followRoom(url: string, update: (room: Room | Tick) => void, disconnected: () => void) {
  let stopped = false
  let socket: WebSocket | undefined
  let lastUpdate = 0
  let polling = false
  let retryAt = 0

  function receive(data: Room | Tick) {
    if (stopped || !navigator.onLine) return
    lastUpdate = Date.now()
    update(data)
  }
  function connect() {
    socket = new WebSocket(url)
    socket.onmessage = (event) => receive(JSON.parse(event.data))
    socket.onclose = () => {
      socket = undefined
      retryAt = Date.now() + 2500
    }
  }
  // Fallback for slow or unavailable WebSocket upgrades. Never extrapolate a payout locally.
  async function check() {
    if (!navigator.onLine) {
      disconnected()
      socket?.close()
      return
    }
    if (!socket && Date.now() >= retryAt) connect()
    const age = Date.now() - lastUpdate
    if (age > 2500 && lastUpdate) disconnected()
    if (polling || (socket?.readyState === WebSocket.OPEN && age < 1000)) return
    polling = true
    try {
      receive(await api('/skybound'))
    } catch {
      if (!stopped && Date.now() - lastUpdate > 2500) disconnected()
    } finally {
      polling = false
    }
  }
  const timer = setInterval(check, 500)
  window.addEventListener('online', check)
  window.addEventListener('offline', check)
  document.addEventListener('visibilitychange', check)
  void check()
  return () => {
    stopped = true
    clearInterval(timer)
    window.removeEventListener('online', check)
    window.removeEventListener('offline', check)
    document.removeEventListener('visibilitychange', check)
    socket?.close()
  }
}

// Independently reproduce a completed shared flight using the public eat.bet/v1 protocol.
export async function verifyFlight(result: FlightResult, expectedHash: string) {
  if (!crypto.subtle)
    throw new Error(
      t('Verification requires HTTPS or localhost.', 'ለማረጋገጥ HTTPS ወይም localhost ያስፈልጋል።')
    )
  const bytes = Uint8Array.from(result.seed.match(/../g)!, (pair) => parseInt(pair, 16))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (hex !== result.hash || hex !== expectedHash) return false
  const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const message = JSON.stringify(['eat.bet/v1', 'skybound', 'room', result.id, 0])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  const draw = new DataView(signature).getUint32(0) / 2 ** 32
  const bust = Math.max(100, Math.min(100000, Math.floor(99 / (1 - draw)))) / 100
  return bust === result.bust
}
