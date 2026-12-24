import type { Definition, Field, Round, ScreenGame, Translate, View } from './games/types'
import { esc } from './games/types'
import { byId, originals } from './catalog'
import './game.css'
type Context = {
  app: HTMLElement
  showDialog: (html: string) => void
  userId: string
  api: (path: string, body?: unknown) => Promise<any>
  lang: 'en' | 'am'
  navigate: (route: string) => void
  refresh: () => Promise<void>
  format: (n: number) => string
  t: Translate
  socketURL: (path: string) => string
}
const modules = import.meta.glob<{ default: Definition | ScreenGame }>(['./games/*.ts', '!./games/types.ts'])
const unique = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(16).padStart(8, '0')).join(
    '',
  )
export async function mountGame(root: HTMLElement, id: string, ctx: Context) {
  const load = modules['./games/' + id + '.ts']
  if (!load) {
    root.textContent = ctx.t('Game unavailable', 'ጨዋታው አልተገኘም')
    return
  }
  const g = (await load()).default,
    t = ctx.t,
    ix = ctx.lang === 'am' ? 1 : 0
  if (!root.isConnected) return
  if ('mount' in g) {
    root = document.createElement('div')
    ctx.app.replaceChildren(root)
  }
  const screen = new AbortController()
  const renderScreen = 'mount' in g ? g.mount(root, ctx.showDialog, screen.signal) : null
  const title = (ix ? byId(id)?.am : byId(id)?.name) ?? id
  let rules: View | undefined
  let options: View = Object.fromEntries(g.fields.map((f) => [f.key, structuredClone(f.initial)]))
  let round: Round | null = null,
    history: Round[] = [],
    commit: View | null = null,
    stake = 100,
    clientSeed = unique(),
    busy = true,
    error = '',
    live: View = {}
  let sound = localStorage.getItem('eat.sound') === 'on',
    stopped = false,
    showProof = false
  let ws: WebSocket | undefined, retry: ReturnType<typeof setTimeout> | undefined
  const pendingKey = 'eat.pending.' + ctx.userId + '.' + id
  const kind = originals.has(id) ? t('Original', 'ኦሪጅናል') : t('Classic', 'ክላሲክ')
  function value(f: Field) {
    const v = options[f.key]
    if (f.type === 'select')
      return `<select data-field="${f.key}">${f.values!.map((x, i) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(f.labels?.[i]?.[ix] ?? x)}</option>`).join('')}</select>`
    if (f.type === 'picks')
      return `<div class="keno-grid">${Array.from({ length: 40 }, (_, i) => `<button type="button" data-pick="${i + 1}" aria-pressed="${v.includes(i + 1)}">${i + 1}</button>`).join('')}</div>`
    if (f.type === 'numbers')
      return `<input data-field="${f.key}" type="text" value="${esc(v.join(', '))}" placeholder="0, 1, 2">`
    return `<input data-field="${f.key}" type="${f.type}" min="${f.min}" max="${f.max}" step="${f.step ?? 1}" value="${esc(v)}">${f.type === 'range' ? `<output>${esc(v)}</output>` : ''}`
  }
  function draw() {
    if (stopped || !root.isConnected) return
    if ('mount' in g) {
      renderScreen!({
        round, history, rules: rules ?? {}, options, stake, sound, error, showProof, clientSeed, commit,
        disabled: busy || !navigator.onLine || !!localStorage.getItem(pendingKey),
      })
      return
    }
    const active = round?.status === 'active',
      view = { rules, ...(round?.view ?? {}), ...live }
    root.innerHTML = `<section class="game-page">
      <div class="game-bread"><button data-nav="lobby">← ${t('Lobby', 'ዋና ገጽ')}</button><span>/</span>${esc(title)}</div>
      <div class="game-title"><div><span class="game-eyebrow">${esc(g.name[ix])}</span><h1>${esc(title)}</h1></div><button class="sound-btn" data-sound aria-pressed="${sound}">♫ ${sound ? t('Sound on', 'ድምፅ በርቷል') : t('Sound off', 'ድምፅ ጠፍቷል')}</button></div>
      <div class="game-notice">◈ &nbsp; ${t('Play coins only · No cash value', 'የጨዋታ ሳንቲሞች ብቻ · የገንዘብ ዋጋ የላቸውም')}</div>
      <div class="gaming-table"><div class="game-board game-${id}"><div class="board-top"><span>eat<b>.bet</b></span><span>◈ ${kind}</span></div><div class="game-stage">${g.board(view, !!active, active ? round!.options : options, t)}</div>
      <div class="board-result" aria-live="polite">${round && !active ? (round.payout ? `＋${ctx.format(round.payout)} ${t('coins paid', 'ሳንቲሞች ተከፍለዋል')}` : t('Round complete · 0 coins paid', 'ዙሩ ተጠናቋል · 0 ሳንቲም')) : active ? t('Round in play', 'ዙሩ በመካሄድ ላይ ነው') : t('Ready to play', 'ለመጫወት ዝግጁ')}</div></div>
      <div class="game-controls"><fieldset ${active || busy || !navigator.onLine ? 'disabled' : ''}><label>${t('Bet amount', 'የውርርድ መጠን')}<input data-stake type="number" min="1" max="10000" value="${stake}"></label><div class="quick-bets">${[10, 50, 100, 500].map((n) => `<button data-quick="${n}" aria-pressed="${n === stake}">${n}</button>`).join('')}</div>
      ${g.fields
        .filter((f) => !f.visible || f.visible(options))
        .map((f) => `<label>${f.label[ix]}${value(f)}</label>`)
        .join('')}</fieldset>
      ${active ? (g.actions?.(view, t) ?? []).map(([a, s]) => `<button class="game-play" data-action="${esc(a)}" ${busy || !navigator.onLine ? 'disabled' : ''}>${esc(s)}</button>`).join('') : `<button class="game-play" data-start ${busy || !commit || !navigator.onLine ? 'disabled' : ''}>${busy ? t('Loading…', 'በመጫን ላይ…') : t('Place bet', 'ውርርድ አስገባ')} &nbsp; →</button>`}
      <div class="game-error" role="status">${esc(error)} ${error && !busy ? `<button type="button" data-retry>${t('Reconnect', 'እንደገና ያገናኙ')}</button>` : ''}</div>
      <small>RTP ${g.rtp}</small><p>${g.rules[ix]}</p></div></div>
      <button class="fair-toggle" data-proof>◇ ${t('Fairness & seeds', 'ፍትሃዊነት እና ዘሮች')} ${showProof ? '−' : '+'}</button>
      ${showProof ? `<div class="game-proof"><label>${t('Next server commitment', 'የሚቀጥለው የአገልጋይ ማረጋገጫ')} <code>${esc(commit?.serverSeedHash ?? '—')}</code></label><label>${t('Your client seed', 'የእርስዎ ዘር')}<input data-seed maxlength="128" value="${esc(clientSeed)}"></label></div>` : ''}
      <h2>${t('Bet history', 'የውርርድ ታሪክ')}</h2><div class="game-history">${
        history.length
          ? history
              .slice(0, 12)
              .map(
                (r) =>
                  `<div><span>${new Date(r.createdAt).toLocaleTimeString(ctx.lang === 'am' ? 'am-ET' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</span><span>${ctx.format(r.stake)} ◈</span><b>${r.status === 'active' ? t('In play', 'በጨዋታ ላይ') : '+' + ctx.format(r.payout)}</b>${r.status === 'settled' ? `<button data-nav="verify/${esc(r.id)}">${t('Verify', 'አረጋግጥ')} ↗</button>` : '<span>—</span>'}</div>`,
              )
              .join('')
          : t('Your rounds will appear here.', 'የእርስዎ ዙሮች እዚህ ይታያሉ።')
      }</div></section>`
  }
  async function sync() {
    const [h, c, loadedRules] = await Promise.all([
      ctx.api('/history?game=' + id),
      ctx.api('/fairness/commit', {}),
      rules ?? ctx.api('/games/' + id + '/rules').then((data) => data.rules),
    ])
    rules = loadedRules
    history = h.rounds
    commit = c
    round =
      history.find((r) => r.status === 'active') ??
      history.find((r) => r.id === round?.id) ??
      round ??
      null
    if (round?.status === 'active') {
      options = structuredClone(round.options)
      stake = round.bet
    }
  }
  function tone() {
    if (!sound || !round || stopped || !root.isConnected) return
    try {
      const notes = 'mount' in g ? g.tones?.(round) : [round.payout ? 660 : 330]
      if (!notes?.length) return
      const a = new AudioContext()
      notes.forEach((hz, i) => {
        const o = a.createOscillator()
        const gain = a.createGain()
        const at = a.currentTime + i * 0.085
        o.connect(gain).connect(a.destination)
        o.frequency.value = hz
        gain.gain.setValueAtTime(0.045, at)
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.15)
        o.start(at)
        o.stop(at + 0.17)
        if (i === notes.length - 1) o.onended = () => void a.close()
      })
    } catch {}
  }
  async function send(path: string, body: View, savedHash?: string) {
    busy = true
    error = ''
    draw()
    const observedHash =
      savedHash ??
      (path === '/rounds' && commit?.id === body.commitId ? commit?.serverSeedHash : undefined)
    try {
      localStorage.setItem(pendingKey, JSON.stringify({ path, body, savedHash: observedHash }))
      const result = await ctx.api(path, body)
      localStorage.removeItem(pendingKey)
      round = result.round
      live = {}
      tone()
      if (observedHash) localStorage.setItem('eat.commit.' + result.round.id, observedHash)
      await Promise.all([sync(), ctx.refresh()])
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
      if ((e as any)?.status >= 400 && (e as any)?.status < 500) localStorage.removeItem(pendingKey)
      try {
        await sync()
      } catch {}
    } finally {
      busy = false
      draw()
      connect()
    }
  }
  function connect() {
    if (id !== 'crash' || stopped) return
    if (round?.status !== 'active') {
      ws?.close()
      return
    }
    if (ws || retry) return
    const socket = new WebSocket(ctx.socketURL('/ws/crash'))
    ws = socket
    const tracking = round.id
    async function reconcile() {
      if (stopped || round?.id !== tracking || round.status !== 'active') return
      const fresh = (await ctx.api('/rounds/' + tracking)).round as Round
      if (stopped || round?.id !== tracking) return
      if (fresh.status === 'settled') {
        round = fresh
        live = {}
        socket.close()
        tone()
        draw()
        await Promise.all([sync(), ctx.refresh()])
        draw()
      }
    }
    socket.onopen = () => {
      void reconcile().catch(() => socket.close())
    }
    socket.onmessage = (m) => {
      if (stopped || round?.id !== tracking || round.status !== 'active') return
      const event = JSON.parse(m.data)
      if (event.id !== tracking) return
      if (event.done) {
        void reconcile().catch(() => socket.close())
        return
      }
      live = event.view
      const stage = root.querySelector('.game-stage')
      if (stage && 'board' in g)
        stage.innerHTML = g.board({ rules, ...round.view, ...live }, true, round.options, t)
    }
    socket.onclose = () => {
      ws = undefined
      if (!stopped && round?.status === 'active')
        retry = setTimeout(async () => {
          retry = undefined
          try {
            await reconcile()
          } catch {
          } finally {
            connect()
          }
        }, 1500)
    }
  }
  function change(e: Event) {
    const el = e.target as HTMLInputElement
    if (el.matches('[data-seed]')) {
      clientSeed = el.value
      if (renderScreen) draw()
      return
    }
    if (el.matches('[data-stake]')) {
      stake = Number(el.value)
      if (renderScreen) draw()
      return
    }
    const f = g.fields.find((x) => x.key === el.dataset.field)
    if (!f) return
    if (round?.status === 'settled') {
      round = null
      live = {}
    }
    const v = el.value
    options[f.key] =
      f.type === 'numbers'
        ? v
            .trim()
            .split(/[,\s]+/)
            .filter(Boolean)
            .map(Number)
        : f.type === 'number' || f.type === 'range' || typeof f.initial === 'number'
          ? v === ''
            ? null
            : Number(v)
          : v
    if (el.type === 'range') {
      const o = el.nextElementSibling
      if (o) o.textContent = v
    }
    if ('mount' in g) {
      if (e.type === 'change') draw()
      return
    }
    if (e.type === 'change' && f.type === 'select' && g.fields.some((x) => x.visible)) {
      draw()
      return
    }
    if (e.type === 'change' && !round) {
      const stage = root.querySelector('.game-stage')
      if (stage) stage.innerHTML = g.board({ rules }, false, options, t)
    }
  }
  function click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!b || b.disabled) return
    const d = b.dataset
    if (d.nav) {
      ctx.navigate(d.nav)
      return
    }
    if (d.sound !== undefined) {
      sound = !sound
      localStorage.setItem('eat.sound', sound ? 'on' : 'off')
      draw()
      return
    }
    if (d.proof !== undefined) {
      showProof = !showProof
      draw()
      return
    }
    if (busy || !navigator.onLine) return
    if (d.quick) {
      stake = +d.quick
      draw()
      return
    }
    if ((d.rouletteNumber !== undefined || d.pick) && round?.status === 'settled') {
      round = null
      live = {}
    }
    if (d.rouletteNumber !== undefined && id === 'roulette' && round?.status !== 'active') {
      const n = Number(d.rouletteNumber),
        current = options.numbers as number[]
      options.numbers =
        options.type === 'straight'
          ? [n]
          : current.includes(n)
            ? current.filter((x) => x !== n)
            : [...current, n]
      draw()
      return
    }
    if (d.pick) {
      const x = +d.pick,
        picks = options.picks as number[]
      options.picks = picks.includes(x)
        ? picks.filter((p) => p !== x)
        : picks.length < 10
          ? [...picks, x]
          : picks
      draw()
      return
    }
    if (d.start === undefined && !d.action && d.retry === undefined) return
    const pending = localStorage.getItem(pendingKey)
    if (pending) {
      const p = JSON.parse(pending)
      void send(p.path, p.body, p.savedHash)
      return
    }
    if (d.retry !== undefined) {
      busy = true
      draw()
      void sync()
        .then(() => {
          error = ''
        })
        .catch((e) => {
          error = e.message
        })
        .finally(() => {
          busy = false
          draw()
          connect()
        })
      return
    }
    if (d.start !== undefined && commit) {
      void send('/rounds', {
        game: id,
        bet: stake,
        options,
        commitId: commit.id,
        clientSeed,
        requestId: unique(),
      })
      return
    }
    if (d.action && round) {
      const action: View = { type: d.action }
      if (d.index !== undefined) action.index = +d.index
      void send('/rounds/' + round.id + '/actions', {
        requestId: unique(),
        version: round.version,
        action,
      })
    }
  }
  window.addEventListener('online', draw)
  window.addEventListener('offline', draw)
  root.addEventListener('click', click)
  root.addEventListener('input', change)
  root.addEventListener('change', change)
  draw()
  try {
    await sync()
    const p = localStorage.getItem(pendingKey)
    if (p) {
      const saved = JSON.parse(p)
      await send(saved.path, saved.body, saved.savedHash)
    }
  } catch (e) {
    error = (e as Error).message
  }
  busy = false
  draw()
  connect()
  return () => {
    stopped = true
    screen.abort()
    clearTimeout(retry)
    ws?.close()
    window.removeEventListener('online', draw)
    window.removeEventListener('offline', draw)
    root.removeEventListener('click', click)
    root.removeEventListener('input', change)
    root.removeEventListener('change', change)
  }
}
