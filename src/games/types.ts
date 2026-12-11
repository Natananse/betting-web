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
export type Translate = (en: string, am: string) => string
export function esc(v: unknown) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}
