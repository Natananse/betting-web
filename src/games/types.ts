export type View = Record<string, any>
export type Field = {
  visible?: (options: View) => boolean
  key: string
  label: [string, string]
  type: 'select' | 'range' | 'number' | 'picks' | 'numbers'
  values?: Array<string | number>
  labels?: Array<[string, string]>
  min?: number
  max?: number
  step?: number
  initial: any
}
export type Definition = {
  name: [string, string]
  rules: [string, string]
  rtp: string
  fields: Field[]
  board: (view: View, active: boolean, options: View, t: Translate) => string
  actions?: (view: View, t: Translate) => Array<[string, string]>
}
export type Round = {
  id: string
  game: string
  status: string
  bet: number
  stake: number
  payout: number
  view: View
  options: View
  version: number
  createdAt: number
  serverSeedHash: string
  clientSeed: string
}
// Animated games can keep a scene mounted across updates while sharing the round controller.
export type ScreenState = {
  round: Round | null
  history: Round[]
  rules: View
  options: View
  stake: number
  sound: boolean
  disabled: boolean
  error: string
  showProof: boolean
  clientSeed: string
  commit: View | null
}
export type ScreenGame = {
  fields: Field[]
  tones?: (round: Round) => number[]
  mount: (root: HTMLElement, showDialog: (html: string) => void, signal: AbortSignal) => (data: ScreenState) => void
}
export type Translate = (en: string, am: string) => string
export function esc(v: unknown) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}
