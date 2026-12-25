import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Eye, EyeOff, Minus, Play, Plus, Save, Settings, Square, X } from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import { api, extractErrorMessage } from "../utils/ipc";

interface TitleBarProps {
  onOpenSettings: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({ onOpenSettings }) => {
  const {
    config,
    runtime,
    monitors,
    previewMode,
    canvasZoom,
    dirty,
    setPreviewMode,
    setRuntime,
    switchProfile,
    createProfile,
    deleteProfile,
    saveNow,
    addToast,
  } = useCatClawsStore();

  const appWin = getCurrentWindow();
  if (!config) return null;

  const activeMon = monitors.find((m) => m.id === runtime?.activeMonitorId) ?? monitors[0];

  const handleToggleOverlay = async () => {
    if (!runtime) return;
    try {
      const next = await api.setOverlayVisible(!runtime.visible);
      setRuntime(next);
      addToast("info", next.visible ? "Overlay is now live on screen." : "Overlay hidden.");
    } catch (e) {
      addToast("error", `Overlay error: ${extractErrorMessage(e)}`);
    }
  };

  return (
    <header
      className="flex h-[54px] shrink-0 items-center justify-between border-b px-3 select-none"
      style={{ background: "var(--bg-titlebar)", borderColor: "var(--border-subtle)" }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest("button, input")) return;
        if (e.buttons === 1) void appWin.startDragging().catch(() => undefined);
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("button, input")) return;
        void appWin.toggleMaximize().catch(() => undefined);
      }}
    >
      {/* Brand + Profile Tabs */}
      <div className="flex items-center gap-2 min-w-0">
        <img src="/logo.png" alt="CatClaws" className="h-8 w-8 rounded-lg object-contain ml-0.5 mr-1 shrink-0" draggable={false} />
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {config.profiles.map((p) => {
            const active = p.id === config.activeProfileId;
            return (
              <div
                key={p.id}
                onClick={() => switchProfile(p.id)}
                className="group flex h-9 max-w-[190px] items-center gap-2.5 rounded-[10px] px-3.5 text-[13px] cursor-pointer transition-all shrink-0"
                style={{
                  background: active ? "var(--bg-elevated)" : "transparent",
                  border: active ? "1px solid var(--border-panel)" : "1px solid transparent",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <span className="truncate font-medium">
                  {p.name}
                  {active && dirty ? " •" : ""}
                </span>
                {config.profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); deleteProfile(p.id); }}
                    className="opacity-0 group-hover:opacity-100 rounded-md p-0.5 hover:bg-white/10 transition-opacity"
                    title="Close Profile"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => createProfile(`Overlay ${config.profiles.length + 1}`)}
            className="fg-btn-icon"
            title="New Profile Tab"
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {/* Display Info */}
      <div className="hidden lg:flex items-center gap-2 text-[13px] pointer-events-none" style={{ color: "var(--text-muted)" }}>
        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>CatClaws</span>
        <span>/</span>
        <span>{activeMon ? `${activeMon.name} · ${activeMon.width}×${activeMon.height}` : "Display"}</span>
      </div>

      {/* Actions + Window Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button type="button" className="fg-btn" onClick={() => void saveNow()} title="Save (Ctrl+S)">
          <Save size={16} />
          {dirty ? "Save*" : "Saved"}
        </button>

        <button
          type="button"
          className="fg-btn fg-btn-primary"
          style={{
            background: runtime?.visible ? "#16a34a" : "var(--accent)",
            borderColor: runtime?.visible ? "#16a34a" : "var(--accent)",
            boxShadow: runtime?.visible ? "0 4px 16px rgba(22,163,74,0.32)" : undefined,
          }}
          onClick={() => void handleToggleOverlay()}
          disabled={!runtime?.enabled}
          title="Show or Hide Live Overlay (Ctrl+Shift+H)"
        >
          {runtime?.visible ? <EyeOff size={17} /> : <Eye size={17} />}
          {runtime?.visible ? "Hide Overlay" : "Show Overlay"}
        </button>

        <button
          type="button"
          className={`fg-btn-icon ${previewMode ? "soft-active" : ""}`}
          onClick={() => setPreviewMode(!previewMode)}
          title="Preview Canvas"
        >
          <Play size={17} />
        </button>

        <span className="w-12 text-center tabular-nums text-[13px] font-medium" style={{ color: "var(--text-secondary)" }}>
          {Math.round(canvasZoom * 100)}%
        </span>

        <button type="button" className="fg-btn-icon" onClick={onOpenSettings} title="Settings (Theme, Font, Schedule, MCP, Updates)">
          <Settings size={17} />
        </button>

        <span className="mx-0.5 h-5 w-px" style={{ background: "var(--border-panel)" }} />

        <button type="button" className="fg-btn-icon" onClick={() => void appWin.minimize()} title="Minimize">
          <Minus size={17} />
        </button>
        <button type="button" className="fg-btn-icon" onClick={() => void appWin.toggleMaximize()} title="Maximize">
          <Square size={14} />
        </button>
        <button
          type="button"
          className="fg-btn-icon hover:!bg-[#ef4444] hover:!text-white"
          onClick={() => void appWin.close()}
          title="Close"
        >
          <X size={17} />
        </button>
      </div>
    </header>
  );
};
