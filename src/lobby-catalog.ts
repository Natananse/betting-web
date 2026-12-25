import { games } from './catalog'

export interface LobbyTile {
  id: string
  title: string
  image: string
  categories: string[]
  isNew?: boolean
  /** A playable eat.bet original. Provider previews have no launch route. */
  launchId?: string
  /** A related local game to offer under its own name. */
  localGameId?: string
}

export const lobbyCategories = [
  'hot', 'popular', 'crash-games', 'popular-slots', 'slots', 'keno-and-spin',
  'inout', 'new', 'originals', 'endorphina', 'pragmatic-play', 'foxi', 'playson',
  'booming-games', 'plinko',
]

function preview(id: string, title: string, categories: string[], localGameId?: string): LobbyTile {
  return {
    id, title, categories, localGameId,
    image: `/lobby/games/${id}.webp`,
    isNew: categories.includes('new'),
  }
}

const previews: LobbyTile[] = [
  preview('multi-hot-megawin', 'Multi Hot Megawin', ['hot', 'popular-slots', 'slots', 'originals']),
  preview('multi-hot-strike', 'Multi Hot Strike', ['hot', 'popular', 'popular-slots', 'slots', 'new', 'originals']),
  preview('multi-hot-5-wild-ways', 'Multi Hot 5 : Wild Ways', ['hot', 'popular', 'popular-slots', 'slots']),
  preview('classic-keno', 'Classic Keno', ['hot', 'keno-and-spin'], 'keno'),
  preview('gold-gold-gold', 'Gold Gold Gold', ['hot', 'slots', 'booming-games']),
  preview('fast-keno', 'Fast Keno', ['hot', 'popular', 'keno-and-spin'], 'bingo'),
  preview('multi-hot-keno', 'Multi Hot Keno', ['hot', 'slots']),
  preview('jet-x', 'Jet-X', ['hot', 'popular', 'crash-games'], 'crash'),
  preview('abysnia-fortune', 'Abysnia Fortune', ['hot', 'slots']),
  preview('aztec-gems', 'Aztec Gems', ['hot', 'popular', 'slots', 'pragmatic-play']),
  preview('3-royal-bags', '3 Royal Bags', ['hot', 'new', 'slots']),
  preview('foxy-hot-20', 'Foxy Hot 20', ['hot', 'popular', 'popular-slots', 'slots']),
  preview('mini-roulette', 'Mini Roulette', ['hot', 'popular'], 'roulette'),
  preview('plinko', 'Plinko', ['hot', 'plinko'], 'plinko'),
  preview('gold-gold-gold-5000', 'Gold Gold Gold 5000', ['hot', 'popular', 'slots', 'booming-games']),
  preview('chicken-road-2', 'Chicken Road 2', ['hot', 'popular', 'crash-games', 'inout'], 'hen-road'),
  preview('multi-hot-fruity', 'Multi Hot Fruity', ['hot', 'popular', 'popular-slots', 'slots', 'new', 'originals']),
  preview('fruit-rush', 'Fruit Rush', ['hot', 'popular-slots', 'slots']),
  preview('roulette', 'Roulette', ['hot'], 'roulette'),
  preview('fish-road', 'Fish Road', ['hot', 'popular', 'crash-games', 'inout']),
  preview('chicken-coin-5', 'Chicken Coin 5', ['hot', 'popular', 'popular-slots', 'slots', 'inout', 'new']),
  preview('aviator', 'Aviator', ['popular', 'crash-games'], 'skybound'),
  preview('mines', 'Mines', ['popular', 'crash-games', 'new'], 'mines'),
  preview('jetx-2', 'Jetx 2', ['popular', 'crash-games', 'new'], 'crash'),
  preview('winning-clover-5', 'Winning Clover 5', ['popular', 'popular-slots', 'slots', 'foxi']),
  preview('habesha-fortune-5', 'Habesha Fortune 5', ['popular', 'slots']),
  preview('chicken-coin', 'Chicken Coin', ['popular', 'popular-slots', 'slots', 'new']),
  preview('2021-hit-slot', '2021 Hit Slot', ['popular', 'popular-slots', 'slots', 'endorphina']),
  preview('shining-crown', 'Shining Crown', ['popular', 'popular-slots', 'slots']),
  preview('sizzling-blaze', 'Sizzling Blaze', ['popular', 'popular-slots', 'slots']),
  preview('enkutatash', 'እንቁጣጣሽ', ['popular', 'popular-slots', 'slots', 'new', 'originals']),
  preview('777-hell-streak', '777 Hell Streak', ['popular', 'popular-slots', 'slots', 'new']),
  preview('addis-air', 'Addis Air', ['crash-games'], 'crash'),
  preview('chicken-roast', 'Chicken Roast', ['crash-games', 'inout']),
  preview('aviamasters', 'Aviamasters', ['crash-games']),
  preview('rabbit-road', 'Rabbit Road', ['crash-games', 'inout']),
  preview('high-flyer', 'High Flyer', ['crash-games'], 'crash'),
  preview('sweet-bonanza-1000', 'Sweet Bonanza 1000', ['slots', 'new', 'pragmatic-play']),
  preview('top-hot-5', 'Top Hot 5', ['slots', 'new', 'foxi']),
  preview('gates-of-olympus-1000', 'Gates of Olympus 1000', ['slots', 'new', 'pragmatic-play']),
  preview('2025-hit-slot', '2025 Hit Slot', ['slots', 'new', 'endorphina']),
  preview('crown-of-secret', 'Crown of Secret', ['slots', 'new', 'foxi']),
  preview('flaming-bells-hold-and-win', 'Flaming Bells Hold and Win', ['slots', 'new', 'playson']),
  preview('777-sizzling-wins-5-lines', '777 Sizzling Wins 5 Lines', ['slots', 'new', 'playson']),
  preview('super-keno', 'Super Keno', ['keno-and-spin', 'new'], 'keno'),
  preview('insta-keno', 'Insta Keno', ['keno-and-spin'], 'keno'),
  preview('power-keno', 'Power Keno', ['keno-and-spin'], 'keno'),
  preview('cricket-road', 'Cricket Road', ['inout']),
  preview('chicken-road-gold', 'Chicken Road Gold', ['inout', 'crash-games']),
  preview('chicken-road-vegas', 'Chicken Road Vegas', ['inout', 'crash-games']),
]

const featuredIds = ['skybound', 'hen-road']
const localTiles: LobbyTile[] = games.map(game => {
  const categories = ['originals']
  if (game.id === 'crash') categories.push('crash-games')
  if (featuredIds.includes(game.id)) categories.push('crash-games', 'hot', 'new')
  if (game.id === 'keno' || game.id === 'wheel') categories.push('keno-and-spin')
  if (game.id === 'bingo') categories.push('hot', 'popular', 'keno-and-spin', 'new')
  if (game.id === 'burning-classics' || game.id === 'buffalo') categories.push('hot', 'new', 'popular', 'popular-slots')
  if (game.id === 'plinko') categories.push('plinko')
  if (game.type === 'reels') categories.push('slots')
  return {
    id: `local-${game.id}`, title: game.name, image: `/art/covers/${game.id}.webp`,
    launchId: game.id, categories, isNew: categories.includes('new'),
  }
})

const buffalo = localTiles.find(tile => tile.launchId === 'buffalo')!
const bingo = localTiles.find(tile => tile.launchId === 'bingo')!
const fruit = localTiles.find(tile => tile.launchId === 'burning-classics')!
const featured = featuredIds.map(id => localTiles.find(tile => tile.launchId === id)!)
const headliners = [...featured, fruit, bingo, buffalo]
export const lobbyCatalog: LobbyTile[] = [...headliners, ...previews, ...localTiles.filter(tile => !headliners.includes(tile))]
const byId = new Map(previews.map(tile => [tile.id, tile]))

function getPreview(id: string): LobbyTile {
  const tile = byId.get(id)
  if (!tile) throw new Error(`Unknown lobby preview: ${id}`)
  return tile
}

export const hotRows: LobbyTile[][] = [
  [...headliners, ...['multi-hot-megawin', 'multi-hot-5-wild-ways', 'gold-gold-gold', 'multi-hot-keno', 'abysnia-fortune', '3-royal-bags', 'mini-roulette', 'gold-gold-gold-5000', 'fruit-rush', 'fish-road', 'multi-hot-fruity'].map(getPreview)],
  ['multi-hot-strike', 'classic-keno', 'fast-keno', 'jet-x', 'aztec-gems', 'foxy-hot-20', 'plinko', 'chicken-road-2', 'roulette', 'chicken-coin-5'].map(getPreview),
]

export const popularRows: LobbyTile[][] = [
  ['aviator', 'winning-clover-5', 'chicken-road-2', 'chicken-coin', '2021-hit-slot', 'mines', 'enkutatash'].map(getPreview),
  ['fast-keno', 'foxy-hot-20', 'aztec-gems', 'jet-x', 'gold-gold-gold-5000', 'shining-crown', 'fish-road'].map(getPreview),
  [bingo, fruit, buffalo, ...['jetx-2', 'multi-hot-5-wild-ways', 'habesha-fortune-5', 'sizzling-blaze'].map(getPreview)],
]

export const crashRows: LobbyTile[][] = [
  [...featured, ...['aviator', 'addis-air', 'jetx-2', 'chicken-roast', 'mines', 'aviamasters', 'chicken-road-2', 'rabbit-road', 'fish-road', 'jet-x', 'high-flyer'].map(getPreview)],
]

export interface LobbyWin {
  game: LobbyTile
  image: string
  player: string
  amount: string
  color: string
}

function win(id: string, player: string, amount: string, color: string): LobbyWin {
  return { game: getPreview(id), image: `/lobby/games/wins/${id}.webp`, player, amount, color }
}

// Static sample activity shown while a provider win feed is unavailable.
export const lobbyWins: LobbyWin[] = [
  win('aviator', 'gray-…', '$217', '#1bb7a5'),
  win('classic-keno', 'neura…', '$294', '#f9721c'),
  win('chicken-road-gold', 'crackl…', '$1.1k', '#0eb5d3'),
  win('mines', 'unab…', '$259', '#3d81f6'),
  win('chicken-road-vegas', 'dusky…', '$169', '#a756f7'),
  win('chicken-roast', 'silver-…', '$199', '#eb4a98'),
  win('mines', 'crow…', '$484', '#27c45e'),
  win('cricket-road', 'slend…', '$204', '#e9b211'),
  win('chicken-road-gold', 'pristi…', '$164', '#ee4646'),
  win('rabbit-road', 'speak…', '$111', '#6366f1'),
]
