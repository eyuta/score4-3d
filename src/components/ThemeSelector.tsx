import { useTheme } from "../hooks/useTheme";
import { THEME_IDS } from "../constants/themes";
import type { ThemeId } from "../constants/themes";

const THEME_ICONS: Record<ThemeId, string> = {
  classic: "♟",
  cyber: "⚡",
  planet: "🪐",
};

export function ThemeSelector() {
  const { themeId, setThemeId } = useTheme();
  const isDark = true;

  return (
    <div
      className="flex items-center gap-1.5 rounded-xl px-3 py-2 border"
      style={{
        background: isDark
          ? "rgba(0,0,0,0.82)"
          : "rgba(0,0,0,0.06)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.12)",
        boxShadow: isDark
          ? "0 8px 24px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.04)"
          : "0 4px 24px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.6)",
      }}
    >
      <span
        className="text-xs font-semibold tracking-widest uppercase mr-1 select-none cursor-default"
        style={{ color: isDark ? "rgba(255,255,255,0.68)" : "rgba(0,0,0,0.58)" }}
      >
        Theme
      </span>
      {THEME_IDS.map((id) => {
        const active = id === themeId;
        return (
          <button
            key={id}
            onClick={() => setThemeId(id)}
            className="px-3 py-1 rounded-lg text-xs font-bold tracking-wide transition-all duration-200 capitalize select-none cursor-pointer"
            style={
              active
                ? {
                    background:
                      id === "classic"
                        ? "rgba(212,175,55,0.25)"
                        : id === "cyber"
                        ? "rgba(0,245,255,0.2)"
                        : "rgba(26,107,191,0.25)",
                    color:
                      id === "classic"
                        ? "#d4af37"
                        : id === "cyber"
                        ? "#00f5ff"
                        : "#5599ff",
                    boxShadow:
                      id === "classic"
                        ? "0 0 10px rgba(212,175,55,0.35), inset 0 1px 0 rgba(212,175,55,0.2)"
                        : id === "cyber"
                        ? "0 0 12px rgba(0,245,255,0.4), inset 0 1px 0 rgba(0,245,255,0.15)"
                        : "0 0 12px rgba(26,107,191,0.45), inset 0 1px 0 rgba(68,136,255,0.15)",
                    border: `1px solid ${
                      id === "classic"
                        ? "rgba(212,175,55,0.4)"
                        : id === "cyber"
                        ? "rgba(0,245,255,0.4)"
                        : "rgba(68,136,255,0.45)"
                    }`,
                  }
                : {
                    background: "transparent",
                    color: isDark ? "rgba(255,255,255,0.78)" : "rgba(0,0,0,0.6)",
                    border: isDark ? "1px solid rgba(255,255,255,0.08)" : "1px solid transparent",
                  }
            }
          >
            {THEME_ICONS[id]} {id.charAt(0).toUpperCase() + id.slice(1)}
          </button>
        );
      })}
    </div>
  );
}
