import { brandIcon, icon } from './icons'
import { dictionary, format, state, t } from './shell'
import './arcade-header.css'

export function arcadeHeader() {
  const d = dictionary()
  const sound = t('Sound', 'ድምፅ')
  return `<header class="sb-header">
      <a href="#/lobby" class="sb-back" aria-label="${d.home}">${icon('arrow', 23)}<span>${t('Go Back', 'ተመለስ')}</span></a>
      <a href="#/lobby" class="sb-brand" aria-label="eat.bet">${brandIcon}<span>eat<span class="brand-dot">.</span>bet</span></a>
      ${document.fullscreenEnabled
        ? `<button data-full aria-label="${t('Full screen', 'ሙሉ ማያ')}">${icon('expand', 22)}</button>`
        : ''}
      <button data-sound title="${sound}" aria-label="${sound}"></button>
      <button data-act="lang" aria-label="${d.lang}">${state.lang === 'am' ? 'አማ' : 'EN'}${icon('down', 16)}</button>
      <a href="#/wallet" class="sb-wallet" aria-label="${d.wallet}" title="${d.balance}">
        ${icon('wallet', 20)}<span>${d.coinUnit}</span><strong id="top-balance">${format(state.me!.balance)}</strong>
      </a>
      <button data-act="bonus" aria-label="${d.daily}">${icon('gift', 22)}<span>${d.daily}</span></button>
      <a href="#/account" aria-label="${d.account}">${icon('user', 22)}</a>
    </header>`
}
