import { SOUNDS, SOUND_VOLUME } from "../core/constants.js";
import { getHooks } from "../core/hooks.js";

let audioCtx = null;

/**
 * Play a short Web Audio feedback tone (or registered local audio sample)
 * when UI sound is enabled and not muted by host/local hooks.
 */
export function blip(name, volume = SOUND_VOLUME, doc = typeof document !== "undefined" ? document : null) {
  const spec = SOUNDS[name];
  if (!spec) return;
  try {
    if (getHooks().shouldMuteSound?.()) return;
  } catch { /* ignore */ }
  try {
    if (doc && typeof doc.hasFocus === "function" && !doc.hasFocus()) return;
    const AC = typeof window !== "undefined" ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return;
    audioCtx ||= new AC();
    if (audioCtx.state === "suspended") audioCtx.resume?.().catch?.(() => {});
    if (getHooks().soundSamplePlayer?.(name, audioCtx)) return;
    let tNow = audioCtx.currentTime;
    const vol = volume * (spec.vol ?? 1);
    for (const [freq, len] of spec.notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(freq, tNow);
      gain.gain.setValueAtTime(0.0001, tNow);
      gain.gain.linearRampToValueAtTime(vol, tNow + (spec.attack ?? 0.012));
      gain.gain.exponentialRampToValueAtTime(0.0001, tNow + len);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(tNow);
      osc.stop(tNow + len + 0.02);
      tNow += len * 0.85;
    }
  } catch { /* no audio device */ }
}
