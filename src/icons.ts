const paths: Record<string, string> = {
  audio: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  history: '<path d="M3 4v5h5M3.5 9a9 9 0 1 1 0 6M12 7v5l3 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  pad: '<path d="M7.7 6h8.6a4 4 0 0 1 4 3.4l1 7a2.4 2.4 0 0 1-4 2.1l-3-2.5H9.7l-3 2.5a2.4 2.4 0 0 1-4-2.1l1-7A4 4 0 0 1 7.7 6Z"/><path d="M7 11h4m-2-2v4m7-3h.01m2 3h.01"/>',
  heart:
    '<path d="M20.8 4.8a5.3 5.3 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5v6l4 2.5"/>',
  trophy:
    '<path d="M8 3h8v6a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-5 3h10m-8-1 1.5-2h3l1.5 2"/>',
  shield:
    '<path d="M12 2 4 5v6c0 5 3.5 8.4 8 11 4.5-2.6 8-6 8-11V5l-8-3Z"/><path d="m8.5 11.7 2.2 2.2 4.8-5"/>',
  wallet:
    '<path d="M4 6.5 17 3v4m3 5V8a1 1 0 0 0-1-1H5a2 2 0 0 1 0-4m-2 3v12a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M12 2v4m-3-4h6m-3 8v4l3 2m2-9 2-2"/>',
  search: '<circle cx="10.7" cy="10.7" r="6.6"/><path d="m16 16 4 4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.1" ry="9"/><path d="M3 12h18"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  play: '<path d="m7 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
  gift: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v7h14v-7m-7-4v11m0-11S5 10 6 5c1-4 6 0 6 4Zm0 0s7 1 6-4c-1-4-6 0-6 4Z"/>',
  gem: '<path d="M3 8.5 7 4h10l4 4.5-9 12L3 8.5Zm0 0h18M9 4l-2 4.5 5 12 5-12L15 4"/>',
  star: '<path d="m12 2 2.7 6.5L22 9l-5.5 4.7 1.7 7.3L12 17l-6.2 4 1.7-7.3L2 9l7.3-.5L12 2Z"/>',
  bolt: '<path d="m14 2-10 12h7l-1 8 10-13h-7l1-7Z"/>',
  cards:
    '<rect x="7" y="5" width="13" height="16" rx="2"/><path d="M5 16 2 4l11-2m.5 8 2 3-2 3-2-3 2-3Z"/>',
  reels:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14m6-14v14M5.5 11h1M11.5 13h1m5-2h1"/>',
  flame:
    '<path d="M12 2c1 5 7 7.8 7 13a7 7 0 1 1-14 0c0-3 1.6-5.3 4-8 .4 3 .8 4.4 2 5 .7-2.6 2.2-5 1-10Z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  settings:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  hash: '<path d="m9 3-3 18M17 3l-3 18M3 9h18M2 16h18"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01m4 4h.01m4 4h.01"/>',
}
export function icon(name: string, size = 18) {
  return (
    '<svg class="ico" aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || '') +
    '</svg>'
  )
}
export const brandIcon =
  '<svg class="brand-icon" aria-hidden="true" width="34" height="32" viewBox="0 0 34 32"><path fill="#62e9ba" d="M8 3h18v3h4v4h3v13h-3v4h-7v-4H11v4H4v-4H1V10h3V6h4z"/><path fill="#11251f" d="M8 10h4v3h3v4h-3v3H8v-3H5v-4h3zm14 1h4v4h-4zm4 5h4v4h-4z"/></svg>'
export const coin =
  '<svg class="coin-icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#e3a123"/><circle cx="11" cy="11" r="9" fill="#ffd46a" stroke="#ffea91" stroke-width="1.5"/><circle cx="11" cy="11" r="6.4" fill="#e8a32c"/><path d="m11 5.5 1.6 3.7 3.9.5-3 2.6.8 3.8-3.3-2-3.3 2 .8-3.8-3-2.6 3.9-.5Z" fill="#ffdc77"/></svg>'
