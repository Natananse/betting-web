import { byId } from './catalog'
import { icon, coin } from './icons'
import {
  state,
  dictionary as D,
  esc,
  format,
  api,
  navigate,
  refresh,
  toast,
  loadCollections,
  t,
  elapsed,
} from './shell'
type Row = Record<string, any>
type Mount = (
  content: HTMLElement,
  path: string,
  id: string,
  render: () => Promise<void>,
) => Promise<void>
const fmtDate = (n: number) =>
  new Date(n).toLocaleString(state.lang === 'am' ? 'am-ET' : 'en-GB', {
    timeZone: 'Africa/Addis_Ababa',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const game = (s: string) => {
  const g = byId(s)
  return g ? (state.lang === 'am' ? g.am : g.name) : s
}
const field = (title: string, input: string) => '<label>' + title + input + '</label>'
const section = (title: string, inside: string) =>
  '<section class="tool-section"><h2>' + title + '</h2>' + inside + '</section>'
const button = (label: string, action: string, secondary = false, disabled = false) =>
  '<button class="' +
  (secondary ? 'sub-btn' : 'primary') +
  '" type="button" data-do="' +
  action +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  label +
  '</button>'
const rowTable = (headers: string[], rows: string[][]) =>
  '<div class="table-wrap"><table class="tool-table"><thead><tr>' +
  headers.map((h) => '<th scope="col">' + h + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') +
  '</tbody></table></div>'
const info = (values: [string, string][]) =>
  '<dl class="data-list">' +
  values.map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') +
  '</dl>'
export const mountPanel: Mount = async (content, path, id, render) => {
  const d = D()
  const titles: Record<string, string> = {
    wallet: d.wallet,
    leader: d.leader,
    verify: d.verify,
    account: d.account,
    responsible: d.responsible,
    admin: d.admin,
  }
  const symbols: Record<string, string> = {
    wallet: 'wallet',
    leader: 'trophy',
    verify: 'shield',
    account: 'user',
    responsible: 'timer',
    admin: 'settings',
  }
  const header =
    '<header class="tool-head">' +
    icon(symbols[path] || 'pad', 28) +
    '<h1>' +
    esc(titles[path] || d.empty) +
    '</h1></header>'
  content.innerHTML =
    '<article class="tool-page">' +
    header +
    '<div id="panel-body" aria-live="polite"><p class="muted">' +
    d.loading +
    '</p></div></article>'
  const body = content.querySelector<HTMLElement>('#panel-body')!
  const resultBox = () => body.querySelector<HTMLElement>('[data-feedback]')
  let busy = false,
    period = 'daily',
    challenge = '',
    devCode = '',
    identifier = '',
    channel = 'email',
    proof: Row | null = null
  function handleErrors(e: unknown) {
    const status = resultBox()
    if (status) {
      status.classList.add('error')
      status.textContent = (e as Error).message
    } else toast((e as Error).message)
  }
  const feedback = '<div class="feedback" data-feedback role="status"></div>'
  function proofLink(row: Row) {
    if (row.game === 'bingo')
      return '<a href="#/verify/bingo-' + esc(row.roundId) + '">' + d.check + ' ↗</a>'
    const shared = row.game === 'skybound'
    const key = shared ? 'skybound-' + row.flightId : row.id
    const label = shared ? t('Flight', 'በረራ') + ' #' + esc(row.flightId) : d.check
    return '<a href="#/verify/' + encodeURIComponent(key) + '">' + label + ' ↗</a>'
  }
  function tabs(items: [string, string][], value: string) {
    return (
      '<div class="tool-tabs">' +
      items
        .map(
          ([id, name]) =>
            '<button type="button" class="' +
            (value === id ? 'selected' : '') +
            '" data-do="' +
            id +
            '">' +
            name +
            '</button>',
        )
        .join('') +
      '</div>'
    )
  }
  async function wallet() {
    const [w, h, l] = await Promise.all([api('/wallet'), api('/history'), api('/wallet/ledger')])
    body.innerHTML =
      section(
        d.balance,
        '<div class="big-balance">' + coin + format(w.balance) + '</div><p>' + d.noCash + '</p>',
      ) +
      section(
        d.daily,
        '<div class="tool-row space"><div><strong>+' +
          format(w.dailyBonus) +
          ' ' +
          d.coinUnit +
          '</strong><p>' +
          d.dailyLead +
          '</p></div>' +
          button(w.bonusAvailable ? d.claim : d.bonusTaken, 'bonus', false, !w.bonusAvailable) +
          '</div>',
      ) +
      section(d.reset, '<p>' + d.resetHint + '</p>' + button(d.reset, 'reset', true, w.balance !== 0)) +
      section(
        d.history,
        h.rounds.length
          ? rowTable(
              [d.game, d.bet, d.payout, d.date, d.details],
              h.rounds.map((r: Row) => [
                esc(game(r.game)),
                format(r.stake),
                format(r.payout),
                fmtDate(r.createdAt),
                r.status === 'settled' ? proofLink(r) : '—',
              ]),
            )
          : '<p>' + d.noHistory + '</p>',
      ) +
      section(
        t('Coin ledger', 'የሳንቲም መዝገብ'),
        rowTable(
          [d.date, t('Entry', 'ምዝገባ'), t('Change', 'ለውጥ'), d.balance],
          l.entries.map((r: Row) => [
            fmtDate(r.createdAt),
            esc(r.reason),
            (r.delta > 0 ? '+' : '') + format(r.delta),
            format(r.balance),
          ]),
        ),
      ) +
      feedback
  }
  async function leaderboard() {
    const rows = (await api('/leaderboard?period=' + period)).entries
    body.innerHTML = section(
      d.recentWins,
      '<p>' +
        d.cashNotice +
        '</p>' +
        tabs(
          [
            ['daily', d.day],
            ['weekly', d.week],
          ],
          period,
        ) +
        (rows.length
          ? rowTable(
              ['#', d.name, d.game, d.payout],
              rows.map((r: Row, i: number) => [
                String(i + 1),
                esc(r.name),
                esc(game(r.game)),
                format(r.payout),
              ]),
            )
          : '<div class="empty">' + icon('trophy', 28) + '<p>' + d.noWins + '</p></div>'),
    )
  }
  async function responsible() {
    let play = await api('/responsible-play')
    state.me!.play = play
    body.innerHTML =
      '<div class="stat-pair"><div class="metric"><span>' +
      d.session +
      '</span><strong id="session-time">' +
      elapsed(play.elapsedSeconds) +
      '</strong></div><div class="metric"><span>' +
      d.today +
      '</span><strong id="today-time">' +
      elapsed(play.todaySeconds) +
      '</strong></div></div>' +
      section(
        d.dailyLimit,
        '<p>' +
          d.limitText +
          '</p><form class="tool-form" data-form="limit">' +
          field(
            d.minutes,
            '<input name="minutes" type="number" min="1" max="1440" step="1" placeholder="' +
              d.disabled +
              '" value="' +
              esc(play.limitMinutes ?? '') +
              '">',
          ) +
          '<small class="muted">' +
          t(
            'Leave the field empty to disable your limit. Days follow Addis Ababa time.',
            'ገደቡን ለማስወገድ ባዶ ይተዉት። ቀኑ በአዲስ አበባ ሰዓት ይቆጠራል።',
          ) +
          '</small><button class="primary">' +
          d.save +
          '</button></form>' +
          feedback,
      ) +
      section(
        d.info,
        '<p>' +
          d.ageDetails +
          '</p><p>' +
          t(
            'There are no purchases, deposits, withdrawals or cash prizes.',
            'ግዢ፣ የገንዘብ ማስገባት፣ ማውጣት ወይም የገንዘብ ሽልማት የለም።',
          ) +
          '</p>',
      )
    let start = Date.now()
    const syncClock = () => {
      if (state.me) {
        play = state.me.play
        start = Date.now()
      }
    }
    window.addEventListener('play-update', syncClock)
    const timer = setInterval(() => {
      if (!body.isConnected) {
        clearInterval(timer)
        window.removeEventListener('play-update', syncClock)
        return
      }
      if (document.hidden) return
      const delta = Math.min(75, Math.floor((Date.now() - start) / 1000))
      const el = body.querySelector('#session-time'),
        today = body.querySelector('#today-time')
      if (el && today) {
        el.textContent = elapsed(play.elapsedSeconds + delta)
        today.textContent = elapsed(play.todaySeconds + delta)
      }
    }, 1000)
  }
  function account() {
    const guest = state.me?.user.guest
    const form = challenge
      ? '<form class="tool-form" data-form="otpVerify"><p>' +
        d.sent +
        '</p>' +
        field(
          d.code,
          '<input name="code" type="text" inputmode="numeric" required pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code">',
        ) +
        (devCode
          ? '<small class="muted">' +
            t('Local development code', 'የአካባቢ ሙከራ ኮድ') +
            ' · <b>' +
            esc(devCode) +
            '</b></small>'
          : '') +
        '<button class="primary">' +
        d.verifyCode +
        '</button></form>'
      : '<form class="tool-form" data-form="otpRequest">' +
        tabs(
          [
            ['email', d.email],
            ['phone', d.phone],
          ],
          channel,
        ) +
        field(
          channel === 'email' ? d.email : d.phone,
          '<input name="identifier" type="' +
            (channel === 'email' ? 'email' : 'tel') +
            '" autocomplete="' +
            (channel === 'email' ? 'email' : 'tel') +
            '" placeholder="' +
            (channel === 'email' ? 'name@example.com' : '+251 9…') +
            '" value="' +
            esc(identifier) +
            '" required maxlength="254">',
        ) +
        '<button class="primary">' +
        d.sendCode +
        '</button></form>'
    body.innerHTML =
      section(
        esc(state.me?.user.name || d.guest),
        '<p>' +
          (guest ? d.accountGuest : t('Linked account', 'የተገናኘ መለያ')) +
          ' · ' +
          d.ageFoot +
          '</p>' +
          (guest ? '' : button(d.logout, 'logout', true)),
      ) + (guest ? section(d.authTitle, '<p>' + d.authText + '</p>' + form + feedback) : '')
  }
  async function verify(roundId = '') {
    if (!roundId) {
      let recent: Row[] = []
      if (state.me) {
        recent = (await api('/history')).rounds.filter((r: Row) => r.status === 'settled').slice(0, 10)
      }
      body.innerHTML =
        section(
          d.check,
          '<p>' +
            d.verifyText +
            '</p><form class="tool-form" data-form="verify">' +
            field(
              d.round,
              '<input name="round" type="text" required maxlength="128" autocomplete="off">',
            ) +
            '<button class="primary">' +
            d.check +
            '</button></form>' +
            feedback,
        ) +
        section(d.how, '<p>' + d.howVerify + '</p>') +
        (recent.length
          ? section(
              d.history,
              rowTable(
                [d.game, d.date, d.details],
                recent.map((r) => [
                  esc(game(r.game)),
                  fmtDate(r.createdAt),
                  proofLink(r),
                ]),
              ),
            )
          : '')
      return
    }
    if (/^bingo-\d+$/.test(roundId)) {
      const { verifyDraw } = await import('./bingo/room')
      const id = Number(roundId.slice(6))
      const result = await api('/bingo/' + id)
      const saved = localStorage.getItem('eat.commit.' + roundId)
      const valid = result.id === id && await verifyDraw(result, saved ?? result.hash)
      body.innerHTML = section(
        valid ? '<span class="valid">' + icon('shield') + ' ' + d.verified + '</span>' : d.failed,
        info([
          [d.game, game('bingo')], [d.round, roundId],
          [d.result, result.draw.join(' · ')], [d.hash, result.hash], [d.seed, result.seed],
          [t('Local commitment', 'የአካባቢ የቅድሚያ ሃሽ'), saved ?? t('Unavailable on this device', 'በዚህ መሣሪያ ላይ አልተገኘም')],
        ]) + '<a href="#/game/bingo" class="sub-btn">' + game('bingo') + ' ↗</a>',
      )
      return
    }
    if (/^skybound-\d+$/.test(roundId)) {
      const { verifyFlight } = await import('./skybound/room')
      const result = await api('/skybound/' + roundId.slice('skybound-'.length))
      const saved = localStorage.getItem('eat.commit.' + roundId)
      const valid = await verifyFlight(result, saved ?? result.hash)
      body.innerHTML = section(
        valid ? '<span class="valid">' + icon('shield') + ' ' + d.verified + '</span>' : d.failed,
        info([
          [d.game, game('skybound')],
          [d.round, roundId],
          [d.result, result.bust.toFixed(2) + '×'],
          [d.hash, result.hash],
          [d.seed, result.seed],
          [t('Local commitment', 'የአካባቢ የቅድሚያ ሃሽ'), saved ?? t('Unavailable on this device', 'በዚህ መሣሪያ ላይ አልተገኘም')],
        ]) + '<a href="#/game/skybound" class="sub-btn">' + game('skybound') + ' ↗</a>',
      )
      return
    }
    const v = await api('/rounds/' + encodeURIComponent(roundId) + '/verify')
    proof = v.proof
    if (!proof) throw new Error(d.failed)
    const seed = Uint8Array.from(String(proof.serverSeed).match(/../g) ?? [], (s) => parseInt(s, 16))
    const digest = crypto.subtle ? await crypto.subtle.digest('SHA-256', seed) : null
    const actual = digest
      ? Array.from(new Uint8Array(digest), (s) => s.toString(16).padStart(2, '0')).join('')
      : null
    const saved = localStorage.getItem('eat.commit.' + roundId),
      valid =
        v.valid === true &&
        (!actual || actual === proof.serverSeedHash) &&
        (!saved || saved === proof.serverSeedHash)
    body.innerHTML = section(
      valid ? '<span class="valid">' + icon('shield') + ' ' + d.verified + '</span>' : d.failed,
      info([
        [d.game, game(proof.game)],
        [d.round, roundId],
        [d.bet, format(v.computedStake)],
        [d.payout, format(v.computedPayout)],
        [d.hash, proof.serverSeedHash],
        [d.seed, proof.serverSeed],
        [
          t('Browser seed hash', 'በአሳሹ የተሰላ ሃሽ'),
          actual ?? t('Available over HTTPS or localhost', 'በ HTTPS ወይም በአካባቢ አገልጋይ ይገኛል'),
        ],
        [d.client, proof.clientSeed],
        [d.nonce, String(proof.nonce)],
        [
          t('Local commitment', 'የአካባቢ የቅድሚያ ሃሽ'),
          saved
            ? saved === proof.serverSeedHash
              ? d.verified
              : d.failed
            : t('Unavailable on this device', 'በዚህ መሣሪያ ላይ አልተገኘም'),
        ],
      ]) +
        '<details class="tool-details"><summary>' +
        d.result +
        '</summary><pre>' +
        esc(JSON.stringify(v.computedView, null, 2)) +
        '</pre></details>' +
        button(t('Download proof', 'ማስረጃ ያውርዱ'), 'download', true),
    )
  }
  let adminTab = 'users',
    search = '',
    adminId = '',
    banned = false,
    adjustKey = '',
    adjustSignature = ''
  async function admin() {
    if (state.me?.user.role !== 'admin') {
      body.innerHTML = '<div class="panel">' + d.permission + '</div>'
      return
    }
    const menu = tabs(
      [
        ['users', d.users],
        ['stats', d.stats],
        ['reports', d.reports],
      ],
      adminTab,
    )
    if (adminTab === 'users') {
      const users = (await api('/admin/users?search=' + encodeURIComponent(search))).users
      body.innerHTML =
        menu +
        section(
          d.users,
          '<form class="tool-row" data-form="userSearch"><input class="tool-search" name="search" value="' +
            esc(search) +
            '" placeholder="' +
            t('Name or user ID', 'ስም ወይም መለያ') +
            '" maxlength="100"><button class="sub-btn">' +
            t('Search users', 'ተጠቃሚ ይፈልጉ') +
            '</button></form>' +
            rowTable(
              [d.name, d.coins, t('Role', 'ሚና'), d.details],
              users.map((u: Row) => [
                esc(u.name) + (u.banned ? ' · ' + t('Banned', 'ታግዷል') : ''),
                format(u.balance),
                esc(u.role),
                '<button class="text-link" data-person="' +
                  esc(u.id) +
                  '" data-ban="' +
                  Boolean(u.banned) +
                  '">' +
                  t('Manage', 'አስተዳድር') +
                  '</button>',
              ]),
            ),
        ) +
        (adminId
          ? section(
              esc(users.find((u: Row) => u.id === adminId)?.name || adminId),
              '<form class="tool-form" data-form="adjust">' +
                field(
                  t('Coin adjustment', 'የሳንቲም ማስተካከያ'),
                  '<input type="number" name="amount" required min="-10000000" max="10000000" step="1">',
                ) +
                field(t('Reason', 'ምክንያት'), '<input name="reason" required maxlength="200">') +
                '<button class="primary">' +
                t('Apply adjustment', 'ሒሳብ አስተካክል') +
                '</button></form><hr><form class="tool-form" data-form="ban">' +
                field(t('Reason', 'ምክንያት'), '<input name="reason" required maxlength="200">') +
                '<button class="sub-btn">' +
                (banned ? t('Unban user', 'እገዳ ያንሱ') : t('Ban user', 'ተጠቃሚን እገድ')) +
                '</button></form>',
            )
          : '') +
        feedback
      return
    }
    if (adminTab === 'stats') {
      const rows = (await api('/admin/stats')).games
      body.innerHTML =
        menu +
        section(
          d.stats,
          rows.length
            ? rowTable(
                [d.game, t('Rounds', 'ዙሮች'), d.bet, d.payout, 'RTP'],
                rows.map((r: Row) => [
                  esc(game(r.game)),
                  format(r.rounds),
                  format(r.wagered),
                  format(r.paid),
                  (100 * r.rtp).toFixed(2) + '%',
                ]),
              )
            : '<p>' + d.noData + '</p>',
        )
      return
    }
    const rows = (await api('/admin/rtp')).reports
    body.innerHTML =
      menu +
      section(
        d.reports,
        rows.length
          ? rowTable(
              [d.game, t('Rounds', 'ዙሮች'), t('Expected', 'የሚጠበቅ'), t('Observed', 'የተገኘ')],
              rows.map((r: Row) => [
                esc(game(r.game)),
                format(r.rounds),
                (100 * r.expected).toFixed(2) + '%',
                (100 * r.observed).toFixed(2) + '%',
              ]),
            )
          : '<p>' + d.noData + '</p>',
      )
  }
  body.addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do],[data-person]')
    if (!el || busy) return
    const a = el.dataset.do
    busy = true
    try {
      if (a === 'bonus' || a === 'reset') {
        await api('/wallet/' + a, {})
        await refresh()
        await wallet()
        toast(a === 'bonus' ? d.claimDone : d.saved)
      } else if (a === 'daily' || a === 'weekly') {
        period = a
        await leaderboard()
      } else if (a === 'email' || a === 'phone') {
        channel = a
        identifier = ''
        account()
      } else if (a === 'logout') {
        await api('/auth/logout', {})
        state.me = null
        state.favorites.clear()
        state.recent = []
        navigate('lobby')
      } else if (a === 'download' && proof) {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(proof, null, 2)], { type: 'application/json' }),
        )
        const link = document.createElement('a')
        link.href = url
        link.download = 'eat-bet-proof-' + id + '.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } else if (a === 'users' || a === 'stats' || a === 'reports') {
        adminTab = a
        await admin()
      } else if (el.dataset.person) {
        adminId = el.dataset.person
        banned = el.dataset.ban === 'true'
        await admin()
        body.querySelector('[data-form=adjust]')?.scrollIntoView({ block: 'center' })
      }
    } catch (err) {
      handleErrors(err)
    } finally {
      busy = false
    }
  })
  body.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (busy) return
    const form = e.target as HTMLFormElement,
      data = new FormData(form),
      value = (k: string) => String(data.get(k) ?? '').trim(),
      action = form.dataset.form
    const submit = form.querySelector<HTMLButtonElement>('button:not([type="button"])')
    busy = true
    if (submit) submit.disabled = true
    try {
      if (action === 'limit') {
        const raw = value('minutes'),
          p = await api('/responsible-play', { limitMinutes: raw ? Number(raw) : null })
        state.me!.play = p
        toast(d.saved)
      } else if (action === 'verify') {
        navigate('verify/' + encodeURIComponent(value('round')))
      } else if (action === 'otpRequest') {
        identifier = value('identifier')
        const a = await api('/auth/otp/request', { channel, identifier, ageConfirmed: true })
        challenge = a.challengeId
        devCode = a.devCode || ''
        account()
      } else if (action === 'otpVerify') {
        state.me = await api('/auth/otp/verify', { challengeId: challenge, code: value('code') })
        state.recent = []
        state.favorites.clear()
        await loadCollections()
        await render()
      } else if (action === 'userSearch') {
        search = value('search')
        adminId = ''
        await admin()
      } else if (action === 'adjust') {
        const amount = Number(value('amount')),
          reason = value('reason'),
          sig = JSON.stringify([adminId, amount, reason])
        if (sig !== adjustSignature) {
          adjustKey = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
            n.toString(16).padStart(8, '0'),
          ).join('')
          adjustSignature = sig
        }
        await api('/admin/users/' + encodeURIComponent(adminId) + '/adjust', {
          amount,
          reason,
          idempotencyKey: adjustKey,
        })
        adjustSignature = ''
        await admin()
        await refresh()
        toast(d.saved)
      } else if (action === 'ban') {
        await api('/admin/users/' + encodeURIComponent(adminId) + '/ban', {
          banned: !banned,
          reason: value('reason'),
        })
        banned = !banned
        await admin()
        toast(d.saved)
      }
    } catch (err) {
      handleErrors(err)
    } finally {
      busy = false
      if (submit) submit.disabled = false
    }
  })
  if (path === 'wallet') await wallet()
  else if (path === 'leader') await leaderboard()
  else if (path === 'responsible') await responsible()
  else if (path === 'account') account()
  else if (path === 'verify') await verify(id)
  else if (path === 'admin') await admin()
  else body.innerHTML = '<a class="sub-btn" href="#/lobby">' + d.home + '</a>'
}
