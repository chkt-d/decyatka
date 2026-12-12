let context: AudioContext | undefined

export function play(notes: number[]) {
  try {
    context ??= new AudioContext()
    const ctx = context
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = hz
      const start = ctx.currentTime + i * 0.065
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.065, start + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.22)
    })
  } catch { /* Audio may be unavailable in a restricted web view. */ }
}
