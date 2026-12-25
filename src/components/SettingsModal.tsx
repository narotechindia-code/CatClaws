import React, { useState } from "react";
import { disable as disableAutostart, enable as enableAutostart } from "@tauri-apps/plugin-autostart";
import { Clock, Copy, Palette, RefreshCw, Save, Server, X } from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import { extractErrorMessage } from "../utils/ipc";
import { ColorPicker, CustomSelect, NumericInput, ToggleSwitch } from "./ui/Controls";

export interface AppUiPrefs {
  theme: "obsidian" | "midnight" | "graphite" | "amoled";
  accent: string;
  appFont: string;
  uiScale: number;
  reduceMotion: boolean;
  scheduleEnabled: boolean;
  scheduleStart: string;
  scheduleEnd: string;
}

const PREFS_KEY = "catclaws.ui.prefs.v1";

export function loadUiPrefs(): AppUiPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...defaultUiPrefs(), ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaultUiPrefs();
}

export function defaultUiPrefs(): AppUiPrefs {
  return {
    theme: "obsidian",
    accent: "#1890ff",
    appFont: "Poppins",
    uiScale: 1,
    reduceMotion: false,
    scheduleEnabled: false,
    scheduleStart: "18:00",
    scheduleEnd: "23:59",
  };
}

export function saveUiPrefs(p: AppUiPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(p));
}

export function applyUiPrefs(p: AppUiPrefs) {
  const root = document.documentElement;
  const themes: Record<AppUiPrefs["theme"], { canvas: string; panel: string; title: string; input: string; elevated: string }> = {
    obsidian: { canvas: "#0b0c0f", panel: "#17191f", title: "#131418", input: "#101216", elevated: "#20232b" },
    midnight: { canvas: "#070b14", panel: "#0f172a", title: "#0b1120", input: "#090e1a", elevated: "#17223a" },
    graphite: { canvas: "#121316", panel: "#1e2024", title: "#17181c", input: "#141518", elevated: "#272a30" },
    amoled: { canvas: "#000000", panel: "#0a0a0c", title: "#050507", input: "#040406", elevated: "#141418" },
  };
  const t = themes[p.theme] ?? themes.obsidian;
  root.style.setProperty("--bg-canvas", t.canvas);
  root.style.setProperty("--bg-panel", t.panel);
  root.style.setProperty("--bg-titlebar", t.title);
  root.style.setProperty("--bg-input", t.input);
  root.style.setProperty("--bg-elevated", t.elevated);
  root.style.setProperty("--accent", p.accent || "#1890ff");
  root.style.setProperty("--accent-hover", p.accent || "#359eff");
  root.style.setProperty("--font-sans", `"${p.appFont}", "Segoe UI", system-ui, sans-serif`);
  root.style.fontSize = `${Math.round(13.5 * (p.uiScale || 1) * 10) / 10}px`;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  uiPrefs: AppUiPrefs;
  onChangeUiPrefs: (next: AppUiPrefs) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, uiPrefs, onChangeUiPrefs }) => {
  const { config, runtime, mutateConfig, saveNow, addToast } = useCatClawsStore();
  const [tab, setTab] = useState<"theme" | "save" | "schedule" | "mcp" | "updates">("theme");
  const [updateMsg, setUpdateMsg] = useState<string>("Current version: v0.1.0");
  const [checking, setChecking] = useState(false);

  if (!open || !config) return null;

  const setPref = <K extends keyof AppUiPrefs>(key: K, val: AppUiPrefs[K]) => {
    const next = { ...uiPrefs, [key]: val };
    onChangeUiPrefs(next);
  };

  const handleAutostart = async (checked: boolean) => {
    try {
      if (checked) await enableAutostart();
      else await disableAutostart();
      mutateConfig((d) => { d.preferences.startWithWindows = checked; });
      addToast("info", checked ? "Startup enabled." : "Startup disabled.");
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const handleCheckUpdate = async () => {
    const repo = config.preferences.updaterRepo.trim();
    if (!repo) {
      setUpdateMsg("Set your GitHub owner/repo below to check live releases.");
      return;
    }
    setChecking(true);
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          "User-Agent": "CatClaws-Updater/1.0",
          Accept: "application/vnd.github+json",
        },
      });
      if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
      const data = (await res.json()) as { tag_name?: string; html_url?: string };
      setUpdateMsg(`Latest release: ${data.tag_name ?? "unknown"} (you are on v0.1.0)`);
    } catch (e) {
      setUpdateMsg(`Check failed: ${extractErrorMessage(e)}`);
    } finally {
      setChecking(false);
    }
  };

  const tabs: Array<{ id: typeof tab; label: string; icon: React.ReactNode }> = [
    { id: "theme", label: "Theme & Font", icon: <Palette size={16} /> },
    { id: "save", label: "Save & Startup", icon: <Save size={16} /> },
    { id: "schedule", label: "Schedule", icon: <Clock size={16} /> },
    { id: "mcp", label: "MCP Server", icon: <Server size={16} /> },
    { id: "updates", label: "Version & Updates", icon: <RefreshCw size={16} /> },
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-md p-6" role="dialog" aria-modal="true">
      <div className="fg-panel fg-animate-pop flex h-[620px] w-[860px] max-w-[95vw] overflow-hidden" style={{ background: "var(--bg-panel)", fontFamily: "var(--font-sans)", borderRadius: 18 }}>
        <nav className="w-[230px] shrink-0 border-r p-4 space-y-1.5" style={{ background: "var(--bg-titlebar)", borderColor: "var(--border-subtle)" }}>
          <div className="px-3 py-2 text-[12px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Settings
          </div>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[13.5px] font-medium transition-all"
              style={{
                background: tab === t.id ? "var(--accent-soft)" : "transparent",
                color: tab === t.id ? "#8fd0ff" : "var(--text-secondary)",
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>

        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex h-16 shrink-0 items-center justify-between border-b px-6" style={{ borderColor: "var(--border-subtle)" }}>
            <h2 className="text-[17px] font-semibold">{tabs.find((t) => t.id === tab)?.label}</h2>
            <button type="button" className="fg-btn-icon" onClick={onClose} aria-label="Close settings">
              <X size={19} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {tab === "theme" && (
              <>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>1. Theme Preset</div>
                  <CustomSelect
                    value={uiPrefs.theme}
                    options={[
                      { value: "obsidian", label: "Obsidian Dark (Default)" },
                      { value: "midnight", label: "Midnight Blue" },
                      { value: "graphite", label: "Graphite Studio" },
                      { value: "amoled", label: "AMOLED Black" },
                    ]}
                    onChange={(v) => setPref("theme", v as AppUiPrefs["theme"])}
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>2. Accent Color</div>
                  <ColorPicker value={uiPrefs.accent} onChange={(hex) => setPref("accent", hex)} />
                </div>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>3. Application Font</div>
                  <CustomSelect
                    value={uiPrefs.appFont}
                    options={[
                      { value: "Poppins", label: "Poppins (Bundled)" },
                      { value: "Segoe UI", label: "Segoe UI" },
                      { value: "Cascadia Mono", label: "Cascadia Mono" },
                      { value: "system-ui", label: "System Default" },
                    ]}
                    onChange={(v) => setPref("appFont", v)}
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>4. UI Text Scale</div>
                  <CustomSelect
                    value={String(uiPrefs.uiScale)}
                    options={[
                      { value: "0.9", label: "Compact (90%)" },
                      { value: "1", label: "Normal (100%)" },
                      { value: "1.1", label: "Large (110%)" },
                      { value: "1.2", label: "Extra Large (120%)" },
                    ]}
                    onChange={(v) => setPref("uiScale", Number(v))}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>5. Reduce UI Motion</span>
                  <ToggleSwitch checked={uiPrefs.reduceMotion} onChange={(v) => setPref("reduceMotion", v)} label="Reduce Motion" />
                </div>
              </>
            )}

            {tab === "save" && (
              <>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>6. Autosave Changes</span>
                  <ToggleSwitch checked={config.preferences.autosave} onChange={(v) => mutateConfig((d) => { d.preferences.autosave = v; }, false)} label="Autosave" />
                </div>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>7. Autosave Delay (ms)</div>
                  <NumericInput min={300} max={10000} value={config.preferences.autosaveDebounceMs} onChange={(v) => mutateConfig((d) => { d.preferences.autosaveDebounceMs = Math.round(v); }, false)} />
                </div>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>8. Restore Previous Session</span>
                  <ToggleSwitch checked={config.preferences.restorePreviousSession} onChange={(v) => mutateConfig((d) => { d.preferences.restorePreviousSession = v; })} label="Restore Session" />
                </div>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>9. Minimize to Tray on Close</span>
                  <ToggleSwitch checked={config.preferences.minimizeToTray} onChange={(v) => mutateConfig((d) => { d.preferences.minimizeToTray = v; })} label="Minimize to Tray" />
                </div>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>10. Start Overlay on Launch</span>
                  <ToggleSwitch checked={config.preferences.startOverlayOnLaunch} onChange={(v) => mutateConfig((d) => { d.preferences.startOverlayOnLaunch = v; })} label="Start Overlay on Launch" />
                </div>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>11. Start with Windows</span>
                  <ToggleSwitch checked={config.preferences.startWithWindows} onChange={(v) => void handleAutostart(v)} label="Start with Windows" />
                </div>
                {runtime && (
                  <div className="rounded-xl border p-3 text-[12px]" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)", color: "var(--text-secondary)" }}>
                    <div>12. Default Save Mode: <strong>{runtime.isPortable ? "Portable (./data/)" : "Installed (%APPDATA%\\CatClaws)"}</strong></div>
                    <div className="mt-1 truncate text-[11px]" style={{ color: "var(--text-muted)" }}>{runtime.storageDir}</div>
                  </div>
                )}
                <button type="button" className="fg-btn fg-btn-primary w-full" onClick={() => void saveNow()}>
                  <Save size={16} /> Save Now
                </button>
              </>
            )}

            {tab === "schedule" && (
              <>
                <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ background: "var(--bg-input)" }}>
                  <span>13. Enable Automatic Overlay Schedule</span>
                  <ToggleSwitch checked={uiPrefs.scheduleEnabled} onChange={(v) => setPref("scheduleEnabled", v)} label="Enable Schedule" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>14. Auto-Show Time</div>
                    <input type="time" className="fg-input" value={uiPrefs.scheduleStart} onChange={(e) => setPref("scheduleStart", e.target.value)} />
                  </div>
                  <div>
                    <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>15. Auto-Hide Time</div>
                    <input type="time" className="fg-input" value={uiPrefs.scheduleEnd} onChange={(e) => setPref("scheduleEnd", e.target.value)} />
                  </div>
                </div>
                <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  When enabled, CatClaws automatically shows the overlay during your scheduled window and hides it outside those hours.
                </p>
              </>
            )}

            {tab === "mcp" && (
              <div className="space-y-3">
                <div className="rounded-xl border p-4 space-y-2" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)" }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">16. Localhost MCP Server</span>
                    <span className="text-[11px] font-semibold" style={{ color: "var(--ok)" }}>ONLINE · 11 TOOLS</span>
                  </div>
                  <div className="font-mono text-[12px]" style={{ color: "var(--text-secondary)" }}>
                    http://127.0.0.1:47821/mcp
                  </div>
                  <button
                    type="button"
                    className="fg-btn w-full"
                    onClick={() => {
                      void navigator.clipboard.writeText("http://127.0.0.1:47821/mcp");
                      addToast("success", "MCP URL copied.");
                    }}
                  >
                    <Copy size={15} /> Copy MCP Endpoint
                  </button>
                </div>
                <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  Bound strictly to 127.0.0.1 for local AI/automation clients. Never exposed to the internet.
                </p>
              </div>
            )}

            {tab === "updates" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-xl p-4" style={{ background: "var(--bg-input)" }}>
                  <img src="/logo.png" alt="CatClaws" className="h-12 w-12 rounded-xl object-contain" />
                  <div>
                    <div className="text-[15px] font-semibold">CatClaws v0.1.0</div>
                    <div className="text-[12px]" style={{ color: "var(--text-muted)" }}>By Narotech Studio · {updateMsg}</div>
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[12.5px] font-medium" style={{ color: "var(--text-secondary)" }}>GitHub Releases Repository (owner/repo)</div>
                  <input
                    type="text"
                    className="fg-input font-mono"
                    placeholder="narotechindia-code/CatClaws"
                    value={config.preferences.updaterRepo}
                    onChange={(e) => mutateConfig((d) => { d.preferences.updaterRepo = e.target.value; }, false)}
                  />
                </div>
                <button type="button" className="fg-btn fg-btn-primary w-full" disabled={checking} onClick={() => void handleCheckUpdate()}>
                  <RefreshCw size={16} className={checking ? "animate-spin" : ""} />
                  {checking ? "Checking…" : "Check for Updates"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
