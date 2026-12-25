import React, { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { X } from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import type { MonitorInfo, OverlayRuntimeState, ShortcutStatus, TelemetrySnapshot } from "../types/catclaws";
import { api } from "../utils/ipc";
import { TitleBar } from "../components/TitleBar";
import { LeftPanel } from "../components/LeftPanel";
import { CanvasStage } from "../components/CanvasStage";
import { RightPanel } from "../components/RightPanel";
import { applyUiPrefs, loadUiPrefs, saveUiPrefs, SettingsModal, type AppUiPrefs } from "../components/SettingsModal";

function isWithinSchedule(start: string, end: string): boolean {
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(sm) || !Number.isFinite(eh) || !Number.isFinite(em)) return false;
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  return s <= e ? cur >= s && cur <= e : cur >= s || cur <= e;
}

export const EditorApp: React.FC = () => {
  const {
    init,
    config,
    runtime,
    initError,
    setRuntime,
    setMonitors,
    setTelemetry,
    setShortcutStatuses,
    setActiveTool,
    saveNow,
    undo,
    redo,
    deleteObjects,
    selectedObjectIds,
    toasts,
    dismissToast,
  } = useCatClawsStore();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [uiPrefs, setUiPrefs] = useState<AppUiPrefs>(() => loadUiPrefs());

  useEffect(() => {
    applyUiPrefs(uiPrefs);
    saveUiPrefs(uiPrefs);
  }, [uiPrefs]);

  // Automatic Schedule enforcement
  useEffect(() => {
    if (!uiPrefs.scheduleEnabled || !runtime?.enabled) return;
    const check = () => {
      const shouldShow = isWithinSchedule(uiPrefs.scheduleStart, uiPrefs.scheduleEnd);
      if (runtime.visible !== shouldShow) {
        void api.setOverlayVisible(shouldShow).then(setRuntime).catch(() => undefined);
      }
    };
    check();
    const timer = setInterval(check, 15_000);
    return () => clearInterval(timer);
  }, [uiPrefs.scheduleEnabled, uiPrefs.scheduleStart, uiPrefs.scheduleEnd, runtime?.enabled, runtime?.visible, setRuntime]);

  useEffect(() => {
    void init();
    const u1 = listen<OverlayRuntimeState>("overlay:state-changed", (e) => setRuntime(e.payload));
    const u2 = listen<MonitorInfo[]>("monitors:changed", (e) => setMonitors(e.payload));
    const u3 = listen<TelemetrySnapshot>("telemetry:snapshot", (e) => setTelemetry(e.payload));
    const u4 = listen<ShortcutStatus[]>("shortcuts:status-changed", (e) => setShortcutStatuses(e.payload));
    const u5 = listen("editor:open-settings", () => setSettingsOpen(true));
    return () => {
      void u1.then((u) => u());
      void u2.then((u) => u());
      void u3.then((u) => u());
      void u4.then((u) => u());
      void u5.then((u) => u());
    };
  }, [init, setRuntime, setMonitors, setTelemetry, setShortcutStatuses]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const inInput = el && ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      if (e.ctrlKey && e.key.toLowerCase() === "s") { e.preventDefault(); void saveNow(); }
      else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "z" && !inInput) { e.preventDefault(); undo(); }
      else if (((e.ctrlKey && e.key.toLowerCase() === "y") || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z")) && !inInput) { e.preventDefault(); redo(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && !inInput && selectedObjectIds.length > 0) { e.preventDefault(); deleteObjects(selectedObjectIds); }
      else if (!inInput && e.key.toLowerCase() === "v") setActiveTool("select");
      else if (!inInput && e.key.toLowerCase() === "h") setActiveTool("hand");
      else if (!inInput && selectedObjectIds.length > 0 && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const st = useCatClawsStore.getState();
        const prof = st.getActiveProfile();
        if (!prof) return;
        for (const id of selectedObjectIds) {
          const obj = prof.objects.find((o) => o.id === id);
          if (!obj || obj.locked) continue;
          st.updateObject(id, { x: Math.round(obj.x + dx), y: Math.round(obj.y + dy), centerLocked: false }, false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveNow, undo, redo, deleteObjects, selectedObjectIds, setActiveTool]);

  if (initError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center" style={{ background: "var(--bg-canvas)" }}>
        <img src="/logo.png" alt="CatClaws" className="h-12 w-12 rounded-lg object-contain" />
        <div className="text-[14px] font-semibold text-red-400">Unable to start CatClaws</div>
        <div className="max-w-md text-[12px]" style={{ color: "var(--text-secondary)" }}>{initError}</div>
        <button type="button" className="fg-btn fg-btn-primary mt-2" onClick={() => void init()}>Retry</button>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3" style={{ background: "var(--bg-canvas)" }}>
        <img src="/logo.png" alt="CatClaws" className="h-12 w-12 rounded-lg object-contain" />
        <div className="text-[13px]" style={{ color: "var(--text-muted)" }}>Loading CatClaws…</div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden" style={{ background: "var(--bg-canvas)" }}>
      <TitleBar onOpenSettings={() => setSettingsOpen(true)} />
      <main className="relative flex min-h-0 flex-1 gap-2.5 p-2.5 overflow-hidden">
        <LeftPanel />
        <CanvasStage />
        <RightPanel />
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        uiPrefs={uiPrefs}
        onChangeUiPrefs={setUiPrefs}
      />

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-1.5" role="status" aria-live="polite">
          {toasts.map((t) => {
            const color = t.kind === "success" ? "var(--ok)" : t.kind === "error" ? "var(--err)" : t.kind === "warning" ? "var(--warn)" : "var(--accent)";
            return (
              <div key={t.id} className="fg-panel flex items-center gap-2 px-3 py-2 text-[12.5px]" style={{ borderColor: color }}>
                <span>{t.text}</span>
                <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss"><X size={14} /></button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
