import { changeShift } from '../../shared/shift.js'
import { icon, read, save, beep } from '../../shared/app.js'
import { ArrowRight, Check, Star } from 'lucide'
import { bases, meats, toppings, names, fillBowl } from './food.js'
import { draggableFood } from './drag.js'
import { sizzle } from './sizzle.js'
import './style.css'

const $ = (s) => document.querySelector(s)
const key = 'eats-v1'
const shiftLength = 5
const sideMs = 1800
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function order(shift = 1, index = 0, score = 0, perfect = 0) {
  const choices = [...toppings]
  const request = [pick(bases), pick(meats)]
  const count = Math.min(6, 3 + Math.floor(index / 2) + shift - 1)
  while (request.length < count) {
    const topping = pick(choices)
    request.push(topping)
    choices.splice(choices.indexOf(topping), 1)
  }
  return {
    menuVersion: 2,
    shift,
    index,
    score,
    perfect,
    request,
    bowl: [],
    misses: 0,
    served: false,
  }
}

let state = read(key) || order()
// Old tickets used beans as a base and lettuce as a topping. Translate both
// the ticket and the player's selections so a matching bowl stays correct.
if (!state.menuVersion) {
  const replacements = {
    Beans: 'Lettuce',
    Lettuce: 'Beans',
    Onion: 'Sour cream',
  }
  for (const list of ['request', 'bowl']) {
    state[list] = state[list].map((name) => replacements[name] ?? name)
  }
  state.menuVersion = 2
}
// Keep a single-grill save playable after upgrading.
state.grills ??= [state.grill ?? null, null, null, null]
delete state.grill
const bowlTarget = (drop) => ({ element: $('#bowl'), drop })
const buttons = new Map()
const sprites = new Map()
const drawBowl = () => fillBowl($('#bowl'), state.bowl, sprites)
for (const name of names) {
  const button = document.createElement('button')
  button.setAttribute('aria-label', name)
  const file = name.toLowerCase().replace(' ', '-') + '.webp'
  const art = import.meta.env.BASE_URL + 'art/eats/'
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.onload = () => {
    if (state.bowl.includes(name)) drawBowl()
  }
  image.src = art + file
  sprites.set(name, image)
  const pan = document.createElement('span')
  pan.className = 'pan'
  pan.style.setProperty('--food', `url("${art}bins/${file}")`)
  const label = document.createElement('span')
  label.className = 'bin-label'
  label.textContent = name
  button.append(pan, label)
  const isMeat = meats.includes(name)
  draggableFood(button, () => {
    if (state.served) return
    const targets = isMeat
      ? slots.flatMap(({ element }, i) =>
          state.grills[i] ? [] : [{ element, drop: () => startGrill(i, name) }],
        )
      : [bowlTarget(() => addToBowl(name))]
    return { image, targets }
  })
  button.onclick = () => {
    if (isMeat) startGrill(state.grills.indexOf(null), name)
    else addToBowl(name)
  }
  $('#ingredients').append(button)
  buttons.set(name, button)
}

function addToBowl(name) {
  if (state.served || state.bowl.includes(name)) return
  if (bases.includes(name)) {
    if (state.bowl.some((item) => bases.includes(item))) {
      return render('Use Reset to change the base.')
    }
    state.bowl.unshift(name)
  } else state.bowl.push(name)
  if (!meats.includes(name)) beep(420 + state.bowl.length * 65)
  render()
  $('#bowl').classList.add('pop')
}

function startGrill(i, name) {
  if (state.served || state.grills[i]) return
  if (i < 0) return render('Grill full. Use × to free a spot.')
  state.grills[i] = { name, side: 1, readyAt: Date.now() + sideMs }
  render()
}

function cook(i) {
  const portion = state.grills[i]
  if (!portion || Date.now() < portion.readyAt) return
  if (portion.side === 1) {
    portion.side = 2
    portion.readyAt = Date.now() + sideMs
    render()
  } else if (!state.served && !state.bowl.includes(portion.name)) {
    state.grills[i] = null
    addToBowl(portion.name)
  }
}

const slots = state.grills.map((_, i) => {
  const element = document.createElement('div')
  element.className = 'slot'
  element.innerHTML = `<button class="grate">
    <img alt="" draggable="false" hidden><span></span>
    <progress max="1" aria-hidden="true" hidden></progress>
    <b hidden></b>
  </button><button class="discard" hidden>×</button>`
  const action = element.querySelector('.grate')
  const discard = element.querySelector('.discard')
  const image = element.querySelector('img')
  const progress = element.querySelector('progress')
  const label = element.querySelector('b')
  action.onclick = () => cook(i)
  discard.onclick = () => {
    state.grills[i] = null
    render()
  }
  draggableFood(action, () => {
    const portion = state.grills[i]
    if (!portion || Date.now() < portion.readyAt) return
    // A drag before flipping should never count as a tap to flip.
    if (portion.side === 1) return { image, targets: [] }
    if (state.served) return
    return {
      image,
      targets: [
        bowlTarget(() => {
          if (state.grills[i] === portion) cook(i)
        }),
      ],
    }
  })
  $('#grill').append(element)
  return { element, action, discard, image, progress, label }
})

// Each portion has its own deadline. Only update the meters between actions.
let grillTimer
function renderGrills() {
  clearTimeout(grillTimer)
  slots.forEach(({ element, action, discard, image, progress, label }, i) => {
    const portion = state.grills[i]
    const cooking = portion && portion.readyAt > Date.now()
    const flip = portion?.side === 1
    element.classList.toggle('cooking', !!cooking)
    image.hidden = discard.hidden = !portion
    progress.hidden = !cooking
    label.hidden = !portion || cooking
    action.disabled =
      !portion ||
      cooking ||
      (!flip && (state.served || state.bowl.includes(portion.name)))
    if (!portion) {
      action.setAttribute('aria-label', 'Empty grill ' + (i + 1))
      return
    }
    const { name, side } = portion
    image.src = sprites.get(name).src
    image.classList.toggle('flipped', !flip)
    discard.setAttribute('aria-label', `Discard ${name} from grill ${i + 1}`)
    label.textContent = flip ? 'Flip' : action.disabled ? 'Ready' : 'Add'
    const status = cooking ? 'Cooking side ' + side : label.textContent
    action.setAttribute('aria-label', `${status} · ${name} · Grill ${i + 1}`)
  })
  syncSizzle()
  updateMeters()
}
function syncSizzle() {
  sizzle(
    !document.hidden &&
      state.grills.some((portion) => portion?.readyAt > Date.now()),
  )
}
$('#sound').addEventListener('click', syncSizzle)
document.addEventListener('visibilitychange', renderGrills)
window.addEventListener('pointerdown', syncSizzle, { once: true })
function updateMeters() {
  let delay = Infinity
  slots.forEach(({ progress }, i) => {
    if (progress.hidden) return
    const left = state.grills[i].readyAt - Date.now()
    progress.value = 1 - left / sideMs
    delay = Math.min(delay, left)
  })
  if (delay <= 0) {
    renderGrills()
  } else if (delay !== Infinity)
    grillTimer = setTimeout(updateMeters, Math.min(delay, 50))
}

function render(message = '') {
  save(key, state)
  const { shift, index, score, perfect, request, bowl, served, misses } = state
  const done = served && index === shiftLength - 1
  $('#stats').innerHTML =
    `Shift ${shift} <span>Order ${index + 1} / ${shiftLength}</span> <b>${icon(Star, 18)} ${score} pts</b>`
  const customer = $('#customer')
  const portrait = `${import.meta.env.BASE_URL}art/residents/c${(((shift - 1) * shiftLength + index) % 10) + 1}.webp`
  if (customer.getAttribute('src') !== portrait) {
    customer.src = portrait
    if (!reducedMotion.matches) {
      customer.animate(
        [{ transform: 'translateX(-50vw)' }, { transform: 'none' }],
        { duration: 560, easing: 'ease-in-out' },
      )
    }
  }
  $('#ticket').innerHTML = served
    ? done
      ? `<strong>Shift complete!</strong>${score} points<br>${perfect} / 5 perfect bowls`
      : `<strong>${misses ? 'Thanks!' : 'Perfect!'}</strong>+${points()} points`
    : `<strong>One bowl, please!</strong>${request
        .map(
          (name) =>
            `<div class="order-item">${bowl.includes(name) ? icon(Check, 16) : '<i></i>'}${name}</div>`,
        )
        .join('')}`
  drawBowl()
  renderGrills()
  for (const [name, button] of buttons) {
    button.setAttribute('aria-pressed', bowl.includes(name))
    button.disabled = served
  }
  $('#reset').hidden = served
  $('#reset').disabled = !bowl.length
  $('#serve').disabled =
    leaving ||
    (!served &&
      (!bowl.some((name) => bases.includes(name)) ||
        (!bowl.some((name) => meats.includes(name)) &&
          state.grills.some(
            (portion) => portion && request.includes(portion.name),
          ))))
  $('#serve').innerHTML =
    (done ? 'Next shift' : served ? 'Next customer' : 'Serve') +
    icon(ArrowRight, 20)
  $('#message').textContent = message
  $('#message').classList.toggle('error', !!message)
}

function points() {
  return Math.max(20, 100 - 20 * state.misses)
}

$('#bowl').onanimationend = () => $('#bowl').classList.remove('pop')
$('#reset').onclick = () => {
  state.bowl = []
  beep(250)
  render()
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let leaving = false
$('#serve').onclick = async () => {
  if (leaving) return
  const { shift, index, score, perfect, request, bowl, served } = state
  if (served) {
    const animate = !reducedMotion.matches
    const customer = $('#customer')
    if (animate) {
      leaving = true
      $('#serve').disabled = true
      $('#ticket').style.visibility = 'hidden'
      await customer.animate(
        [
          { transform: getComputedStyle(customer).transform },
          { transform: `translateX(${$('.guest').clientWidth}px)` },
        ],
        { duration: 500, easing: 'ease-in-out' },
      ).finished
      customer.hidden = true
    }
    const newShift = index === shiftLength - 1
    await changeShift(newShift && animate, () => {
      const grills = newShift ? state.grills.map(() => null) : state.grills
      state = newShift
        ? order(shift + 1)
        : order(shift, index + 1, score, perfect)
      state.grills = grills
      customer.hidden = false
      $('#ticket').style.visibility = ''
      leaving = false
      render()
      buttons.get(names[0]).focus({ preventScroll: true })
    })
    return
  }
  const missing = request.filter((name) => !bowl.includes(name))
  const extra = bowl.filter((name) => !request.includes(name))
  if (missing.length || extra.length) {
    state.misses++
    beep(160, 0.22)
    render(
      extra.length
        ? 'Use Reset and leave out ' + extra.join(', ') + '.'
        : 'Add ' + missing.join(', '),
    )
    return
  }
  state.served = true
  state.score += points()
  if (!state.misses) state.perfect++
  beep(660, 0.2)
  beep(990, 0.25, 0.1)
  render()
}
$('#help').onclick = () => $('dialog').showModal()
render()
