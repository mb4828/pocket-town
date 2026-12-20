import './shift.css'

// Change the order at the darkest point so the next customer arrives at dawn.
export async function changeShift(animate, start) {
  if (!animate) return start()
  const nightfall = document.querySelector('#nightfall')
  nightfall.hidden = false
  const dusk = nightfall.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }],
    { duration: 680, fill: 'forwards' },
  )
  await dusk.finished
  dusk.cancel()
  start()
  await nightfall.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 420,
    easing: 'ease-out',
  }).finished
  nightfall.hidden = true
}
