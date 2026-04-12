import { useState, useCallback, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Howl } from "howler";
import { SoundContext } from "./SoundContext";
import { useTheme } from "../hooks/useTheme";
import type { ThemeId } from "../constants/themes";

// ---------------------------------------------------------------------------
// Howl instances for SE (short base64-encoded WAV files).
// These are generated once and reused.  Volume is applied before each play.
// ---------------------------------------------------------------------------

/** Generate a short metallic-clank WAV via the Web Audio API and export as
 *  a data-URL so Howler can load it without needing any external file.     */
function generateSeDataUrl(
  type: "land" | "snap" | "select" | "confirm" | "win",
  themeId?: ThemeId,
  sampleRate = 32000
): string {
  const duration =
    type === "win"
      ? 0.82
      : type === "land"
        ? 0.35
        : type === "confirm"
          ? 0.2
          : 0.15;
  const nSamples = Math.floor(sampleRate * duration);
  const buffer = new Float32Array(nSamples);

  const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

  const shape = (x: number) => {
    // Gentle saturation to avoid harsh digital clipping.
    const k = 1.6;
    return Math.tanh(x * k) / Math.tanh(k);
  };

  if (type === "land") {
    if (themeId === "classic") {
      // Wood-and-ball contact: warm knock with restrained ring.
      let lp = 0;
      for (let i = 0; i < nSamples; i++) {
        const t = i / sampleRate;
        const body = Math.exp(-t * 9.5);
        const knockEnv = Math.exp(-t * 22);
        const ring = Math.exp(-t * 28);

        const fDrop = 165 - 70 * Math.min(t / 0.12, 1);
        const knock = Math.sin(2 * Math.PI * fDrop * t) * body * 0.72;
        const wood = Math.sin(2 * Math.PI * 230 * t) * Math.exp(-t * 14) * 0.22;

        const noiseRaw = (Math.random() * 2 - 1) * knockEnv;
        lp += 0.12 * (noiseRaw - lp);
        const fiber = lp * 0.14;

        const ringTone =
          (Math.sin(2 * Math.PI * 420 * t) * 0.08 +
            Math.sin(2 * Math.PI * 690 * t) * 0.05) *
          ring;

        buffer[i] = shape(knock + wood + fiber + ringTone);
      }
    } else if (themeId === "cyber") {
      // Dense alloy / glassy channel contact: tighter transient with neon ping.
      let hp = 0;
      for (let i = 0; i < nSamples; i++) {
        const t = i / sampleRate;
        const impact = Math.exp(-t * 34);
        const body = Math.exp(-t * 13);
        const ring = Math.exp(-t * 16);

        const thump = Math.sin(2 * Math.PI * 132 * t) * body * 0.46;
        const ping =
          (Math.sin(2 * Math.PI * 760 * t) * 0.22 +
            Math.sin(2 * Math.PI * 1280 * t) * 0.15 +
            Math.sin(2 * Math.PI * 1890 * t) * 0.1) *
          ring;
        const chirpFreq = 980 - 180 * Math.min(t / 0.06, 1);
        const chirp = Math.sin(2 * Math.PI * chirpFreq * t) * Math.exp(-t * 26) * 0.18;

        const noiseRaw = (Math.random() * 2 - 1) * impact;
        hp += 0.18 * (noiseRaw - hp);
        const crack = (noiseRaw - hp) * 0.18;

        buffer[i] = shape(thump + ping + chirp + crack);
      }
    } else {
      // Planet: dusty low impact with muted shell contact and almost no metal ring.
      let lp = 0;
      for (let i = 0; i < nSamples; i++) {
        const t = i / sampleRate;
        const impact = Math.exp(-t * 18);
        const body = Math.exp(-t * 7.2);

        const thump = Math.sin(2 * Math.PI * 118 * t) * body * 0.72;
        const sub = Math.sin(2 * Math.PI * 74 * t) * Math.exp(-t * 8.6) * 0.22;

        const noiseRaw = (Math.random() * 2 - 1) * impact;
        lp += 0.08 * (noiseRaw - lp);
        const dust = lp * 0.18;
        const shell =
          (Math.sin(2 * Math.PI * 260 * t) * 0.08 +
            Math.sin(2 * Math.PI * 430 * t) * 0.04) *
          Math.exp(-t * 20);

        buffer[i] = shape(thump + sub + dust + shell);
      }
    }
  } else if (type === "snap") {
    // UI snap: short noisy click with tiny after-hit.
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const main = Math.exp(-t * 85);
      const tail = Math.exp(-Math.max(0, t - 0.015) * 120);
      const n1 = (Math.random() * 2 - 1) * main;
      const n2 = (Math.random() * 2 - 1) * 0.45 * tail;
      const tick = Math.sin(2 * Math.PI * 1700 * t) * Math.exp(-t * 70) * 0.22;
      buffer[i] = shape((n1 + n2) * 0.75 + tick);
    }
  } else if (type === "select") {
    // Select cue: soft upward chirp that feels less synthetic.
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 13);
      const freq = 720 + 220 * Math.min(t / 0.09, 1);
      const tone =
        Math.sin(2 * Math.PI * freq * t) * 0.6 +
        Math.sin(2 * Math.PI * (freq * 2.01) * t) * 0.18;
      buffer[i] = shape(env * tone * 0.9);
    }
  } else if (type === "confirm") {
    // Confirm cue: warm short "tok" with gentle downward pitch.
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 18);
      const freq = 320 - 85 * Math.min(t / 0.14, 1);
      const tone =
        Math.sin(2 * Math.PI * freq * t) * 0.62 +
        Math.sin(2 * Math.PI * (freq * 1.98) * t) * 0.28;
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 42) * 0.08;
      buffer[i] = shape(env * tone + noise);
    }
  } else {
    // Win: cleaner chime-like arpeggio with a subtle shimmer tail.
    const notes = [261.63, 329.63, 392.0, 523.25];
    const noteLen = duration / notes.length;
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const noteIdx = Math.min(Math.floor(t / noteLen), notes.length - 1);
      const tInNote = t - noteIdx * noteLen;
      const env = Math.exp(-tInNote * 3.6);
      const f = notes[noteIdx];
      const base = Math.sin(2 * Math.PI * f * t) * 0.55;
      const bell = Math.sin(2 * Math.PI * f * 2.7 * t) * 0.18;
      const shimmer = Math.sin(2 * Math.PI * (f * 4.05) * t + 0.4) * 0.08;
      const tail = Math.exp(-Math.max(0, t - duration * 0.65) * 5.5) * 0.25;
      buffer[i] = shape(env * (base + bell + shimmer) + tail * shimmer);
    }
  }

  // Normalize all SE to a consistent peak while keeping headroom.
  let peak = 0;
  for (let i = 0; i < nSamples; i++) {
    const a = Math.abs(buffer[i]);
    if (a > peak) peak = a;
  }
  const gain = peak > 0 ? 0.92 / peak : 1;
  for (let i = 0; i < nSamples; i++) {
    buffer[i] = clamp(buffer[i] * gain, -1, 1);
  }

  // PCM WAV header (mono, 16-bit)
  const pcm = new Int16Array(nSamples);
  for (let i = 0; i < nSamples; i++) {
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(buffer[i] * 32767)));
  }

  const byteCount = nSamples * 2;
  const wav = new ArrayBuffer(44 + byteCount);
  const view = new DataView(wav);
  const write = (off: number, val: number, size: number) => {
    if (size === 4) view.setUint32(off, val, true);
    else if (size === 2) view.setUint16(off, val, true);
  };
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF"); write(4, 36 + byteCount, 4); writeStr(8, "WAVE");
  writeStr(12, "fmt "); write(16, 16, 4); write(20, 1, 2); write(22, 1, 2);
  write(24, sampleRate, 4); write(28, sampleRate * 2, 4);
  write(32, 2, 2); write(34, 16, 2);
  writeStr(36, "data"); write(40, byteCount, 4);
  new Int16Array(wav, 44).set(pcm);

  const bytes = new Uint8Array(wav);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

// ---------------------------------------------------------------------------
// Ambient BGM per theme — simple oscillator drone generated as a longer WAV.
// We keep it short (4 s) and loop it; that avoids very large base64 strings.
// ---------------------------------------------------------------------------

function generateBgmDataUrl(themeId: string, sampleRate = 22050): string {
  const duration = 4;
  const nSamples = Math.floor(sampleRate * duration);
  const buf = new Float32Array(nSamples);

  if (themeId === "classic") {
    // Warm jazz-ish chord: root + fifth + ninth, slow fade-in/out
    const freqs = [130.81, 196.0, 220.0, 261.63]; // C3 G3 A3 C4
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / duration);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * t) / freqs.length;
      buf[i] = env * s * 0.3;
    }
  } else if (themeId === "cyber") {
    // Synthwave: sawtooth-like chord + fast tremolo
    const freqs = [55, 110, 165, 220]; // A1 A2 E3 A3
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / duration);
      const tremolo = 0.8 + 0.2 * Math.sin(2 * Math.PI * 8 * t);
      let s = 0;
      for (const f of freqs) {
        // Sawtooth approximation (first 4 harmonics)
        s += (Math.sin(2 * Math.PI * f * t) / 1
           + Math.sin(2 * Math.PI * 2 * f * t) / 2
           + Math.sin(2 * Math.PI * 3 * f * t) / 3
           + Math.sin(2 * Math.PI * 4 * f * t) / 4) / freqs.length;
      }
      buf[i] = env * tremolo * s * 0.18;
    }
  } else if (themeId === "planet") {
    // Space ambient: low drone + slow LFO
    const freqs = [40, 60, 80]; // very low sub-bass drone
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / duration);
      const lfo = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.3 * t);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * t) / freqs.length;
      buf[i] = env * lfo * s * 0.35;
    }
  } else {
    // Vivid: upbeat bright chord
    const freqs = [261.63, 329.63, 392.0, 523.25]; // C4 E4 G4 C5
    for (let i = 0; i < nSamples; i++) {
      const t = i / sampleRate;
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / duration);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * t) / freqs.length;
      buf[i] = env * s * 0.3;
    }
  }

  const pcm = new Int16Array(nSamples);
  for (let i = 0; i < nSamples; i++) {
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(buf[i] * 32767)));
  }

  const byteCount = nSamples * 2;
  const wav = new ArrayBuffer(44 + byteCount);
  const view = new DataView(wav);
  const write = (off: number, val: number, size: number) => {
    if (size === 4) view.setUint32(off, val, true);
    else if (size === 2) view.setUint16(off, val, true);
  };
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF"); write(4, 36 + byteCount, 4); writeStr(8, "WAVE");
  writeStr(12, "fmt "); write(16, 16, 4); write(20, 1, 2); write(22, 1, 2);
  write(24, sampleRate, 4); write(28, sampleRate * 2, 4);
  write(32, 2, 2); write(34, 16, 2);
  writeStr(36, "data"); write(40, byteCount, 4);
  new Int16Array(wav, 44).set(pcm);

  const bytes = new Uint8Array(wav);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function SoundProvider({ children }: { children: ReactNode }) {
  const { themeId } = useTheme();

  const [bgmVolume, setBgmVolumeState] = useState(0.4);
  const [seVolume, setSeVolumeState] = useState(0.6);
  const [bgmMuted, setBgmMutedState] = useState(true);   // OFF by default
  const [seMuted, setSeMutedState] = useState(true);     // OFF by default

  // Refs to Howl instances so we don't recreate them on every render
  const landRef = useRef<Howl | null>(null);
  const snapRef = useRef<Howl | null>(null);
  const selectRef = useRef<Howl | null>(null);
  const confirmRef = useRef<Howl | null>(null);
  const winRef  = useRef<Howl | null>(null);
  const bgmRef  = useRef<Howl | null>(null);
  const bgmThemeRef = useRef<string>("");

  // Initialise non-theme-specific SE once.
  useEffect(() => {
    snapRef.current = new Howl({ src: [generateSeDataUrl("snap")], volume: seVolume, preload: true });
    selectRef.current = new Howl({ src: [generateSeDataUrl("select")], volume: seVolume, preload: true });
    confirmRef.current = new Howl({ src: [generateSeDataUrl("confirm")], volume: seVolume, preload: true });
    winRef.current  = new Howl({ src: [generateSeDataUrl("win")],  volume: seVolume, preload: true });
    return () => {
      snapRef.current?.unload();
      selectRef.current?.unload();
      confirmRef.current?.unload();
      winRef.current?.unload();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recreate the landing/collision sound when the visual theme changes.
  useEffect(() => {
    landRef.current?.unload();
    landRef.current = new Howl({
      src: [generateSeDataUrl("land", themeId)],
      volume: seMuted ? 0 : seVolume,
      preload: true,
    });

    return () => {
      landRef.current?.unload();
      landRef.current = null;
    };
  }, [themeId]);

  // Recreate BGM Howl when theme changes
  useEffect(() => {
    if (bgmThemeRef.current === themeId) return;
    bgmThemeRef.current = themeId;

    bgmRef.current?.stop();
    bgmRef.current?.unload();

    const bgmSrc = generateBgmDataUrl(themeId);
    const howl = new Howl({
      src: [bgmSrc],
      loop: true,
      volume: bgmMuted ? 0 : bgmVolume,
      autoplay: !bgmMuted,
      preload: true,
    });
    bgmRef.current = howl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeId]);

  // Sync BGM volume / mute
  useEffect(() => {
    if (!bgmRef.current) return;
    if (bgmMuted) {
      bgmRef.current.volume(0);
      bgmRef.current.pause();
    } else {
      bgmRef.current.volume(bgmVolume);
      if (!bgmRef.current.playing()) bgmRef.current.play();
    }
  }, [bgmMuted, bgmVolume]);

  // Sync SE volume
  useEffect(() => {
    landRef.current?.volume(seMuted ? 0 : seVolume);
    snapRef.current?.volume(seMuted ? 0 : seVolume);
    selectRef.current?.volume(seMuted ? 0 : seVolume);
    confirmRef.current?.volume(seMuted ? 0 : seVolume);
    winRef.current?.volume(seMuted ? 0 : seVolume);
  }, [seMuted, seVolume]);

  const setBgmVolume = useCallback((v: number) => {
    setBgmVolumeState(v);
    if (!bgmMuted) bgmRef.current?.volume(v);
  }, [bgmMuted]);

  const setSeVolume = useCallback((v: number) => {
    setSeVolumeState(v);
    if (!seMuted) {
      landRef.current?.volume(v);
      snapRef.current?.volume(v);
      selectRef.current?.volume(v);
      confirmRef.current?.volume(v);
      winRef.current?.volume(v);
    }
  }, [seMuted]);

  const setBgmMuted = useCallback((m: boolean) => {
    setBgmMutedState(m);
  }, []);

  const setSeMuted = useCallback((m: boolean) => {
    setSeMutedState(m);
  }, []);

  const playLand = useCallback(() => {
    if (seMuted) return;
    landRef.current?.stop();
    landRef.current?.play();
  }, [seMuted]);

  const playSnap = useCallback(() => {
    if (seMuted) return;
    snapRef.current?.stop();
    snapRef.current?.play();
  }, [seMuted]);

  const playWin = useCallback(() => {
    if (seMuted) return;
    winRef.current?.stop();
    winRef.current?.play();
  }, [seMuted]);

  const playSelect = useCallback(() => {
    if (seMuted) return;
    selectRef.current?.stop();
    selectRef.current?.play();
  }, [seMuted]);

  const playConfirm = useCallback(() => {
    if (seMuted) return;
    confirmRef.current?.stop();
    confirmRef.current?.play();
  }, [seMuted]);

  return (
    <SoundContext.Provider value={{
      bgmVolume, seVolume, bgmMuted, seMuted,
      setBgmVolume, setSeVolume, setBgmMuted, setSeMuted,
      playLand, playSnap, playSelect, playConfirm, playWin,
    }}>
      {children}
    </SoundContext.Provider>
  );
}
