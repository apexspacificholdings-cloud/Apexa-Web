/**
 * Web Audio API synthesizer for luxury acoustic notification chimes.
 * Operates purely in-browser without external MP3/audio file dependencies.
 * Creates an ethereal two-tone crystalline drop sound with gentle natural decay.
 * Includes user-gesture unlock to comply with Chrome/Edge/Safari Autoplay Policy.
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

// Automatically unlock audio on first user touch/pointer interaction
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    try {
      const ctx = getAudioContext()
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
    } catch {}
    window.removeEventListener('click', unlockAudio)
    window.removeEventListener('pointerdown', unlockAudio)
    window.removeEventListener('touchstart', unlockAudio)
    window.removeEventListener('keydown', unlockAudio)
  }

  window.addEventListener('click', unlockAudio, { passive: true, once: true })
  window.addEventListener('pointerdown', unlockAudio, { passive: true, once: true })
  window.addEventListener('touchstart', unlockAudio, { passive: true, once: true })
  window.addEventListener('keydown', unlockAudio, { passive: true, once: true })
}

export function playLuxuryNotificationChime(): void {
  if (typeof window === 'undefined') return

  try {
    const ctx = getAudioContext()
    if (!ctx) return

    const playNotes = () => {
      try {
        const now = ctx.currentTime

        // 1. Primary crystalline sine tone (A5 -> E6 glissando)
        const osc1 = ctx.createOscillator()
        const gain1 = ctx.createGain()

        osc1.type = 'sine'
        osc1.frequency.setValueAtTime(880, now) // A5 (880Hz)
        osc1.frequency.exponentialRampToValueAtTime(1318.51, now + 0.08) // E6 (1318.5Hz)

        gain1.gain.setValueAtTime(0, now)
        gain1.gain.linearRampToValueAtTime(0.20, now + 0.015)
        gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.6)

        osc1.connect(gain1)
        gain1.connect(ctx.destination)

        osc1.start(now)
        osc1.stop(now + 0.6)

        // 2. Warm resonant harmonic undertone (E5)
        const osc2 = ctx.createOscillator()
        const gain2 = ctx.createGain()

        osc2.type = 'triangle'
        osc2.frequency.setValueAtTime(659.25, now + 0.04) // E5 (659Hz)

        gain2.gain.setValueAtTime(0, now + 0.04)
        gain2.gain.linearRampToValueAtTime(0.12, now + 0.07)
        gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.75)

        osc2.connect(gain2)
        gain2.connect(ctx.destination)

        osc2.start(now + 0.04)
        osc2.stop(now + 0.75)
      } catch (innerErr) {
        // fail silently
      }
    }

    if (ctx.state === 'suspended') {
      ctx.resume().then(playNotes).catch(playNotes)
    } else {
      playNotes()
    }
  } catch (err) {
    // Non-critical: fail silently if user browser blocked autoplay audio context
  }
}
