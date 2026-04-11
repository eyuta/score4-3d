import { useContext } from "react";
import { ThemeContext } from "../context/ThemeContext";
import type { ThemeContextValue } from "../context/ThemeContext";

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
