import { api, state, t } from '../shell'

export type Ticket = {
  id: string
  roundId: number
  bet: number
  picks: number[]
  payout: number | null
  createdAt: number
}
export type PublicBet = Pick<Ticket, 'bet' | 'picks' | 'payout'> & {
  player: string
  avatar: number
  mine: boolean
}
export type Result = { id: number; draw: number[]; hash: string; seed: string }
export type Rules = { tables: Record<number, number[]>; maxTickets: number }
export type Room = {
  id: number
  now: number
  startsAt: number
  endsAt: number
  nextAt: number
  phase: 'betting' | 'drawing' | 'ended'
  hash: string
  draw: number[]
  balance: number
  betCount: number
  bets: PublicBet[]
  mine: Ticket[]
  history: Ticket[]
  recent: Result[]
}
type Action = { type: 'bet'; bet: number; picks: number[] } | { type: 'cancel'; ticketId: string }
type Tick = Pick<Room, 'id' | 'phase' | 'now' | 'draw' | 'balance'> & { type: 'tick' }

export function connectBingo(
  url: string,
  signal: AbortSignal,
  render: (room: Room | undefined, rules: Rules | undefined, locked: boolean, error: string) => void,
  accepted: (type: Action['type']) => void,
) {
  const pendingKey = 'eat.pending.' + state.me!.user.id + '.bingo'
  let room: Room | undefined
  let rules: Rules | undefined
  let sending = false
  let reading = false
  let connected = false
  let revision = 0
  let message = ''
  let socket: WebSocket | undefined
  let lastFrame = 0
  let retryAt = 0
  const paint = () => {
    if (signal.aborted) return
    const disconnected = !connected || !navigator.onLine
    render(room, rules, sending || disconnected || !!localStorage.getItem(pendingKey),
      disconnected ? t('Connecting to Bingo…', 'ከቢንጎ ጋር በመገናኘት ላይ…') : message)
  }

  function receive(next: Room) {
    if (signal.aborted) return
    if (room?.id !== next.id) {
      message = ''
      // Only store a commitment actually observed before any balls were drawn.
      if (next.phase === 'betting') localStorage.setItem('eat.commit.bingo-' + next.id, next.hash)
      localStorage.removeItem('eat.commit.bingo-' + (next.id - 100))
    }
    room = next
    connected = true
    if (state.me && state.me.balance !== room.balance) {
      state.me.balance = room.balance
      window.dispatchEvent(new Event('account-update'))
    }
  }

  async function post(body: string) {
    sending = true
    revision++
    message = ''
    paint()
    try {
      const next = await api('/bingo', JSON.parse(body))
      if (localStorage.getItem(pendingKey) === body) localStorage.removeItem(pendingKey)
      receive(next)
      if (!signal.aborted) accepted(JSON.parse(body).type)
    } catch (e) {
      const error = e as Error & { status?: number }
      if (error.status && error.status < 500 && error.status !== 429) {
        if (localStorage.getItem(pendingKey) === body) localStorage.removeItem(pendingKey)
        message = error.message
      } else {
        // Replay this exact request after reconnecting. Its ID prevents a second charge.
        connected = false
      }
    } finally {
      sending = false
      paint()
    }
  }

  function stream() {
    if (socket || Date.now() < retryAt) return
    socket = new WebSocket(url)
    socket.onmessage = event => {
      if (sending || signal.aborted || !navigator.onLine || localStorage.getItem(pendingKey)) return
      const frame: Room | Tick = JSON.parse(event.data)
      if (room && frame.now < room.now) return
      if ('type' in frame) {
        if (!room || frame.id !== room.id || frame.phase !== room.phase) {
          lastFrame = 0
          void read()
          return
        }
        receive({ ...room, now: frame.now, draw: frame.draw, balance: frame.balance })
      } else receive(frame)
      lastFrame = Date.now()
      revision++
      paint()
    }
    socket.onclose = () => {
      socket = undefined
      retryAt = Date.now() + 4000
      lastFrame = 0
    }
  }

  async function read() {
    if (reading || sending || signal.aborted || document.hidden) return
    if (!navigator.onLine) {
      socket?.close()
      connected = false
      paint()
      return
    }
    const at = revision
    reading = true
    try {
      rules ??= (await api('/games/bingo/rules')).rules
      if (signal.aborted) return
      stream()
      const pending = localStorage.getItem(pendingKey)
      if (pending && at === revision) await post(pending)
      else if (Date.now() - lastFrame > 2200) {
        const next = await api('/bingo')
        if (at === revision) receive(next)
      }
    } catch {
      if (at === revision) connected = false
    } finally {
      reading = false
      if (at === revision && Date.now() - lastFrame > 2200) paint()
    }
  }

  const timer = setInterval(read, 800)
  signal.addEventListener('abort', () => {
    clearInterval(timer)
    socket?.close()
  })
  window.addEventListener('offline', read, { signal })
  window.addEventListener('online', read, { signal })
  document.addEventListener('visibilitychange', read, { signal })
  void read()
  return (action: Action) => {
    if (!connected || sending || !navigator.onLine || room?.phase !== 'betting' || localStorage.getItem(pendingKey)) return
    const requestId = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('')
    const body = JSON.stringify({ ...action, roundId: room.id, requestId })
    localStorage.setItem(pendingKey, body)
    void post(body)
  }
}

// Reproduce the committed public draw using the same partial shuffle as the server.
export async function verifyDraw(result: Result, expectedHash: string) {
  if (!crypto.subtle) throw new Error(t('Verification requires HTTPS or localhost.', 'ለማረጋገጥ HTTPS ወይም localhost ያስፈልጋል።'))
  if (!/^[0-9a-f]{64}$/.test(result.seed) || result.draw.length !== 20) return false
  const bytes = Uint8Array.from(result.seed.match(/../g)!, s => parseInt(s, 16))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  if (hash !== expectedHash || hash !== result.hash) return false
  const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const bag = Array.from({ length: 80 }, (_, i) => i + 1)
  let index = 0
  for (let block = 0; index < 20; block++) {
    const message = JSON.stringify(['eat.bet/v1', 'bingo', 'room', result.id, block])
    const stream = new DataView(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)))
    for (let offset = 0; offset < stream.byteLength && index < 20; offset += 4) {
      const size = bag.length - index
      const value = stream.getUint32(offset)
      if (value >= Math.floor(2 ** 32 / size) * size) continue
      const j = index + value % size
      if (bag[j] !== result.draw[index]) return false
      bag[j] = bag[index++]
    }
  }
  return true
}
