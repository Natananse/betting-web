import { arcadeHeader } from '../arcade-header'
import { format, t } from '../shell'
import { spinControls, spinGame } from '../spin-game'
import { art, cabinet, createReels, type Result } from '../burning-classics/reels'
import { history, instructions } from '../burning-classics/details'
import '../burning-classics/game.css'

function page() {
  return `<main class="game-burning-classics">
    ${arcadeHeader()}
    <button class="bc-intro" aria-label="${t('Skip intro', 'መግቢያውን ዝለል')}">
      <img src="${art}intro.png" alt="Burning Classics" fetchpriority="high">
    </button>
    <section class="bc-machine" inert>
      <h1><img src="${art}title.webp" alt="Burning Classics"></h1>
      ${cabinet()}
      <div class="bc-message" role="status"></div>
      ${spinControls('bc')}
    </section>
  </main>`
}

export default spinGame({
  prefix: 'bc',
  page,
  instructions,
  history,
  setup(root) {
    const message = root.querySelector<HTMLElement>('.bc-message')!
    const reels = createReels(root)
    message.textContent = t('3 bells award 8 free spins', '3 ደወሎች 8 ነጻ ዙሮችን ይሰጣሉ')
    return {
      skip: reels.skip,
      setSound: reels.setSound,
      async play(round, rules) {
        const result = round.view as Result
        const total = result.bonusSpins.length
        const lines = result.lines.length
        try {
          await reels.play(result, rules.paylines, (index, landed) => {
            if (!index) {
              message.textContent = landed
                ? t('8 free spins awarded', '8 ነጻ ዙሮች አግኝተዋል')
                : t('Spinning…', 'በመዞር ላይ…')
              return
            }
            const title = `${t('Free spin', 'ነጻ ዙር')} ${index} / ${total}`
            message.textContent = landed ? `${title} · ${format(result.bonusSpins[index - 1].multiplier)}×` : title
          })
        } finally {
          const summary = total
            ? `${total} ${t('free spins', 'ነጻ ዙሮች')}`
            : lines === 1 ? t('1 winning line', '1 አሸናፊ መስመር') : `${lines} ${t('winning lines', 'አሸናፊ መስመሮች')}`
          message.textContent = lines || total ? `${summary} · ${format(result.multiplier)}×` : t('No winning lines', 'አሸናፊ መስመር የለም')
        }
      },
    }
  },
})
