import { api, esc, t } from '../shell'
import { icon } from '../icons'
import './chat.css'

type Message = {
  id: number
  avatar: number
  player: string
  text: string
  mine: boolean
  likes: number
  liked: boolean
}

const endpoint = '/bingo-chat'
const reactions = ['😀', '👏', '🎉', '❤️', '😂', '😍', '🙌', '😮', '😎', '🤞', '🤝', '😅', '👍', '🍀', '🔥']
const avatar = (n: number) => `<img src="/art/bingo/avatar-${n}.webp" alt="" width="30" height="30">`
const reaction = (text: string) => `<button type="button" data-reaction="${text}">${text}</button>`

function chatMarkup() {
  const send = t('Send message', 'መልዕክት ላክ')
  return `<div class="bi-chat-head">
      <span data-chat-count>${t('Connecting…', 'በመገናኘት ላይ…')}</span>
      <strong>${t('Room chat', 'የክፍሉ ውይይት')}</strong>
    </div>
    <section class="bi-chat-feed" role="log" aria-label="${t('Messages', 'መልዕክቶች')}" tabindex="0">
      <div class="bi-chat-empty">
        <div>${[0, 2, 5].map(avatar).join('')}</div>
        <strong>${t('Welcome to Bingo', 'ወደ ቢንጎ እንኳን ደህና መጡ')}</strong>
        <p>${t('Say hello or share your lucky numbers. Everyone in this room can read your messages.',
          'ሰላም ይበሉ ወይም የእድል ቁጥሮችዎን ያጋሩ። በዚህ ክፍል ያሉ ሁሉ መልዕክትዎን ማንበብ ይችላሉ።')}</p>
      </div>
    </section>
    <form class="bi-compose">
      <div class="bi-chat-error" role="alert"></div>
      <div class="bi-chat-entry">
        <input data-chat-input type="text" maxlength="160" autocomplete="off" aria-label="${send}" placeholder="${send}">
        <button data-chat-send type="submit" aria-label="${send}" disabled>${icon('arrow', 20)}</button>
      </div>
      <div class="bi-chat-options">
        ${reactions.slice(0, 3).map(reaction).join('')}
        <button type="button" data-chat-emoji aria-expanded="false">${t('More', 'ተጨማሪ')} ${icon('down', 14)}</button>
        <span data-chat-remaining>160</span>
      </div>
      <div class="bi-chat-picker" hidden>${reactions.slice(3).map(reaction).join('')}</div>
    </form>`
}

function messageRow(message: Message) {
  const row = document.createElement('article')
  row.dataset.chatMessage = String(message.id)
  row.innerHTML = `<div>
    ${avatar(message.avatar)}
    <strong>${message.mine ? t('You', 'እርስዎ') : esc(message.player)}</strong>
    <button type="button" data-chat-like="${message.id}" aria-label="${t('Like message', 'መልዕክት ውደድ')}">
      <span></span>${icon('heart', 15)}
    </button>
  </div><p dir="auto">${esc(message.text)}</p>`
  return row
}

export function mountChat(element: HTMLElement, signal: AbortSignal) {
  element.innerHTML = chatMarkup()
  const get = <T extends HTMLElement = HTMLElement>(sel: string) => element.querySelector<T>(sel)!
  const input = get<HTMLInputElement>('[data-chat-input]')
  const send = get<HTMLButtonElement>('[data-chat-send]')
  const count = get('[data-chat-count]')
  const feed = get('.bi-chat-feed')
  const error = get('.bi-chat-error')
  const picker = get('.bi-chat-picker')
  const more = get('[data-chat-emoji]')
  const rows = new Map<number, HTMLElement>()
  let busy = false
  let polling = false
  let version = 0

  // Insert new messages only. Polling should preserve focus, scroll position and text selections.
  function render(messages: Message[], sent: boolean) {
    const follow = sent || feed.scrollHeight - feed.scrollTop <= feed.clientHeight + 18
    get('.bi-chat-empty').hidden = messages.length > 0
    const ids = new Set(messages.map(m => m.id))
    for (const [id, row] of rows) {
      if (ids.has(id)) continue
      row.remove()
      rows.delete(id)
    }
    for (const message of messages) {
      let row = rows.get(message.id)
      if (!row) {
        row = messageRow(message)
        feed.append(row)
        rows.set(message.id, row)
      }
      const button = row.querySelector('button')!
      const value = button.querySelector('span')!
      if (value.textContent !== String(message.likes)) value.textContent = String(message.likes)
      button.setAttribute('aria-pressed', String(message.liked))
    }
    if (follow) feed.scrollTop = feed.scrollHeight
  }

  function updateEntry() {
    send.disabled = busy || !input.value.trim()
    get('[data-chat-remaining]').textContent = String(input.maxLength - input.value.length)
  }

  async function update(body?: { text: string } | { like: number }) {
    if (signal.aborted || busy || (!body && (polling || document.hidden))) return
    if (body) {
      error.textContent = ''
      busy = true
      updateEntry()
    } else polling = true
    const request = ++version
    try {
      const data = await api(endpoint, body)
      if (signal.aborted || request !== version) return
      count.textContent = t(`${data.online} online`, `${data.online} በመስመር ላይ`)
      count.classList.add('connected')
      const sent = !!body && 'text' in body
      if (sent && input.value === body.text) input.value = ''
      render(data.messages, sent)
    } catch (e) {
      if (signal.aborted || request !== version) return
      if (body) {
        const status = (e as { status?: number }).status
        error.textContent = status === 429 ? t('Please wait a few seconds and try again.', 'ጥቂት ሰከንዶች ይጠብቁና እንደገና ይሞክሩ።')
          : t('Could not send. Please try again.', 'አልተላከም። እንደገና ይሞክሩ።')
      } else {
        count.classList.remove('connected')
        count.textContent = t('Reconnecting…', 'በድጋሚ በመገናኘት ላይ…')
      }
    } finally {
      if (body) {
        busy = false
        updateEntry()
      } else polling = false
    }
  }

  function togglePicker(show: boolean) {
    picker.hidden = !show
    more.setAttribute('aria-expanded', String(show))
  }
  input.oninput = updateEntry
  input.onfocus = () => togglePicker(false)
  more.onclick = () => togglePicker(picker.hidden)
  element.onkeydown = e => {
    if (e.key === 'Escape' && !picker.hidden) {
      togglePicker(false)
      more.focus()
    }
  }
  element.onclick = e => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    const { chatLike, reaction } = button.dataset
    if (chatLike) void update({ like: Number(chatLike) })
    if (reaction) {
      if (input.value.length - (input.selectionEnd! - input.selectionStart!) + reaction.length <= input.maxLength) {
        input.setRangeText(reaction, input.selectionStart!, input.selectionEnd!, 'end')
        updateEntry()
      }
      togglePicker(false)
      input.focus()
    }
  }
  get<HTMLFormElement>('form').onsubmit = e => {
    e.preventDefault()
    if (!send.disabled) void update({ text: input.value })
  }

  const refresh = () => void update()
  document.addEventListener('visibilitychange', refresh, { signal })
  const timer = setInterval(refresh, 3000)
  signal.addEventListener('abort', () => clearInterval(timer), { once: true })
  refresh()
}
