import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import type {
  CatClawsConfig,
  MonitorInfo,
  OverlayMode,
  OverlayRuntimeState,
  ShortcutBinding,
  ShortcutStatus,
  TelemetrySnapshot,
} from "../types/catclaws";

export const api = {
  getConfig: () => invoke<CatClawsConfig>("get_config"),
  saveConfig: (config: CatClawsConfig) => invoke<void>("save_config", { config }),
  updateConfigLive: (config: CatClawsConfig) => invoke<void>("update_config_live", { config }),
  resetConfig: () => invoke<CatClawsConfig>("reset_config"),
  importConfig: (rawJson: string) => invoke<CatClawsConfig>("import_config", { rawJson }),
  exportConfigToFile: (filePath: string) => invoke<void>("export_config_to_file", { filePath }),
  getMonitors: () => invoke<MonitorInfo[]>("get_monitors"),
  setActiveMonitor: (monitorId: string) => invoke<OverlayRuntimeState>("set_active_monitor", { monitorId }),
  getRuntimeState: () => invoke<OverlayRuntimeState>("get_runtime_state"),
  setOverlayVisible: (visible: boolean) => invoke<OverlayRuntimeState>("set_overlay_visible_cmd", { visible }),
  setOverlayPaused: (paused: boolean) => invoke<OverlayRuntimeState>("set_overlay_paused_cmd", { paused }),
  setOverlayEnabled: (enabled: boolean) => invoke<OverlayRuntimeState>("set_overlay_enabled_cmd", { enabled }),
  setOverlayMode: (mode: OverlayMode) => invoke<OverlayRuntimeState>("set_overlay_mode_cmd", { mode }),
  getTelemetrySnapshot: () => invoke<TelemetrySnapshot>("get_telemetry_snapshot"),
  getShortcutStatuses: () => invoke<ShortcutStatus[]>("get_shortcut_statuses"),
  saveShortcuts: (shortcuts: ShortcutBinding[]) => invoke<ShortcutStatus[]>("save_shortcuts", { shortcuts }),
  allowMediaFile: (filePath: string) => invoke<string>("allow_media_file", { filePath }),
  hideEditor: () => invoke<void>("hide_editor"),
  getMcpInfo: () => invoke<{ enabled: boolean; endpoint: string; healthUrl: string; toolsCount: number }>("get_mcp_info"),
  openProviderPage: (providerId: string) => invoke<string>("open_provider_page", { providerId }),
  toAssetUrl: (filePath: string) => convertFileSrc(filePath),
};

export function extractErrorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return "An unexpected error occurred.";
}
