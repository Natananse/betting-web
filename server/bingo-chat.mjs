import { failure } from './wallet.mjs'

const capacity = 2000
const presenceMs = 12000
const messageLimit = 40

// A single process hosts one public room. No message or reaction writes to the wallet or database.
export function registerBingoChat(app, auth, now = Date.now) {
  const viewers = new Map()
  const messages = []
  let nextId = 1

  function visit(id) {
    const at = now()
    // The oldest visit is always first, even for users with multiple tabs.
    for (const [key, profile] of viewers) {
      if (at - profile.lastSeen < presenceMs) break
      viewers.delete(key)
    }
    if (!viewers.has(id) && viewers.size >= capacity) throw failure(503, 'Chat is full.')
    const profile = viewers.get(id) ?? { sends: [], reactions: [] }
    viewers.delete(id)
    viewers.set(id, profile)
    profile.lastSeen = at
    return profile
  }

  function limit(times, count) {
    const at = now()
    while (times.length && at - times[0] >= 10000) times.shift()
    if (times.length >= count) throw failure(429, 'Please wait a few seconds before posting again.')
    times.push(at)
  }

  function view(id) {
    return {
      online: viewers.size,
      messages: messages.map(({ author, reactions, ...message }) => ({
        ...message,
        mine: author === id,
        likes: reactions.size,
        liked: reactions.has(id),
      })),
    }
  }

  app.get('/api/bingo-chat', auth, (req, res) => {
    visit(req.user.id)
    res.json(view(req.user.id))
  })
  app.post('/api/bingo-chat', auth, (req, res) => {
    const { id, name } = req.user
    const viewer = visit(id)
    const body = req.body
    if (!body || Object.keys(body).length !== 1) throw failure(400, 'Invalid request fields.')
    if (typeof body.text === 'string') {
      const text = body.text.trim()
      if (!text || text.length > 160 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(text) || !text.isWellFormed())
        throw failure(400, 'Enter a message of up to 160 characters.')
      limit(viewer.sends, 4)
      const suffix = name.slice(-4)
      messages.push({
        author: id,
        id: nextId++,
        player: suffix[0] + '**' + suffix[3],
        avatar: Number(suffix) % 6,
        text,
        reactions: new Set(),
      })
      if (messages.length > messageLimit) messages.shift()
    } else if (Number.isSafeInteger(body.like)) {
      const message = messages.find(m => m.id === body.like)
      if (!message) throw failure(404, 'Message has expired.')
      limit(viewer.reactions, 15)
      if (!message.reactions.delete(id)) {
        if (message.reactions.size >= capacity) throw failure(409, 'Reaction limit reached.')
        message.reactions.add(id)
      }
    } else throw failure(400, 'Invalid request fields.')
    res.json(view(id))
  })
}
