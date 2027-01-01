import { audio } from "./context";

/** Music made for one film. It keeps the film's time, so where a phone wants a tap before any
 *  sound, it comes in at the right place on that tap. Until then the film is silent. */
export function tapeOf(url: string, volume: number) {
  const a = audio();
  if (!a) return null;
  const gain = a.createGain();
  gain.gain.value = Math.max(0, volume);
  gain.connect(a.destination);
  let piece: AudioBuffer | null = null, source: AudioBufferSourceNode | null = null;
  /** How far the film was at its last stop, and when it went on, in milliseconds. */
  let at = 0, since: number | null = null, fading = false;
  const sound = () => {
    if (since === null || source || !piece || a.state !== "running") return;
    const from = (at + performance.now() - since) / 1000;
    if (from >= piece.duration) return;
    source = a.createBufferSource();
    source.buffer = piece;
    source.connect(gain);
    source.start(0, from);
  };
  a.addEventListener("statechange", sound);
  fetch(url).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).then((b) => { piece = b; sound(); }).catch(() => { /* then it stays silent */ });
  const tape = {
    play() { since ??= performance.now(); sound(); return Promise.resolve(); },
    setVolume(v: number) { if (!fading) gain.gain.value = Math.max(0, v); },
    /** Down to nothing, for the end of the film. */
    fade(ms: number) { fading = true; gain.gain.setValueAtTime(gain.gain.value, a.currentTime); gain.gain.linearRampToValueAtTime(0, a.currentTime + ms / 1000); },
    pause() {
      if (since !== null) at += performance.now() - since;
      since = null;
      source?.stop();
      source = null;
    },
    end() { tape.pause(); a.removeEventListener("statechange", sound); gain.disconnect(); },
  };
  return tape;
}
