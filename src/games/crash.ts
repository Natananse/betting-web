import type { Definition } from './types'
import './boards.css'

const game: Definition = {
  name: ['Crash', 'ክራሽ'],
  rtp: '99%',
  rules: [
    'Collect before the flight ends. Set an automatic target or leave it blank for manual play. The flight caps at 1,000×.',
    'በረራው ሳያልቅ ይሰብስቡ። የራስ-ሰር መሰብሰቢያ ይምረጡ ወይም ባዶ ያስቀሩ። ከፍተኛው 1,000× ነው።',
  ],
  fields: [
    {
      key: 'autoCashout',
      label: ['Auto cash-out (optional)', 'ራስ-ሰር መሰብሰቢያ (አማራጭ)'],
      type: 'number',
      min: 1.01,
      max: 1000,
      step: 0.01,
      initial: 2,
    },
  ],
  board(v, active, options, t) {
    const multiplier = Number(v.multiplier ?? 1)
    const auto = v.startedAt === undefined ? options.autoCashout : v.autoCashout
    const collected = v.cashout > 0
    const ended = v.cashout === 0
    const state = active ? 'airborne' : ended ? 'ended' : collected ? 'collected' : 'ready'
    const labels = {
      ready: t('Ready for takeoff', 'ለበረራ ዝግጁ'),
      airborne: t('In flight', 'በበረራ ላይ'),
      ended: t('Flight ended', 'በረራው አለቀ'),
      collected: auto === v.cashout ? t('Auto-collected', 'በራስ-ሰር ተሰበሰበ') : t('Collected', 'ተሰበሰበ'),
    }
    // The airplane follows only the last multiplier confirmed by the server.
    const climb = 1 - 1 / Math.sqrt(Math.max(1, multiplier))
    const position = state === 'ready' ? '--plane-x:45%;--plane-y:54%' :
      `--plane-x:${(19 + 34 * climb).toFixed(2)}%;--plane-y:${(74 - 43 * climb).toFixed(2)}%`
    const target = Number(auto)
    const progress = target > 1 ? Math.max(0, Math.min(1, Math.log(multiplier) / Math.log(target))) : 0
    const targetLabel = target > 1 ? target.toFixed(2) + '×' : t('Manual', 'በእጅ')
    const crashLabel = v.bust !== undefined ? Number(v.bust).toFixed(2) + '×' : '—'

    return `<div class="hf-board" data-flight-state="${state}" style="${position}">
      <div class="hf-sky">
        <div class="hf-sprite" aria-hidden="true"><img src="/art/highland-flight-plane.webp" alt="" width="740" height="251" draggable="false"></div>
        <div class="hf-readout"><span class="hf-status"><i aria-hidden="true"></i>${labels[state]}</span>
          <strong class="gb-mult" aria-label="${t('Flight multiplier', 'የበረራ ብዜት')} ${multiplier.toFixed(2)}">${multiplier.toFixed(2)}<small>×</small></strong>
        </div>
      </div>
      <div class="hf-instruments"><div><span>${t('Auto target', 'ራስ-ሰር ግብ')}</span><b>${targetLabel}</b></div>
        <div><span>${t('Crash point', 'በረራው የሚቆምበት')}</span><b>${crashLabel}</b></div>
      </div>
      ${target > 1 ? `<div class="hf-target" aria-hidden="true"><i style="width:${(progress * 100).toFixed(2)}%"></i></div>` : ''}
    </div>`
  },
  actions(_v, t) {
    return [['cashout', t('Collect now', 'አሁን ውሰድ')]]
  },
}
export default game
