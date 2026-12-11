import { esc } from './types'
import type { Definition, Translate, View } from './types'
import './boards.css'

const suits: Record<string, [string, string, string]> = {
  spades: ['♠', 'spades', 'ስፔድ'],
  hearts: ['♥', 'hearts', 'ልብ'],
  diamonds: ['♦', 'diamonds', 'አልማዝ'],
  clubs: ['♣', 'clubs', 'ክለብ'],
}
const back = '<span class="gb-card back" aria-hidden="true">✦</span>'
function card(c: View, t: Translate) {
  const [shape, en, am] = suits[c.suit] ?? suits.spades
  return `<span class="gb-card ${c.suit === 'hearts' || c.suit === 'diamonds' ? 'red' : ''}" role="img" aria-label="${esc(c.rank)} ${t(en, am)}"><b>${esc(c.rank)}</b><i class="gb-suit">${shape}</i><b class="gb-reverse">${esc(c.rank)}</b></span>`
}
const outcomes: Record<string, [string, string]> = {
  win: ['Win', 'ድል'],
  loss: ['Loss', 'ሽንፈት'],
  bust: ['Bust', 'ከ21 አለፈ'],
  push: ['Push · stake returned', 'እኩል · መጠኑ ተመልሷል'],
  blackjack: ['Blackjack · 3:2', 'ብላክጃክ · 3:2'],
}
const moves: Record<string, [string, string]> = {
  hit: ['Hit', 'ካርድ ውሰድ'],
  stand: ['Stand', 'ቁም'],
  double: ['Double stake', 'መጠኑን እጥፍ አድርግ'],
  split: ['Split hand', 'ካርዶቹን ክፈል'],
}
const game: Definition = {
  name: ['Blackjack', 'ብላክጃክ'],
  rtp: '99.49%',
  fields: [],
  rules: [
    'Use an even stake. A natural blackjack pays 3:2. Dealer stands on soft 17 and checks for blackjack. Cards are drawn with replacement. Double on two cards or split once. Split aces receive one more card. RTP assumes basic strategy.',
    'ሙሉ የሁለት ብዜት ይጫወቱ። የመጀመሪያ ብላክጃክ 3:2 ይከፍላል። አከፋፋዩ በሶፍት 17 ይቆማል። ካርዶች በተተኪነት ይሳባሉ። በሁለት ካርዶች ውርርዱን እጥፍ ማድረግ ወይም አንዴ መክፈል ይቻላል። የተከፈሉ ኤሶች አንድ ተጨማሪ ካርድ ያገኛሉ። RTP መሠረታዊ ስልትን ይጠቀማል።',
  ],
  board(v, active, _o, t) {
    const dealer: View[] = v.dealer ?? [],
      hands: View[] = v.hands ?? [{ cards: [] }]
    const shown = dealer.length
      ? dealer.map((c) => card(c, t)).join('') + (active ? back : '')
      : back + back
    return `<div class="gb-panel"><div class="gb-felt-hands"><div class="gb-hand"><div class="gb-hand-label">${t('Dealer', 'አከፋፋይ')} <b>${v.dealerTotal ?? '—'}</b></div><div class="gb-cards">${shown}</div></div><div class="gb-player-hands">${hands
      .map((h, i) => {
        const result = outcomes[h.outcome]
        return `<div class="gb-hand ${active && v.active === i ? 'active' : ''}"><div class="gb-hand-label">${t('Your hand', 'የእርስዎ ካርዶች')} ${hands.length > 1 ? i + 1 : ''} <b>${Number.isFinite(h.total) ? h.total : '—'}</b></div><div class="gb-cards">${h.cards.length ? h.cards.map((c: View) => card(c, t)).join('') : back + back}</div>${result ? `<span class="gb-outcome">${t(...result)} · ${Number(h.payout)} ◈</span>` : ''}</div>`
      })
      .join('')}</div></div></div>`
  },
  actions(v, t) {
    return (v.actions ?? [])
      .filter((a: string) => Object.hasOwn(moves, a))
      .map((a: string) => [a, t(...moves[a])])
  },
}
export default game
