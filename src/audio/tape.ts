import { audio } from "./context";

/** Music made for one film. It keeps the film's time, so where a phone wants a tap before any
 *  sound, it comes in at the right place on that tap. Until then the film is silent. */
export function tapeOf(url: string, volume: number, options: { loop?: boolean; fadeIn?: number } = {}) {
  const a = audio();
  if (!a) return null;
  const gain = a.createGain();
  gain.gain.value = options.fadeIn ? 0 : Math.max(0, volume);
  gain.connect(a.destination);
  let piece: AudioBuffer | null = null, source: AudioBufferSourceNode | null = null;
  /** How far the film was at its last stop, and when it went on, in milliseconds. */
  let at = 0, since: number | null = null, fading = false, ended = false, entered = false;
  const sound = () => {
    if (ended || since === null || source || !piece || a.state !== "running") return;
    const elapsed = (at + performance.now() - since) / 1000;
    const from = options.loop ? elapsed % piece.duration : elapsed;
    if (from >= piece.duration) return;
    source = a.createBufferSource();
    source.buffer = piece;
    source.loop = options.loop ?? false;
    source.connect(gain);
    if (!entered && options.fadeIn && !fading) {
      gain.gain.setValueAtTime(0, a.currentTime);
      gain.gain.linearRampToValueAtTime(Math.max(0, volume), a.currentTime + options.fadeIn / 1000);
    }
    entered = true;
    source.start(0, from);
  };
  a.addEventListener("statechange", sound);
  fetch(url).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).then((b) => { piece = b; sound(); }).catch(() => { /* then it stays silent */ });
  const tape = {
    play() { if (!ended) { since ??= performance.now(); sound(); } return Promise.resolve(); },
    setVolume(v: number) {
      volume = Math.max(0, v);
      if (fading || ended) return;
      if (options.fadeIn) {
        if (!entered) return;
        gain.gain.cancelScheduledValues(a.currentTime);
        gain.gain.setTargetAtTime(volume, a.currentTime, 0.15);
      } else gain.gain.value = volume;
    },
    /** Down to nothing, for the end of the film. */
    fade(ms: number) { fading = true; gain.gain.cancelScheduledValues(a.currentTime); gain.gain.setValueAtTime(gain.gain.value, a.currentTime); gain.gain.linearRampToValueAtTime(0, a.currentTime + ms / 1000); },
    pause() {
      if (since !== null) at += performance.now() - since;
      since = null;
      source?.stop();
      source = null;
    },
    end() { ended = true; tape.pause(); a.removeEventListener("statechange", sound); gain.disconnect(); },
  };
  return tape;
}
