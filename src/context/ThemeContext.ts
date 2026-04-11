import { createContext } from "react";
import { THEMES } from "../constants/themes";
import type { ThemeConfig, ThemeId } from "../constants/themes";

export interface ThemeContextValue {
  theme: ThemeConfig;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: THEMES.classic,
  themeId: "classic",
  setThemeId: () => {},
});
