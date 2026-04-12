import { createContext } from "react";

export interface SoundContextValue {
  bgmVolume: number;
  seVolume: number;
  bgmMuted: boolean;
  seMuted: boolean;
  setBgmVolume: (v: number) => void;
  setSeVolume: (v: number) => void;
  setBgmMuted: (m: boolean) => void;
  setSeMuted: (m: boolean) => void;
  playLand: () => void;
  playSnap: () => void;
  playSelect: () => void;
  playConfirm: () => void;
  playWin: () => void;
}

export const SoundContext = createContext<SoundContextValue>({
  bgmVolume: 0.4,
  seVolume: 0.6,
  bgmMuted: true,
  seMuted: true,
  setBgmVolume: () => {},
  setSeVolume: () => {},
  setBgmMuted: () => {},
  setSeMuted: () => {},
  playLand: () => {},
  playSnap: () => {},
  playSelect: () => {},
  playConfirm: () => {},
  playWin: () => {},
});
