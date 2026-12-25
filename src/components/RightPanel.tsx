import React, { useState } from "react";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { disable as disableAutostart, enable as enableAutostart } from "@tauri-apps/plugin-autostart";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Pin,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import { ALL_METRIC_OPTIONS, GRID_PRESETS } from "../utils/catalog";
import type { SmoothnessProfile } from "../types/catclaws";
import { api, extractErrorMessage } from "../utils/ipc";
import { ColorPicker, CustomSelect, CustomSlider, NumericInput, ToggleSwitch } from "./ui/Controls";

export const RightPanel: React.FC = () => {
  const {
    rightTab,
    setRightTab,
    config,
    monitors,
    runtime,
    telemetry,
    setTelemetry,
    shortcutStatuses,
    getActiveProfile,
    getActiveMonitor,
    selectedObjectIds,
    updateObject,
    deleteObjects,
    duplicateObjects,
    alignSelected,
    updateGrid,
    mutateConfig,
    setRuntime,
    setShortcutStatuses,
    replaceConfig,
    saveNow,
    resetAll,
    addToast,
  } = useCatClawsStore();

  const [draftShortcuts, setDraftShortcuts] = useState(config?.shortcuts ?? []);
  const [confirmReset, setConfirmReset] = useState(false);
  const [refreshingProv, setRefreshingProv] = useState(false);

  const profile = getActiveProfile();
  const monitor = getActiveMonitor();
  if (!config || !profile || !monitor) return null;

  const selectedObj =
    selectedObjectIds.length === 1
      ? profile.objects.find((o) => o.id === selectedObjectIds[0]) ?? null
      : null;

  const handleImport = async () => {
    try {
      const selected = await openDialog({ multiple: false, filters: [{ name: "CatClaws Config", extensions: ["json"] }] });
      if (!selected || typeof selected !== "string") return;
      const raw = await readTextFile(selected);
      const imported = await api.importConfig(raw);
      replaceConfig(imported);
      addToast("success", "Configuration imported.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const handleExport = async () => {
    try {
      const dest = await saveDialog({ defaultPath: "catclaws-config.json", filters: [{ name: "CatClaws Config", extensions: ["json"] }] });
      if (!dest) return;
      await api.exportConfigToFile(dest);
      addToast("success", "Configuration exported.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const handleSaveShortcuts = async () => {
    try {
      const list = draftShortcuts.length ? draftShortcuts : config.shortcuts;
      const statuses = await api.saveShortcuts(list);
      setShortcutStatuses(statuses);
      mutateConfig((d) => { d.shortcuts = list; }, false);
      addToast(statuses.some((s) => s.error) ? "warning" : "success", "Shortcuts updated.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const handleAutostart = async (checked: boolean) => {
    try {
      if (checked) await enableAutostart();
      else await disableAutostart();
      mutateConfig((d) => { d.preferences.startWithWindows = checked; });
      addToast("info", checked ? "Startup enabled (elevated apps prompt UAC)." : "Startup disabled.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  return (
    <aside className="fg-panel flex w-[316px] shrink-0 flex-col overflow-hidden">
      {/* Segmented Tabs: Design / Telemetry / Export */}
      <div className="border-b p-2.5" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="grid grid-cols-3 gap-1 rounded-xl p-1" style={{ background: "var(--bg-input)" }}>
          {(["design", "telemetry", "export"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                if (t === "export") setDraftShortcuts(config.shortcuts);
                setRightTab(t);
              }}
              className="rounded-lg py-1.5 text-[12.5px] font-semibold capitalize transition-all"
              style={{
                background: rightTab === t ? "var(--bg-elevated)" : "transparent",
                color: rightTab === t ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {rightTab === "design" && (
          <>
            {/* Alignment Icon Row */}
            <div className="flex items-center justify-between border-b px-3 py-2" style={{ borderColor: "var(--border-subtle)" }}>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("left")} disabled={!selectedObjectIds.length} title="Align Left"><AlignStartVertical size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("center-x")} disabled={!selectedObjectIds.length} title="Center Horizontal"><AlignCenterVertical size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("right")} disabled={!selectedObjectIds.length} title="Align Right"><AlignEndVertical size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("top")} disabled={!selectedObjectIds.length} title="Align Top"><AlignStartHorizontal size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("center-y")} disabled={!selectedObjectIds.length} title="Center Vertical"><AlignCenterHorizontal size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("bottom")} disabled={!selectedObjectIds.length} title="Align Bottom"><AlignEndHorizontal size={16} /></button>
              <button type="button" className="fg-btn-icon" onClick={() => alignSelected("exact-center")} disabled={!selectedObjectIds.length} title="Lock Exact Center"><Crosshair size={16} /></button>
            </div>

            {selectedObj ? (
              <>
                <div className="fg-section space-y-2.5">
                  <div className="fg-section-title">
                    <span className="truncate">{selectedObj.name}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => updateObject(selectedObj.id, { visible: !selectedObj.visible })} title={selectedObj.visible ? "Hide" : "Show"}>
                        {selectedObj.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => updateObject(selectedObj.id, { locked: !selectedObj.locked })} title={selectedObj.locked ? "Unlock" : "Lock"}>
                        {selectedObj.locked ? <Lock size={14} /> : <Unlock size={14} />}
                      </button>
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => updateObject(selectedObj.id, { pinned: !selectedObj.pinned })} title={selectedObj.pinned ? "Unpin" : "Pin"}>
                        <Pin size={14} style={{ color: selectedObj.pinned ? "var(--accent)" : undefined }} />
                      </button>
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => updateObject(selectedObj.id, { zIndex: selectedObj.zIndex + 1 })} title="Bring Forward">
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => updateObject(selectedObj.id, { zIndex: selectedObj.zIndex - 1 })} title="Send Backward">
                        <ArrowDown size={14} />
                      </button>
                      <button type="button" className="fg-btn-icon" style={{ width: 28, height: 28 }} onClick={() => duplicateObjects([selectedObj.id])} title="Duplicate">
                        <Copy size={14} />
                      </button>
                      <button type="button" className="fg-btn-icon hover:!text-red-400" style={{ width: 28, height: 28 }} onClick={() => deleteObjects([selectedObj.id])} title="Delete Object">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <label className="block text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>
                    Name
                    <input
                      type="text"
                      className="fg-input mt-1"
                      value={selectedObj.name}
                      onChange={(e) => updateObject(selectedObj.id, { name: e.target.value }, false)}
                    />
                  </label>
                  <div className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>
                    <div className="mb-1">Layer</div>
                    <CustomSelect
                      value={selectedObj.layerId}
                      options={profile.layers.map((l) => ({ value: l.id, label: l.name }))}
                      onChange={(layerId) => updateObject(selectedObj.id, { layerId })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>X<NumericInput className="mt-1" value={Math.round(selectedObj.centerLocked ? (monitor.width - selectedObj.width) / 2 : selectedObj.x)} onChange={(v) => updateObject(selectedObj.id, { x: v, centerLocked: false })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Y<NumericInput className="mt-1" value={Math.round(selectedObj.centerLocked ? (monitor.height - selectedObj.height) / 2 : selectedObj.y)} onChange={(v) => updateObject(selectedObj.id, { y: v, centerLocked: false })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Width<NumericInput className="mt-1" min={1} value={Math.round(selectedObj.width)} onChange={(v) => updateObject(selectedObj.id, { width: Math.max(1, v) })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Height<NumericInput className="mt-1" min={1} value={Math.round(selectedObj.height)} onChange={(v) => updateObject(selectedObj.id, { height: Math.max(1, v) })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Rotation °<NumericInput className="mt-1" value={selectedObj.rotation} onChange={(v) => updateObject(selectedObj.id, { rotation: v })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Radius<NumericInput className="mt-1" min={0} value={selectedObj.appearance.borderRadius} onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, borderRadius: Math.max(0, v) } }, false)} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Pad X<NumericInput className="mt-1" min={0} value={Number(selectedObj.config.paddingX ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, paddingX: v } }, false)} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Pad Y<NumericInput className="mt-1" min={0} value={Number(selectedObj.config.paddingY ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, paddingY: v } }, false)} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Skew X °<NumericInput className="mt-1" value={Number(selectedObj.config.skewX ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, skewX: v } }, false)} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Skew Y °<NumericInput className="mt-1" value={Number(selectedObj.config.skewY ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, skewY: v } }, false)} /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className="fg-btn" style={{ height: 32, fontSize: 12 }} onClick={() => updateObject(selectedObj.id, { config: { ...selectedObj.config, flipX: !selectedObj.config.flipX } }, false)}>Flip X</button>
                    <button type="button" className="fg-btn" style={{ height: 32, fontSize: 12 }} onClick={() => updateObject(selectedObj.id, { config: { ...selectedObj.config, flipY: !selectedObj.config.flipY } }, false)}>Flip Y</button>
                  </div>
                  {selectedObj.kind === "reticle" && (
                    <div className="mt-3 flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Lock exact screen center</span>
                      <ToggleSwitch checked={selectedObj.centerLocked} onChange={(v) => updateObject(selectedObj.id, { centerLocked: v })} label="Lock exact screen center" />
                    </div>
                  )}
                </div>

                {["text", "clock", "metric", "widget"].includes(selectedObj.kind) && (
                  <div className="fg-section space-y-2.5">
                    <div className="fg-section-title">Typography & Spacing</div>
                    {selectedObj.kind === "text" && (
                      <textarea
                        className="fg-input"
                        style={{ height: 64, padding: "8px 10px", resize: "vertical" }}
                        value={String(selectedObj.config.text ?? "")}
                        onChange={(e) => updateObject(selectedObj.id, { config: { ...selectedObj.config, text: e.target.value } }, false)}
                        placeholder="Enter text…"
                      />
                    )}
                    <CustomSelect
                      value={selectedObj.typography.fontFamily}
                      options={[
                        { value: "Poppins", label: "Poppins" },
                        { value: "Segoe UI", label: "Segoe UI" },
                        { value: "Cascadia Mono", label: "Cascadia Mono" },
                        { value: "Georgia", label: "Georgia" },
                        { value: "Impact", label: "Impact" },
                      ]}
                      onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, fontFamily: v } }, false)}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>Size<NumericInput className="mt-1" min={1} value={selectedObj.typography.fontSize} onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, fontSize: Math.max(1, v) } }, false)} /></label>
                      <div className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>
                        <div className="mb-1">Weight</div>
                        <CustomSelect
                          value={String(selectedObj.typography.fontWeight)}
                          options={[
                            { value: "400", label: "Regular" },
                            { value: "500", label: "Medium" },
                            { value: "600", label: "Semibold" },
                            { value: "700", label: "Bold" },
                          ]}
                          onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, fontWeight: Number(v) } }, false)}
                        />
                      </div>
                      <label className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>Line Space<NumericInput className="mt-1" min={0.1} value={selectedObj.typography.lineHeight} onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, lineHeight: Math.max(0.1, v) } }, false)} /></label>
                      <label className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>Letter Space<NumericInput className="mt-1" value={selectedObj.typography.letterSpacing} onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, letterSpacing: v } }, false)} /></label>
                      <label className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>Word Space<NumericInput className="mt-1" value={Number(selectedObj.config.wordSpacing ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, wordSpacing: v } }, false)} /></label>
                      <div className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>
                        <div className="mb-1">Align</div>
                        <CustomSelect
                          value={selectedObj.typography.textAlign}
                          options={[
                            { value: "left", label: "Left" },
                            { value: "center", label: "Center" },
                            { value: "right", label: "Right" },
                          ]}
                          onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, textAlign: v as typeof selectedObj.typography.textAlign } }, false)}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Italic</span>
                      <ToggleSwitch checked={selectedObj.typography.fontStyle === "italic"} onChange={(v) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, fontStyle: v ? "italic" : "normal" } }, false)} label="Italic" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Underline</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.underline)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, underline: v } }, false)} label="Underline" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Strikethrough</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.strikethrough)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, strikethrough: v } }, false)} label="Strikethrough" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Text Shadow</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.textShadow)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, textShadow: v } }, false)} label="Text Shadow" />
                    </div>
                    <div className="text-[11.5px]" style={{ color: "var(--text-muted)" }}>
                      <div className="mb-1">Text Case</div>
                      <CustomSelect
                        value={String(selectedObj.config.textTransform ?? "none")}
                        options={[
                          { value: "none", label: "Normal" },
                          { value: "uppercase", label: "UPPERCASE" },
                          { value: "lowercase", label: "lowercase" },
                          { value: "capitalize", label: "Capitalize" },
                        ]}
                        onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, textTransform: v } }, false)}
                      />
                    </div>
                    <ColorPicker
                      value={selectedObj.typography.textColor}
                      onChange={(hex) => updateObject(selectedObj.id, { typography: { ...selectedObj.typography, textColor: hex } }, false)}
                    />
                  </div>
                )}

                {selectedObj.kind === "clock" && (
                  <div className="fg-section space-y-2.5">
                    <div className="fg-section-title">Clock Options</div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>24-Hour Format</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.use24h ?? true)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, use24h: v } })} label="24-Hour Format" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Show Seconds</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.showSeconds ?? false)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, showSeconds: v } })} label="Show Seconds" />
                    </div>
                  </div>
                )}

                {selectedObj.kind === "metric" && selectedObj.subtype !== "multi-panel" && selectedObj.subtype !== "table" && (
                  <div className="fg-section space-y-2.5">
                    <div className="fg-section-title">Metric Source</div>
                    <CustomSelect
                      value={String(selectedObj.config.metricId ?? "cpu.usage")}
                      options={ALL_METRIC_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                      onChange={(val) => updateObject(selectedObj.id, { config: { ...selectedObj.config, metricId: val } })}
                    />
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Show Label</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.showLabel ?? true)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, showLabel: v } }, false)} label="Show Label" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Show Units</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.showUnits ?? true)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, showUnits: v } }, false)} label="Show Units" />
                    </div>
                    <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Show Source</span>
                      <ToggleSwitch checked={Boolean(selectedObj.config.showSource ?? false)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, showSource: v } }, false)} label="Show Source" />
                    </div>
                  </div>
                )}

                <div className="fg-section space-y-3">
                  <div className="fg-section-title">Background & Fill</div>
                  <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                    <span>Show Background</span>
                    <ToggleSwitch
                      checked={selectedObj.appearance.background !== "transparent" && selectedObj.appearance.background !== "none"}
                      onChange={(on) =>
                        updateObject(
                          selectedObj.id,
                          {
                            appearance: {
                              ...selectedObj.appearance,
                              background: on ? "rgba(20, 22, 28, 0.88)" : "transparent",
                            },
                          },
                          false,
                        )
                      }
                      label="Show Background"
                    />
                  </div>
                  {selectedObj.appearance.background !== "transparent" && selectedObj.appearance.background !== "none" && (
                    <>
                      <ColorPicker
                        value={selectedObj.appearance.background}
                        onChange={(hex) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, background: hex } }, false)}
                      />
                      <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                        <span>Gradient Background</span>
                        <ToggleSwitch checked={Boolean(selectedObj.config.gradientEnabled)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, gradientEnabled: v } }, false)} label="Gradient Background" />
                      </div>
                      {Boolean(selectedObj.config.gradientEnabled) && (
                        <div className="space-y-2">
                          <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Angle (°)<NumericInput className="mt-1" value={Number(selectedObj.config.gradientAngle ?? 135)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, gradientAngle: v } }, false)} /></label>
                          <ColorPicker value={String(selectedObj.config.gradientColor2 ?? "#1890ff")} onChange={(hex) => updateObject(selectedObj.id, { config: { ...selectedObj.config, gradientColor2: hex } }, false)} />
                        </div>
                      )}
                    </>
                  )}
                  <div className="pt-1 text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Primary / Accent Color</div>
                  <ColorPicker
                    value={selectedObj.appearance.primaryColor}
                    onChange={(hex) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, primaryColor: hex, ...(selectedObj.kind === "shape" ? { background: hex } : {}) } }, false)}
                  />
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[12px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Opacity</span>
                      <span className="tabular-nums font-medium">{Math.round(selectedObj.appearance.opacity * 100)}%</span>
                    </div>
                    <CustomSlider
                      value={selectedObj.appearance.opacity}
                      min={0.05}
                      max={1}
                      step={0.05}
                      onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, opacity: v } }, false)}
                    />
                  </div>
                </div>

                <div className="fg-section space-y-2.5">
                  <div className="fg-section-title">Stroke / Border</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Width (px)<NumericInput className="mt-1" min={0} max={20} value={selectedObj.appearance.borderThickness} onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, borderThickness: v } }, false)} /></label>
                    <div className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>
                      <div className="mb-1">Style</div>
                      <CustomSelect
                        value={selectedObj.appearance.borderStyle}
                        options={[
                          { value: "solid", label: "Solid" },
                          { value: "dashed", label: "Dashed" },
                          { value: "dotted", label: "Dotted" },
                          { value: "none", label: "None" },
                        ]}
                        onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, borderStyle: v as typeof selectedObj.appearance.borderStyle } }, false)}
                      />
                    </div>
                  </div>
                  <ColorPicker
                    value={selectedObj.appearance.borderColor}
                    onChange={(hex) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, borderColor: hex } }, false)}
                  />
                </div>

                <div className="fg-section space-y-3">
                  <div className="fg-section-title">Effects & Animation</div>
                  <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                    <span>Drop Shadow</span>
                    <ToggleSwitch
                      checked={selectedObj.appearance.shadowEnabled}
                      onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, shadowEnabled: v } }, false)}
                      label="Drop Shadow"
                    />
                  </div>
                  {selectedObj.appearance.shadowEnabled && (
                    <>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[12px]" style={{ color: "var(--text-secondary)" }}>
                          <span>Shadow Blur</span>
                          <span className="tabular-nums">{selectedObj.appearance.shadowBlur}px</span>
                        </div>
                        <CustomSlider
                          value={selectedObj.appearance.shadowBlur}
                          min={0}
                          max={48}
                          step={1}
                          onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, shadowBlur: v } }, false)}
                        />
                      </div>
                      <ColorPicker
                        value={selectedObj.appearance.shadowColor}
                        onChange={(hex) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, shadowColor: hex } }, false)}
                      />
                    </>
                  )}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[12px]" style={{ color: "var(--text-secondary)" }}>
                      <span>Backdrop Blur</span>
                      <span className="tabular-nums">{selectedObj.appearance.backdropBlur}px</span>
                    </div>
                    <CustomSlider
                      value={selectedObj.appearance.backdropBlur}
                      min={0}
                      max={24}
                      step={1}
                      onChange={(v) => updateObject(selectedObj.id, { appearance: { ...selectedObj.appearance, backdropBlur: v } }, false)}
                    />
                  </div>
                  <div className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>
                    <div className="mb-1">Blend Mode</div>
                    <CustomSelect
                      value={String(selectedObj.config.blendMode ?? "normal")}
                      options={[
                        { value: "normal", label: "Normal" },
                        { value: "screen", label: "Screen" },
                        { value: "multiply", label: "Multiply" },
                        { value: "overlay", label: "Overlay" },
                        { value: "lighten", label: "Lighten" },
                        { value: "difference", label: "Difference" },
                      ]}
                      onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, blendMode: v } }, false)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Outline Width<NumericInput className="mt-1" min={0} value={Number(selectedObj.config.outlineWidth ?? 0)} onChange={(v) => updateObject(selectedObj.id, { config: { ...selectedObj.config, outlineWidth: Math.max(0, v) } }, false)} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Outline Color<input type="text" className="fg-input mt-1 font-mono" value={String(selectedObj.config.outlineColor ?? "#1890ff")} onChange={(e) => updateObject(selectedObj.id, { config: { ...selectedObj.config, outlineColor: e.target.value } }, false)} /></label>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>Animation</div>
                    <CustomSelect
                      value={selectedObj.animation.style}
                      options={[
                        { value: "none", label: "None" },
                        { value: "pulse", label: "Pulse" },
                        { value: "fade", label: "Fade" },
                        { value: "breathe", label: "Breathe" },
                        { value: "spin", label: "Spin" },
                      ]}
                      onChange={(v) => updateObject(selectedObj.id, { animation: { ...selectedObj.animation, enabled: v !== "none", style: v as typeof selectedObj.animation.style } }, false)}
                    />
                  </div>
                  {selectedObj.animation.style !== "none" && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Duration (ms)<NumericInput className="mt-1" min={50} value={selectedObj.animation.durationMs} onChange={(v) => updateObject(selectedObj.id, { animation: { ...selectedObj.animation, durationMs: Math.round(v) } }, false)} /></label>
                      <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Speed (x)<NumericInput className="mt-1" min={0.05} value={selectedObj.animation.speed} onChange={(v) => updateObject(selectedObj.id, { animation: { ...selectedObj.animation, speed: v } }, false)} /></label>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="fg-section">
                  <div className="fg-section-title">Target Display</div>
                  <CustomSelect
                    value={runtime?.activeMonitorId ?? monitor.id}
                    options={monitors.map((m) => ({
                      value: m.id,
                      label: m.name,
                      hint: `${m.width}×${m.height} · ${m.refreshRate}Hz`,
                    }))}
                    onChange={(id) => void api.setActiveMonitor(id).then(setRuntime).catch((err) => addToast("error", extractErrorMessage(err)))}
                  />
                </div>
                <div className="fg-section space-y-3">
                  <div className="fg-section-title">Layout Grid</div>
                  <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                    <span>Show Grid</span>
                    <ToggleSwitch checked={profile.grid.visible} onChange={(v) => updateGrid({ visible: v })} label="Show Grid" />
                  </div>
                  <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                    <span>Snap to Grid</span>
                    <ToggleSwitch checked={profile.grid.snapToGrid} onChange={(v) => updateGrid({ snapToGrid: v })} label="Snap to Grid" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Spacing X<NumericInput className="mt-1" min={8} max={1000} value={profile.grid.spacingX} onChange={(v) => updateGrid({ spacingX: v })} /></label>
                    <label className="text-[11.5px] font-medium" style={{ color: "var(--text-muted)" }}>Spacing Y<NumericInput className="mt-1" min={8} max={1000} value={profile.grid.spacingY} onChange={(v) => updateGrid({ spacingY: v })} /></label>
                  </div>
                  <CustomSelect
                    value=""
                    placeholder="Apply Grid Preset…"
                    options={GRID_PRESETS.map((p) => ({ value: p.label, label: p.label }))}
                    onChange={(label) => {
                      const p = GRID_PRESETS.find((x) => x.label === label);
                      if (p) updateGrid(p.config);
                    }}
                  />
                </div>
                <div className="fg-section space-y-2.5">
                  <div className="fg-section-title">Smoothness Engine</div>
                  <CustomSelect
                    value={config.smoothness.profile}
                    options={[
                      { value: "low", label: "Low", hint: "30 FPS target" },
                      { value: "balanced", label: "Balanced", hint: "60 FPS target" },
                      { value: "smooth", label: "Smooth", hint: "120 FPS target" },
                      { value: "adaptive", label: "Adaptive", hint: "Matches display Hz" },
                    ]}
                    onChange={(v) => mutateConfig((d) => { d.smoothness.profile = v as SmoothnessProfile; })}
                  />
                </div>
              </>
            )}
          </>
        )}

        {rightTab === "telemetry" && (
          <div className="p-4 space-y-4">
            <button
              type="button"
              className="fg-btn fg-btn-primary w-full"
              onClick={() => {
                setRefreshingProv(true);
                void api
                  .getTelemetrySnapshot()
                  .then((snap) => {
                    setTelemetry(snap);
                    addToast("success", "Providers & telemetry refreshed.");
                  })
                  .catch((e) => addToast("error", extractErrorMessage(e)))
                  .finally(() => setTimeout(() => setRefreshingProv(false), 300));
              }}
            >
              <RefreshCw size={15} className={refreshingProv ? "animate-spin" : ""} />
              {refreshingProv ? "Refreshing…" : "Refresh Providers"}
            </button>
            <div className="space-y-2">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Live System Readings</div>
              {telemetry?.metrics.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px]" style={{ background: "var(--bg-input)" }}>
                  <span style={{ color: "var(--text-secondary)" }}>{m.displayName}</span>
                  <span className="tabular-nums font-semibold">{m.available && m.value !== null ? `${m.value} ${m.unit}` : "N/A"}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Providers</div>
              {telemetry?.providers.map((p) => {
                const toggleKey =
                  p.id === "windows_native"
                    ? "enableWindowsNative"
                    : p.id === "amd_adlx"
                      ? "enableAmdAdlx"
                      : p.id === "nvidia_nvapi"
                        ? "enableNvidiaNvapi"
                        : p.id === "rtss"
                          ? "enableRtss"
                          : "enableHwinfo";
                const canInstall = p.id !== "windows_native";
                return (
                  <div key={p.id} className="rounded-xl border p-3 text-[12px] space-y-2" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)" }}>
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{p.displayName}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="uppercase text-[10.5px]" style={{ color: p.status === "connected" ? "var(--ok)" : p.status === "detected" ? "var(--accent)" : "var(--warn)" }}>{p.status}</span>
                        <ToggleSwitch
                          checked={config.telemetry[toggleKey]}
                          onChange={(v) => mutateConfig((d) => { d.telemetry[toggleKey] = v; })}
                          label={`Toggle ${p.displayName}`}
                        />
                      </div>
                    </div>
                    <p className="text-[11.5px] leading-snug" style={{ color: "var(--text-muted)" }}>{p.detail}</p>
                    {canInstall && (
                      <button
                        type="button"
                        className="fg-btn w-full"
                        style={{ height: 32, fontSize: 12 }}
                        onClick={() =>
                          void api
                            .openProviderPage(p.id)
                            .then(() => addToast("info", `Opened official ${p.displayName} download page.`))
                            .catch((err) => addToast("error", extractErrorMessage(err)))
                        }
                      >
                        <ExternalLink size={14} />
                        {p.available ? "Official Drivers / Updates" : `Download ${p.displayName}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {rightTab === "export" && (
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <button type="button" className="fg-btn fg-btn-primary w-full" style={{ height: 40 }} onClick={() => void saveNow()}>
                <Save size={16} /> Save Configuration
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="fg-btn" onClick={() => void handleImport()}><Upload size={16} /> Import</button>
                <button type="button" className="fg-btn" onClick={() => void handleExport()}><Download size={16} /> Export</button>
              </div>
            </div>

            <div className="space-y-2.5 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                <span>Autosave</span>
                <ToggleSwitch checked={config.preferences.autosave} onChange={(v) => mutateConfig((d) => { d.preferences.autosave = v; }, false)} label="Autosave" />
              </div>
              <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                <span>Minimize to Tray</span>
                <ToggleSwitch checked={config.preferences.minimizeToTray} onChange={(v) => mutateConfig((d) => { d.preferences.minimizeToTray = v; })} label="Minimize to Tray" />
              </div>
              <div className="flex items-center justify-between text-[13px]" style={{ color: "var(--text-secondary)" }}>
                <span>Start with Windows</span>
                <ToggleSwitch checked={config.preferences.startWithWindows} onChange={(v) => void handleAutostart(v)} label="Start with Windows" />
              </div>
            </div>

            <div className="border-t pt-3 space-y-2.5" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Global Shortcuts</div>
              {(draftShortcuts.length ? draftShortcuts : config.shortcuts).map((sc, idx) => {
                const st = shortcutStatuses.find((s) => s.action === sc.action);
                return (
                  <div key={sc.action} className="space-y-1.5 rounded-xl p-2.5" style={{ background: "var(--bg-input)" }}>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium">{sc.label}</span>
                      <span className="font-semibold" style={{ color: st?.registered ? "var(--ok)" : "var(--warn)" }}>{st?.registered ? "Active" : "Off"}</span>
                    </div>
                    <input
                      type="text"
                      className="fg-input font-mono"
                      style={{ background: "var(--bg-panel)" }}
                      value={sc.accelerator}
                      onChange={(e) => {
                        const next = [...(draftShortcuts.length ? draftShortcuts : config.shortcuts)];
                        next[idx] = { ...next[idx], accelerator: e.target.value };
                        setDraftShortcuts(next);
                      }}
                    />
                  </div>
                );
              })}
              <button type="button" className="fg-btn w-full" onClick={() => void handleSaveShortcuts()}>Apply Shortcuts</button>
            </div>

            <div className="border-t pt-3 space-y-2" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                <Server size={13} /> Local MCP Server
              </div>
              <div className="rounded-xl border p-3 space-y-2 text-[12px]" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)" }}>
                <div className="flex items-center justify-between">
                  <span className="font-medium">Endpoint</span>
                  <span className="text-[11px] font-semibold" style={{ color: "var(--ok)" }}>ONLINE · 11 TOOLS</span>
                </div>
                <div className="truncate font-mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  http://127.0.0.1:47821/mcp
                </div>
                <button
                  type="button"
                  className="fg-btn w-full"
                  style={{ height: 32, fontSize: 12 }}
                  onClick={() => {
                    void navigator.clipboard.writeText("http://127.0.0.1:47821/mcp");
                    addToast("success", "MCP endpoint copied.");
                  }}
                >
                  <Copy size={13} /> Copy MCP URL
                </button>
              </div>
            </div>

            <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              {!confirmReset ? (
                <button type="button" className="fg-btn w-full text-red-300" onClick={() => setConfirmReset(true)}><RotateCcw size={16} /> Reset Defaults</button>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className="fg-btn flex-1" onClick={() => setConfirmReset(false)}>Cancel</button>
                  <button type="button" className="fg-btn flex-1 !bg-[#ef4444] !border-[#ef4444] text-white" onClick={() => { setConfirmReset(false); void resetAll(); }}>Confirm</button>
                </div>
              )}
              <div className="mt-4 text-center text-[11.5px]" style={{ color: "var(--text-muted)" }}>
                CatClaws v0.1.0 · By Narotech Studio
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
