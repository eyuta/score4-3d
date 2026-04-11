/** Small debug badge — fixed to the bottom-right corner, just above the sound controls.
 *  Displays the build date/time so you can visually confirm a new deployment. */
export function BuildBadge() {
  return (
    <div
      className="fixed bottom-16 right-4 z-50 pointer-events-none"
      style={{ userSelect: "none" }}
    >
      <span
        className="text-[10px] font-mono tracking-widest opacity-40"
        style={{ color: "#94a3b8" }}
      >
        BUILD_DATE: {__BUILD_DATE__}
      </span>
    </div>
  );
}
