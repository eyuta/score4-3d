import { useState } from "react";
import type { ReactNode } from "react";
import { ThemeContext } from "./ThemeContext";
import { THEMES } from "../constants/themes";
import type { ThemeId } from "../constants/themes";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>("classic");

  return (
    <ThemeContext.Provider value={{ theme: THEMES[themeId], themeId, setThemeId }}>
      {children}
    </ThemeContext.Provider>
  );
}
