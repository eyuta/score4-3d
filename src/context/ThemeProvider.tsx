import { startTransition, useState } from "react";
import type { ReactNode } from "react";
import { ThemeContext } from "./ThemeContext";
import { THEMES, THEME_IDS } from "../constants/themes";
import type { ThemeId } from "../constants/themes";

const STORAGE_KEY = "themeId";

function getSavedThemeId(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && (THEME_IDS as string[]).includes(saved)) {
      return saved as ThemeId;
    }
  } catch {
    // localStorage unavailable (e.g. private browsing restrictions)
  }
  return "classic";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(getSavedThemeId);

  const setThemeId = (id: ThemeId) => {
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // localStorage unavailable
    }
    startTransition(() => {
      setThemeIdState(id);
    });
  };

  return (
    <ThemeContext.Provider value={{ theme: THEMES[themeId], themeId, setThemeId }}>
      {children}
    </ThemeContext.Provider>
  );
}
