import { useContext } from "react";
import { SoundContext } from "../context/SoundContext";
import type { SoundContextValue } from "../context/SoundContext";

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
