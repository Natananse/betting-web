export type Game = {
  id: string
  name: string
  am: string
  type: 'instant' | 'table' | 'reels'
  colour: string
  searchTerms?: string[]
}
export const games: Game[] = [
  {
    id: 'skybound',
    name: 'Skybound',
    am: 'ስካይባውንድ',
    type: 'instant',
    colour: '#284ba0',
    searchTerms: ['aviator', 'airplane', 'live crash', 'አቪዬተር', 'አውሮፕላን', 'ክራሽ'],
  },
  {
    id: 'hen-road',
    name: 'Hen Road',
    am: 'የዶሮ መንገድ',
    type: 'instant',
    colour: '#536a37',
    searchTerms: ['chicken road', 'crossing', 'hop'],
  },
  {
    id: 'crash',
    name: 'Highland Flight',
    am: 'የደጋ በረራ',
    type: 'instant',
    colour: '#512c38',
    searchTerms: ['aviator', 'airplane', 'አቪዬተር', 'አውሮፕላን', 'Cosmic Crash', 'ኮስሚክ ክራሽ'],
  },
  { id: 'mines', name: 'Gem Mines', am: 'የእንቁ ማዕድን', type: 'instant', colour: '#105239' },
  { id: 'dice', name: 'Neon Dice', am: 'ኒዮን ዳይስ', type: 'instant', colour: '#602337' },
  { id: 'plinko', name: 'Pixel Plinko', am: 'ፒክስል ፕሊንኮ', type: 'instant', colour: '#592944' },
  {
    id: 'bingo',
    name: 'Bingo',
    am: 'ቢንጎ',
    type: 'instant',
    colour: '#225951',
    searchTerms: ['fast keno', '80 ball', 'live draw', 'ቢንጎ', 'ኬኖ'],
  },
  { id: 'keno', name: 'Orbit Keno', am: 'ኦርቢት ኬኖ', type: 'instant', colour: '#263562' },
  {
    id: 'burning-classics',
    name: 'Burning Classics',
    am: 'በርኒንግ ክላሲክስ',
    type: 'reels',
    colour: '#8d131c',
    searchTerms: ['fruit', 'sevens', 'slots', 'cherries'],
  },
  {
    id: 'buffalo',
    name: 'Buffalo Hold and Win Extreme',
    am: 'ቡፋሎ ሆልድ ኤንድ ዊን ኤክስትሪም',
    type: 'reels',
    colour: '#8b2e0a',
    searchTerms: ['hold & win', 'buffalo bonus', 'jackpot', 'wheel', 'slots', 'ቡፋሎ'],
  },
  { id: 'slots', name: 'Cherry Circuit', am: 'ቼሪ ሰርኪት', type: 'reels', colour: '#541f4f' },
  { id: 'roulette', name: 'Royal Orbit', am: 'ሮያል ሩሌት', type: 'table', colour: '#1d3e3c' },
  { id: 'blackjack', name: 'Midnight Blackjack', am: 'ሚድናይት ብላክጃክ', type: 'table', colour: '#143b37' },
  { id: 'limbo', name: 'Lunar Limbo', am: 'ሉናር ሊምቦ', type: 'instant', colour: '#203255' },
  { id: 'hilo', name: 'High & Low', am: 'ከፍ እና ዝቅ', type: 'table', colour: '#1b4d4b' },
  { id: 'wheel', name: 'Prism Wheel', am: 'ፕሪዝም መንኮራኩር', type: 'instant', colour: '#45265f' },
  { id: 'coinflip', name: 'Star Flip', am: 'ስታር ፍሊፕ', type: 'instant', colour: '#5d392e' },
]
export const byId = (id: string) => games.find((g) => g.id === id)

export const originals = new Set([
  'skybound',
  'hen-road',
  'burning-classics',
  'buffalo',
  'bingo',
  'mines',
  'dice',
  'plinko',
  'crash',
  'limbo',
  'wheel',
  'hilo',
  'coinflip',
])
