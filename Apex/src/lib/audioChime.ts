/**
 * Web Audio API synthesizer for organic raindrop notification chimes.
 * Operates purely in-browser without external MP3/audio file dependencies.
 * Synthesizes a crisp two-stage water-droplet pitch sweep with natural ripple decay,
 * plus persistent user-gesture unlock to comply with Chrome/Edge/Safari Autoplay Policy.
 */

let cachedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!cachedAudioCtx || cachedAudioCtx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (AudioCtx) {
        cachedAudioCtx = new AudioCtx()
      }
    }
    return cachedAudioCtx
  } catch {
    return null
  }
}

// Keep user-gesture unlock listeners attached until AudioContext is running
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    try {
      const ctx = getAudioContext()
      if (!ctx) return
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (ctx.state === 'running') {
            window.removeEventListener('click', unlockAudio)
            window.removeEventListener('pointerdown', unlockAudio)
            window.removeEventListener('touchstart', unlockAudio)
            window.removeEventListener('keydown', unlockAudio)
          }
        }).catch(() => {})
      } else if (ctx.state === 'running') {
        window.removeEventListener('click', unlockAudio)
        window.removeEventListener('pointerdown', unlockAudio)
        window.removeEventListener('touchstart', unlockAudio)
        window.removeEventListener('keydown', unlockAudio)
      }
    } catch {}
  }

  window.addEventListener('click', unlockAudio, { passive: true })
  window.addEventListener('pointerdown', unlockAudio, { passive: true })
  window.addEventListener('touchstart', unlockAudio, { passive: true })
  window.addEventListener('keydown', unlockAudio, { passive: true })
}

function triggerDroplet(
  ctx: AudioContext,
  startTime: number,
  startHz: number,
  endHz: number,
  sweepSec: number,
  decaySec: number,
  peakGain: number
) {
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(startHz, startTime)
  osc.frequency.exponentialRampToValueAtTime(endHz, startTime + sweepSec)

  filter.type = 'bandpass'
  filter.frequency.setValueAtTime((startHz + endHz) * 0.55, startTime)
  filter.Q.setValueAtTime(2.4, startTime)

  gain.gain.setValueAtTime(0.0001, startTime)
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec)

  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)

  osc.start(startTime)
  osc.stop(startTime + decaySec + 0.02)
}

export function playLuxuryNotificationChime(): void {
  if (typeof window === 'undefined') return

  try {
    const ctx = getAudioContext()
    if (!ctx) return

    const playRaindrop = () => {
      try {
        const now = ctx.currentTime
        // Primary water droplet plink (bubble cavity upward pitch sweep)
        triggerDroplet(ctx, now, 520, 1480, 0.055, 0.22, 0.34)
        // Soft secondary ripple droplet 75ms later
        triggerDroplet(ctx, now + 0.075, 760, 1920, 0.05, 0.26, 0.22)
      } catch {
        // fail silently
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().then(playRaindrop).catch(() => {})
    } else {
      playRaindrop()
    }
  } catch {
    // Non-critical: fail silently if browser blocks audio context
  }
}
