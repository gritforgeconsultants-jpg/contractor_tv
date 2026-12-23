import type { VoiceOption } from "@ctv/contracts";

/**
 * Rough audio so timing can be judged in the browser. Speech comes from the device and music is a synthesized
 * chord bed. Neither is licensed or produced for broadcast; the backend render supplies the real tracks.
 */
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;
export function speak(text: string, voice: Pick<VoiceOption, "pitch" | "rate"> | undefined) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  if (!text.trim()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.pitch = voice?.pitch ?? 1;
  u.rate = voice?.rate ?? 1;
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => canSpeak() && speechSynthesis.cancel();

const beds: Record<string, { chords: number[][]; seconds: number }> = {
  mus_porch: {
    chords: [
      [196, 247, 294],
      [220, 262, 330],
      [165, 247, 330],
      [147, 220, 294],
    ],
    seconds: 2,
  },
  mus_daybreak: {
    chords: [
      [262, 330, 392],
      [294, 370, 440],
      [330, 392, 494],
      [349, 440, 523],
    ],
    seconds: 1.5,
  },
  mus_steady: {
    chords: [
      [147, 220, 262],
      [131, 196, 262],
      [117, 175, 233],
      [131, 196, 247],
    ],
    seconds: 2.5,
  },
};
/** Starts a quiet looping bed. Returns a function that stops it. */
export function playMusic(id: string): () => void {
  const bed = beds[id];
  if (!bed || typeof AudioContext === "undefined") return () => {};
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0.05;
  master.connect(ctx.destination);
  let step = 0;
  const next = () => {
    const at = ctx.currentTime + 0.05;
    for (const f of bed.chords[step++ % bed.chords.length]!) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.5, at + 0.25);
      g.gain.linearRampToValueAtTime(0, at + bed.seconds + 0.3);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + bed.seconds + 0.4);
    }
  };
  next();
  const timer = setInterval(next, bed.seconds * 1000);
  return () => {
    clearInterval(timer);
    void ctx.close();
  };
}
