import { soundContext } from '../../shared/app.js'

let source, gain, noise

// One shared bed of filtered white noise, with short random crackles.
// Overlapping grills keep the same volume.
export function sizzle(active) {
  const ctx = active && soundContext()
  if (!ctx) {
    if (source) {
      const now = source.context.currentTime
      gain.gain.setTargetAtTime(0, now, 0.015)
      source.stop(now + 0.08)
      source = null
    }
    return
  }
  if (ctx.state === 'suspended' && navigator.userActivation?.isActive)
    ctx.resume()
  if (source) return
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    let crackle = 0
    for (let i = 0; i < samples.length; i++) {
      if (Math.random() < 35 / ctx.sampleRate) crackle = Math.random() * 0.8
      samples[i] = (Math.random() * 2 - 1) * (0.18 + crackle)
      crackle *= 0.992
    }
  }
  source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 4200
  filter.Q.value = 0.65
  gain = ctx.createGain()
  gain.gain.value = 0
  gain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.025)
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
}
