export type OverlayMode = "click_through" | "interactive";
export type SmoothnessProfile = "low" | "balanced" | "smooth" | "adaptive";
export type ResourceKind = "shape" | "reticle" | "image" | "video" | "audio" | "metric" | "text" | "clock" | "widget";
export type ProviderId = "windows_native" | "amd_adlx" | "nvidia_nvapi" | "rtss" | "hwinfo";
export type EditorTool = "select" | "hand";

export interface MonitorInfo {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  workX: number;
  workY: number;
  workWidth: number;
  workHeight: number;
  dpi: number;
  scaleFactor: number;
  refreshRate: number;
  isPrimary: boolean;
}

export interface GridConfig {
  visible: boolean;
  showHorizontal: boolean;
  showVertical: boolean;
  spacingX: number;
  spacingY: number;
  color: string;
  opacity: number;
  thickness: number;
  style: "solid" | "dashed";
  snapToGrid: boolean;
}

export interface ObjectAppearance {
  primaryColor: string;
  secondaryColor: string;
  opacity: number;
  background: string;
  borderRadius: number;
  borderColor: string;
  borderThickness: number;
  borderStyle: "solid" | "dashed" | "dotted" | "none";
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  backdropBlur: number;
}

export interface ObjectTypography {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: "normal" | "italic";
  textAlign: "left" | "center" | "right";
  lineHeight: number;
  letterSpacing: number;
  textColor: string;
}

export interface ObjectAnimation {
  enabled: boolean;
  style: "none" | "pulse" | "fade" | "spin" | "breathe";
  durationMs: number;
  speed: number;
  looping: boolean;
}

export interface OverlayObject {
  id: string;
  layerId: string;
  name: string;
  kind: ResourceKind;
  subtype: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  locked: boolean;
  pinned: boolean;
  centerLocked: boolean;
  zIndex: number;
  appearance: ObjectAppearance;
  typography: ObjectTypography;
  animation: ObjectAnimation;
  config: Record<string, unknown>;
}

export interface Layer {
  id: string;
  name: string;
  layerType: string;
  parentId: string | null;
  visible: boolean;
  locked: boolean;
  pinned: boolean;
  opacity: number;
  color: string;
  zIndex: number;
}

export interface OverlayProfile {
  id: string;
  name: string;
  monitorId: string | null;
  layers: Layer[];
  objects: OverlayObject[];
  grid: GridConfig;
  updatedAt: string;
}

export interface ShortcutBinding {
  action: string;
  label: string;
  accelerator: string;
  enabled: boolean;
}

export interface ShortcutStatus {
  action: string;
  accelerator: string;
  registered: boolean;
  error: string | null;
}

export interface SmoothnessSettings {
  enabled: boolean;
  profile: SmoothnessProfile;
  suspendHidden: boolean;
  pauseInactiveAnimations: boolean;
  maxHistorySamples: number;
}

export interface TelemetrySettings {
  pollIntervalMs: number;
  rtssIntervalMs: number;
  enableWindowsNative: boolean;
  enableAmdAdlx: boolean;
  enableNvidiaNvapi: boolean;
  enableRtss: boolean;
  enableHwinfo: boolean;
  gpuPriority: "auto" | "adlx" | "nvapi" | "hwinfo";
}

export interface AppPreferences {
  autosave: boolean;
  autosaveDebounceMs: number;
  minimizeToTray: boolean;
  startWithWindows: boolean;
  startOverlayOnLaunch: boolean;
  restorePreviousSession: boolean;
  lastMonitorId: string | null;
  overlayEnabledByMonitor: Record<string, boolean>;
  updaterRepo: string;
}

export interface CatClawsConfig {
  schemaVersion: number;
  activeProfileId: string;
  profiles: OverlayProfile[];
  shortcuts: ShortcutBinding[];
  smoothness: SmoothnessSettings;
  telemetry: TelemetrySettings;
  preferences: AppPreferences;
  recentlyUsed: string[];
}

export interface OverlayRuntimeState {
  visible: boolean;
  paused: boolean;
  enabled: boolean;
  mode: OverlayMode;
  activeMonitorId: string;
  openOverlayWindows: string[];
  isElevated: boolean;
  isPortable: boolean;
  storageDir: string;
}

export interface ProviderStatusInfo {
  id: ProviderId;
  displayName: string;
  enabled: boolean;
  available: boolean;
  status: string;
  detail: string;
  lastUpdatedMs: number | null;
}

export interface MetricSample {
  id: string;
  displayName: string;
  value: number | null;
  unit: string;
  sourceProvider: ProviderId;
  sourceLabel: string;
  hardwareId: string;
  timestampMs: number;
  available: boolean;
  valid: boolean;
  isStale: boolean;
  history: number[];
}

export interface TelemetrySnapshot {
  metrics: MetricSample[];
  providers: ProviderStatusInfo[];
  collectedAtMs: number;
}

export interface ToastMessage {
  id: string;
  kind: "success" | "error" | "info" | "warning";
  text: string;
}
