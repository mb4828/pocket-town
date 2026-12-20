import { Check, Play, Star, Users, BrushCleaning, Clock } from 'lucide'
import { icon, read, save, beep } from '../../shared/app.js'
import './style.css'

const $ = (selector) => document.querySelector(selector)
const movies = ['Star Run', 'Dino Isle', 'Boo Manor', 'Pirate Paws']
const capacity = 3
const batch = 4
const runtime = 12000
const cleanTime = 3000
const popTime = 1800
const key = 'plex-v1'
const art = import.meta.env.BASE_URL + 'art/'
const state = read(key) ?? {
  rooms: movies.map(() => ({ seats: 0, ends: 0 })),
  guests: 0,
  shows: 0,
  score: 0,
  stock: 0,
  popping: 0,
  guest: null,
}
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches
const rooms = state.rooms.map((room, i) => {
  const door = document.createElement('button')
  door.className = 'door'
  door.innerHTML = `<span class="poster"><img alt="" src="${art}plex/movie${i}.webp"><strong>${movies[i]}</strong></span>
    <span class="number">${i + 1}</span><span class="status"></span>`
  door.onclick = () => {
    if (room.seats !== capacity || room.ends > Date.now() || room.cleanUntil)
      return
    if (room.ends) {
      room.cleanUntil = Date.now() + cleanTime
      scheduleCleanup(room)
    } else {
      state.shows++
      room.ends = Date.now() + runtime
      beep(330)
      beep(494, 0.12, 0.1)
      beep(660, 0.2, 0.2)
    }
    update()
  }
  $('#screens').append(door)
  return door
})

function scheduleCleanup(room) {
  setTimeout(
    () => {
      room.cleanUntil = room.ends = room.seats = 0
      state.score += 25
      beep(760)
      beep(1100, 0.15, 0.09)
      if (!state.guest && !walking) arrive()
      update()
    },
    Math.max(0, room.cleanUntil - Date.now()),
  )
}

function refreshDoors() {
  const now = Date.now()
  state.rooms.forEach(({ seats, ends, cleanUntil }, i) => {
    const door = rooms[i]
    const left = Math.ceil((ends - now) / 1000)
    const phase = cleanUntil
      ? 'cleaning'
      : left > 0
        ? 'playing'
        : ends
          ? 'clean'
          : seats === capacity
            ? 'start'
            : 'open'
    const label = {
      cleaning: Math.max(1, Math.ceil((cleanUntil - now) / 1000)) + 's',
      playing: left + 's',
      clean: 'Clean',
      start: 'Start',
      open: seats + ' / ' + capacity,
    }[phase]
    if (door.dataset.label === label) return
    if (door.dataset.phase === 'playing' && phase === 'clean') {
      beep(880, 0.16)
      if (!state.guest && !walking) showWaitMessage()
    }
    door.dataset.phase = phase
    door.dataset.label = label
    door.disabled = phase !== 'start' && phase !== 'clean'
    door.setAttribute(
      'aria-label',
      `Theater ${i + 1}, ${movies[i]}, ${phase === 'playing' || phase === 'cleaning' ? phase + ' ' : ''}${label}`,
    )
    const symbol = {
      playing: Clock,
      cleaning: BrushCleaning,
      clean: BrushCleaning,
      start: Play,
      open: Users,
    }[phase]
    door.querySelector('.status').innerHTML = icon(symbol, 18) + label
  })
}

const customer = $('#customer')
const request = $('#request')
const machine = $('#machine')
let walking = false
function arrive() {
  const available = movies
    .map((_, i) => i)
    .filter((i) => state.rooms[i].seats < capacity)
  if (!available.length) return
  const room = available[Math.floor(Math.random() * available.length)]
  state.guest = {
    room,
    wants: !state.guests || Math.random() < 0.55,
    served: false,
    taken: false,
  }
  showGuest()
}
function showGuest() {
  const guest = state.guest
  customer.hidden = !guest
  if (!guest) return
  customer.src = art + 'residents/c' + ((state.guests % 10) + 1) + '.webp'
  if (motion())
    customer.animate(
      [{ transform: 'translateX(-230%)' }, { transform: 'translateX(0)' }],
      { duration: 430, easing: 'ease-out' },
    )
  const i = guest.room
  request.innerHTML = `<button id="ticket"><img src="${art}plex/movie${i}.webp" alt="">
    <span><small>Theater ${i + 1}</small><strong>${movies[i]}</strong></span>
    <span class="stub"></span></button>
    <span id="snack"><img src="${import.meta.env.BASE_URL}popcorn.svg" alt="">Popcorn, please!</span>`
  $('#ticket').onclick = () => {
    if (walking || guest.taken) return
    guest.taken = true
    beep(630)
    checkIn()
  }
}
function checkIn() {
  const guest = state.guest
  if (!guest.taken || (guest.wants && !guest.served)) return update()
  walking = true
  request.hidden = true
  state.rooms[guest.room].seats++
  state.guests++
  state.score += 10
  state.guest = null
  update()
  // Finish the entrance first if the ticket was taken mid-slide.
  for (const animation of customer.getAnimations()) animation.finish()
  const here = customer.getBoundingClientRect()
  const target = rooms[guest.room].getBoundingClientRect()
  const dx = target.x + target.width / 2 - here.x - here.width / 2
  const dy = target.bottom - target.height * 0.27 - here.y - here.height / 2
  function finish() {
    walking = false
    customer.hidden = true
    arrive()
    update()
  }
  if (!motion()) return finish()
  const door = rooms[guest.room]
  door.classList.add('admitting')
  customer.animate(
    [
      { transform: 'translate(0,0) scale(1)' },
      {
        transform: `translate(${dx}px,${dy}px) scale(.34)`,
        opacity: 1,
        offset: 0.8,
      },
      { transform: `translate(${dx}px,${dy}px) scale(.15)`, opacity: 0 },
    ],
    { duration: 620, easing: 'ease-in-out' },
  ).onfinish = () => {
    door.classList.remove('admitting')
    finish()
  }
}

machine.onclick = () => {
  if (state.popping) return
  if (!state.stock) {
    state.popping = Date.now() + popTime
    for (let i = 0; i < 9; i++) beep(320 + Math.random() * 380, 0.045, i * 0.17)
    update()
  } else if (state.guest?.wants && !state.guest.served) {
    state.stock--
    state.guest.served = true
    state.score += 5
    beep(810)
    checkIn()
  }
}
function showWaitMessage() {
  request.textContent = state.rooms.some(
    (r) => !r.cleanUntil && r.ends && r.ends <= Date.now(),
  )
    ? 'Clean a theater to let guests in.'
    : state.rooms.some((r) => !r.ends)
      ? 'Full house! Start a movie.'
      : state.rooms.some((r) => r.cleanUntil)
        ? 'Cleaning in progress…'
        : 'All movies playing!'
}
function update() {
  save(key, state)
  refreshDoors()
  $('#stats').innerHTML =
    `${state.guests} guest${state.guests === 1 ? '' : 's'} <span>${state.shows} show${state.shows === 1 ? '' : 's'}</span><b>${icon(Star, 18)} ${state.score} pts</b>`
  const guest = state.guest
  const hungry = guest?.wants && !guest.served
  machine.disabled = !!state.popping || (!!state.stock && !hungry)
  if (state.popping && !machine.classList.contains('popping')) {
    machine.style.setProperty(
      '--pop-duration',
      Math.max(0, state.popping - Date.now()) + 'ms',
    )
  }
  machine.classList.toggle('popping', !!state.popping)
  $('#corn').style.height = (state.stock / batch) * 80 + '%'
  $('#stock').textContent = state.stock + ' / ' + batch
  $('#action').textContent = state.popping
    ? 'Popping…'
    : !state.stock
      ? 'Make popcorn'
      : hungry
        ? 'Serve'
        : 'Ready'
  request.hidden = walking
  if (walking) return
  if (!guest) {
    showWaitMessage()
    return
  }
  $('#ticket').disabled = guest.taken
  $('.stub').innerHTML = guest.taken ? icon(Check, 22) + 'Taken' : 'Take ticket'
  $('#snack').hidden = !hungry
}
$('#help').onclick = () => $('dialog').showModal()
for (const room of state.rooms) if (room.cleanUntil) scheduleCleanup(room)
if (state.guest) showGuest()
else arrive()
update()
setInterval(() => {
  if (state.popping && Date.now() >= state.popping) {
    state.stock = batch
    state.popping = 0
    update()
  } else refreshDoors()
}, 200)
