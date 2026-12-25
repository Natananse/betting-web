import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { registerBingoChat } from '../server/bingo-chat.mjs'

async function room(t) {
  let clock = 0
  const app = express()
  app.use(express.json())
  registerBingoChat(
    app,
    (req, res, next) => {
      const id = req.get('test-user')
      if (!id) return res.sendStatus(401)
      req.user = { id, name: 'Amber Fox 2487' }
      next()
    },
    () => clock,
  )
  app.use((error, _req, res, _next) => res.sendStatus(error.status))
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise(resolve => server.close(resolve)))
  await once(server, 'listening')
  async function request(id, body, expected = 200) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/bingo-chat', {
      method: body ? 'POST' : 'GET',
      headers: { 'test-user': id, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    assert.equal(response.status, expected)
    if (response.ok) return response.json()
    await response.text()
  }
  return { request, advance: ms => { clock += ms } }
}

test('Bingo chat shares messages and anonymous likes with authenticated viewers', async t => {
  const { request, advance } = await room(t)
  await request('', undefined, 401)
  await request('', { text: 'hello' }, 401)
  assert.deepEqual(await request('alice'), { online: 1, messages: [] })
  const posted = await request('alice', { text: '  ሰላም 😄  ' })
  assert.equal(posted.online, 1)
  assert.deepEqual(posted.messages, [
    { id: 1, text: 'ሰላም 😄', mine: true, avatar: 3, player: '2**7', likes: 0, liked: false },
  ])
  const other = await request('bob', { like: 1 })
  assert.equal(other.online, 2)
  assert.deepEqual(other.messages, [{ ...posted.messages[0], mine: false, likes: 1, liked: true }])
  assert.deepEqual((await request('alice')).messages, [{ ...posted.messages[0], likes: 1 }])
  assert.equal((await request('bob', { like: 1 })).messages[0].likes, 0)
  advance(12000)
  assert.equal((await request('alice')).online, 1)
})

test('Bingo chat limits posting by user, rejects invalid messages and expires old entries', async t => {
  const { request, advance } = await room(t)
  for (const body of [{}, { like: '1' }, { text: '  ' }, { text: 'a\nb' }, { text: 'a'.repeat(161) },
    { text: 0 }, { text: 'test', player: 'spoof' }])
    await request('alice', body, 400)
  await request('alice', { text: 'a'.repeat(160) })
  for (let i = 0; i < 3; i++) await request('alice', { text: 'test' })
  await request('alice', { text: 'spam' }, 429)
  await request('bob', { text: 'hello' })
  for (let i = 0; i < 15; i++) await request('bob', { like: 1 })
  await request('bob', { like: 1 }, 429)
  advance(10000)
  for (let i = 0; i < 36; i++) {
    advance(3000)
    await request('alice', { text: String(i) })
  }
  const { messages } = await request('alice')
  assert.equal(messages.length, 40)
  assert.equal(messages[0].id, 2)
  await request('bob', { like: 1 }, 404)
})
