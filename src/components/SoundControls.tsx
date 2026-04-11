import { useState } from "react";
import { useSound } from "../hooks/useSound";

/** Compact sound control panel — fixed to the bottom-right corner.
 *  Collapsed by default; click the speaker icon to expand.            */
export function SoundControls() {
  const {
    bgmVolume, seVolume, bgmMuted, seMuted,
    setBgmVolume, setSeVolume, setBgmMuted, setSeMuted,
  } = useSound();

  const [open, setOpen] = useState(false);

  const iconBgm = bgmMuted ? "🔇" : "🎵";
  const iconSe  = seMuted  ? "🔇" : "🔊";

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2"
      style={{ userSelect: "none" }}
    >
      {open && (
        <div
          className="rounded-xl border p-3 flex flex-col gap-3 text-xs font-mono"
          style={{
            background: "rgba(2, 8, 23, 0.92)",
            borderColor: "rgba(6, 182, 212, 0.3)",
            color: "#94a3b8",
            backdropFilter: "blur(8px)",
            minWidth: "180px",
            boxShadow: "0 0 20px rgba(6,182,212,0.08)",
          }}
        >
          {/* BGM row */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-widest text-[10px]">BGM</span>
              <button
                onClick={() => setBgmMuted(!bgmMuted)}
                className="px-2 py-0.5 rounded border transition-colors"
                style={{
                  borderColor: bgmMuted ? "rgba(100,116,139,0.4)" : "rgba(6,182,212,0.5)",
                  color: bgmMuted ? "#64748b" : "#22d3ee",
                  background: "transparent",
                  fontSize: "14px",
                }}
                title={bgmMuted ? "Unmute BGM" : "Mute BGM"}
              >
                {iconBgm}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={bgmVolume}
              onChange={(e) => setBgmVolume(parseFloat(e.target.value))}
              disabled={bgmMuted}
              className="w-full accent-cyan-400 disabled:opacity-40"
              aria-label="BGM volume"
            />
          </div>

          {/* SE row */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase tracking-widest text-[10px]">SE</span>
              <button
                onClick={() => setSeMuted(!seMuted)}
                className="px-2 py-0.5 rounded border transition-colors"
                style={{
                  borderColor: seMuted ? "rgba(100,116,139,0.4)" : "rgba(6,182,212,0.5)",
                  color: seMuted ? "#64748b" : "#22d3ee",
                  background: "transparent",
                  fontSize: "14px",
                }}
                title={seMuted ? "Unmute SE" : "Mute SE"}
              >
                {iconSe}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={seVolume}
              onChange={(e) => setSeVolume(parseFloat(e.target.value))}
              disabled={seMuted}
              className="w-full accent-cyan-400 disabled:opacity-40"
              aria-label="SE volume"
            />
          </div>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-full w-10 h-10 flex items-center justify-center border text-lg transition-all"
        style={{
          background: open ? "rgba(6,182,212,0.15)" : "rgba(2,8,23,0.85)",
          borderColor: open ? "rgba(6,182,212,0.6)" : "rgba(6,182,212,0.25)",
          color: bgmMuted && seMuted ? "#64748b" : "#22d3ee",
          boxShadow: open ? "0 0 12px rgba(6,182,212,0.3)" : "none",
          backdropFilter: "blur(8px)",
        }}
        title="Sound settings"
        aria-label="Sound settings"
      >
        {bgmMuted && seMuted ? "🔇" : "🎧"}
      </button>
    </div>
  );
}
