import { arcadeHeader } from '../arcade-header'
import { t } from '../shell'
import { spinControls, spinGame } from '../spin-game'
import { cabinet, setup } from '../buffalo/machine'
import { history, instructions } from '../buffalo/details'
import '../buffalo/game.css'

function page() {
  return `<main class="game-buffalo">
    ${arcadeHeader()}
    <button class="bf-intro" aria-label="${t('Skip intro', 'መግቢያውን ዝለል')}">
      <span>
        <img src="/art/buffalo/intro.webp" alt="Buffalo Hold and Win Extreme" fetchpriority="high">
        <i aria-hidden="true"></i>
      </span>
    </button>
    <section class="bf-machine" inert>
      <div class="bf-cabinet">
        ${cabinet()}
        <div class="bf-panel">
          <div class="bf-status" role="status" aria-atomic="true">
            <strong>${t('Prize preview', 'የሽልማት ማሳያ')}</strong>
            <span>${t('Spin to collect coins', 'ሳንቲሞችን ለመሰብሰብ ያሽከርክሩ')}</span>
          </div>
          ${spinControls('bf')}
        </div>
      </div>
    </section>
  </main>`
}

export default spinGame({ prefix: 'bf', page, setup, instructions, history })
