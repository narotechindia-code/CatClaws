import React from "react";
import {
  Activity,
  Clock,
  Crosshair,
  Hand,
  Maximize2,
  MousePointer2,
  MousePointerClick,
  Move,
  Pause,
  Play,
  Power,
  Shapes,
  Type,
} from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import { CLOCK_TEMPLATES, createObjectFromTemplate, METRIC_TEMPLATES, RETICLE_TEMPLATES, SHAPE_TEMPLATES, TEXT_TEMPLATES } from "../utils/catalog";
import { api, extractErrorMessage } from "../utils/ipc";

export const ToolDock: React.FC = () => {
  const {
    activeTool,
    setActiveTool,
    resizeMode,
    setResizeMode,
    setLeftTab,
    getActiveProfile,
    getActiveMonitor,
    selectedLayerId,
    addObject,
    updateGrid,
    runtime,
    setRuntime,
    addToast,
  } = useCatClawsStore();

  const profile = getActiveProfile();
  const monitor = getActiveMonitor();
  if (!profile || !monitor || !runtime) return null;

  const quickAdd = (tpl: typeof SHAPE_TEMPLATES[0]) => {
    const layerId = selectedLayerId ?? profile.layers[0]?.id;
    if (!layerId) return;
    const maxZ = profile.objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
    addObject(createObjectFromTemplate(tpl, layerId, monitor.width, monitor.height, maxZ + 1));
  };

  const toggleMode = async () => {
    try {
      const next = runtime.mode === "click_through" ? "interactive" : "click_through";
      setRuntime(await api.setOverlayMode(next));
      addToast("info", next === "click_through" ? "Click-Through enabled." : "Interactive mode enabled.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const togglePause = async () => {
    try {
      setRuntime(await api.setOverlayPaused(!runtime.paused));
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const toggleEnabled = async () => {
    try {
      setRuntime(await api.setOverlayEnabled(!runtime.enabled));
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  return (
    <div
      className="fg-panel pointer-events-auto flex items-center gap-1.5 px-2.5 py-2"
      style={{ borderRadius: 16 }}
    >
      <button type="button" className={`fg-btn-icon ${activeTool === "select" ? "active" : ""}`} style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => setActiveTool("select")} title="Select / Move (V)">
        <MousePointer2 size={20} />
      </button>
      <button type="button" className={`fg-btn-icon ${activeTool === "hand" ? "active" : ""}`} style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => setActiveTool("hand")} title="Pan Canvas (H)">
        <Hand size={20} />
      </button>
      <button
        type="button"
        className={`fg-btn-icon ${resizeMode === "points" ? "soft-active" : ""}`}
        style={{ width: 42, height: 42, borderRadius: 12 }}
        onClick={() => {
          const next = resizeMode === "single" ? "points" : "single";
          setResizeMode(next);
          addToast("info", next === "points" ? "Point-to-Point Resize (8 handles) enabled." : "Single Handle Resize enabled.");
        }}
        title={resizeMode === "points" ? "Resize Mode: Point-to-Point (8 handles)" : "Resize Mode: Single Handle (Proportional)"}
      >
        <Maximize2 size={19} />
      </button>
      <button
        type="button"
        className={`fg-btn-icon ${!profile.grid.snapToGrid ? "soft-active" : ""}`}
        style={{ width: 42, height: 42, borderRadius: 12 }}
        onClick={() => {
          const nextSnap = !profile.grid.snapToGrid;
          updateGrid({ snapToGrid: nextSnap });
          addToast("info", nextSnap ? "Grid Snap enabled." : "Free Move (smooth pixel drag) enabled.");
        }}
        title={profile.grid.snapToGrid ? "Snap to Grid (Click for Free Move)" : "Free Move Active (Click for Grid Snap)"}
      >
        <Move size={19} />
      </button>

      <span className="mx-1 h-6 w-px" style={{ background: "var(--border-panel)" }} />

      <button type="button" className="fg-btn-icon" style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => quickAdd(SHAPE_TEMPLATES[1])} title="Add Rounded Rectangle">
        <Shapes size={20} />
      </button>
      <button type="button" className="fg-btn-icon" style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => quickAdd(TEXT_TEMPLATES[0])} title="Add Text Heading">
        <Type size={20} />
      </button>
      <button type="button" className="fg-btn-icon" style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => quickAdd(CLOCK_TEMPLATES[0])} title="Add Clock">
        <Clock size={20} />
      </button>
      <button type="button" className="fg-btn-icon" style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => quickAdd(RETICLE_TEMPLATES[5])} title="Add Center Crosshair">
        <Crosshair size={20} />
      </button>
      <button type="button" className="fg-btn-icon" style={{ width: 42, height: 42, borderRadius: 12 }} onClick={() => { quickAdd(METRIC_TEMPLATES[5]); setLeftTab("assets"); }} title="Add Telemetry Panel">
        <Activity size={20} />
      </button>

      <span className="mx-1 h-6 w-px" style={{ background: "var(--border-panel)" }} />

      <button
        type="button"
        className={`fg-btn-icon ${runtime.mode === "interactive" ? "soft-active" : ""}`}
        style={{ width: 42, height: 42, borderRadius: 12 }}
        onClick={() => void toggleMode()}
        title={runtime.mode === "click_through" ? "Mode: Click-Through (Click to switch)" : "Mode: Interactive (Click to switch)"}
      >
        <MousePointerClick size={20} />
      </button>
      <button
        type="button"
        className={`fg-btn-icon ${runtime.paused ? "soft-active" : ""}`}
        style={{ width: 42, height: 42, borderRadius: 12 }}
        onClick={() => void togglePause()}
        disabled={!runtime.enabled}
        title={runtime.paused ? "Resume Overlay" : "Pause Overlay"}
      >
        {runtime.paused ? <Play size={19} /> : <Pause size={19} />}
      </button>
      <button
        type="button"
        className="fg-btn-icon"
        style={{ width: 42, height: 42, borderRadius: 12, color: !runtime.enabled ? "var(--err)" : undefined }}
        onClick={() => void toggleEnabled()}
        title={runtime.enabled ? "Disable Overlay" : "Enable Overlay"}
      >
        <Power size={19} />
      </button>
    </div>
  );
};
