import type { GridConfig, OverlayObject, ResourceKind } from "../types/catclaws";

export interface ResourceTemplate {
  key: string;
  kind: ResourceKind;
  subtype: string;
  name: string;
  description: string;
  defaultWidth: number;
  defaultHeight: number;
  centerLocked?: boolean;
  config?: Record<string, unknown>;
}

export const SHAPE_TEMPLATES: ResourceTemplate[] = [
  { key: "shape:rect", kind: "shape", subtype: "rect", name: "Rectangle", description: "Solid or bordered rectangle", defaultWidth: 160, defaultHeight: 90 },
  { key: "shape:rounded-rect", kind: "shape", subtype: "rounded-rect", name: "Rounded Rect", description: "Card with rounded corners", defaultWidth: 180, defaultHeight: 100 },
  { key: "shape:circle", kind: "shape", subtype: "circle", name: "Circle", description: "Symmetrical circle", defaultWidth: 88, defaultHeight: 88 },
  { key: "shape:ellipse", kind: "shape", subtype: "ellipse", name: "Ellipse", description: "Oval shape element", defaultWidth: 150, defaultHeight: 84 },
  { key: "shape:line-h", kind: "shape", subtype: "line-h", name: "Horizontal Line", description: "Divider rule", defaultWidth: 220, defaultHeight: 8 },
  { key: "shape:line-v", kind: "shape", subtype: "line-v", name: "Vertical Line", description: "Vertical divider", defaultWidth: 8, defaultHeight: 180 },
  { key: "shape:arrow", kind: "shape", subtype: "arrow", name: "Arrow", description: "Directional pointer", defaultWidth: 130, defaultHeight: 32 },
  { key: "shape:triangle", kind: "shape", subtype: "triangle", name: "Triangle", description: "Three-sided shape", defaultWidth: 96, defaultHeight: 84 },
  { key: "shape:polygon", kind: "shape", subtype: "polygon", name: "Hexagon", description: "Six-sided polygon", defaultWidth: 96, defaultHeight: 96 },
  { key: "shape:custom-path", kind: "shape", subtype: "custom-path", name: "Custom Path", description: "SVG vector path", defaultWidth: 120, defaultHeight: 120, config: { pathData: "M60 10 L105 95 L60 72 L15 95 Z" } },
];

export const RETICLE_TEMPLATES: ResourceTemplate[] = [
  { key: "reticle:crosshair", kind: "reticle", subtype: "crosshair", name: "Crosshair", description: "Four-arm crosshair", defaultWidth: 32, defaultHeight: 32, centerLocked: true, config: { gap: 4, thickness: 2, outline: true, outlineThickness: 1, centerDot: false } },
  { key: "reticle:dot", kind: "reticle", subtype: "dot", name: "Center Dot", description: "Crisp solid dot", defaultWidth: 16, defaultHeight: 16, centerLocked: true, config: { dotSize: 4, outline: true, outlineThickness: 1 } },
  { key: "reticle:circle", kind: "reticle", subtype: "circle", name: "Circle", description: "Clean targeting ring", defaultWidth: 32, defaultHeight: 32, centerLocked: true, config: { thickness: 2, outline: true, outlineThickness: 1 } },
  { key: "reticle:circle-crosshair", kind: "reticle", subtype: "circle-crosshair", name: "Circle + Cross", description: "Ring with outer ticks", defaultWidth: 40, defaultHeight: 40, centerLocked: true, config: { gap: 6, thickness: 2, outline: true, outlineThickness: 1 } },
  { key: "reticle:four-point", kind: "reticle", subtype: "four-point", name: "Four-Point", description: "Tight four-point mark", defaultWidth: 28, defaultHeight: 28, centerLocked: true, config: { gap: 3, thickness: 2, outline: true, outlineThickness: 1 } },
  { key: "reticle:precision-crosshair", kind: "reticle", subtype: "precision-crosshair", name: "Precision Cross", description: "Fine arms + micro dot", defaultWidth: 34, defaultHeight: 34, centerLocked: true, config: { gap: 4, thickness: 1.5, outline: true, outlineThickness: 1, centerDot: true, dotSize: 2 } },
  { key: "reticle:square", kind: "reticle", subtype: "square", name: "Square", description: "Hollow square frame", defaultWidth: 26, defaultHeight: 26, centerLocked: true, config: { thickness: 2, outline: true, outlineThickness: 1 } },
  { key: "reticle:hollow-circle", kind: "reticle", subtype: "hollow-circle", name: "Hollow Ring", description: "Thin open circle", defaultWidth: 28, defaultHeight: 28, centerLocked: true, config: { thickness: 1.2, outline: false } },
  { key: "reticle:diamond", kind: "reticle", subtype: "diamond", name: "Diamond", description: "Rotated diamond frame", defaultWidth: 28, defaultHeight: 28, centerLocked: true, config: { thickness: 1.8, outline: true, outlineThickness: 1 } },
  { key: "reticle:t-style", kind: "reticle", subtype: "t-style", name: "T-Style", description: "Open-top T crosshair", defaultWidth: 32, defaultHeight: 32, centerLocked: true, config: { gap: 4, thickness: 2, outline: true, outlineThickness: 1, centerDot: false } },
  { key: "reticle:minimal-dot", kind: "reticle", subtype: "minimal-dot", name: "Minimal Dot", description: "Ultra-small dot", defaultWidth: 12, defaultHeight: 12, centerLocked: true, config: { dotSize: 2.5, outline: false } },
  { key: "reticle:custom", kind: "reticle", subtype: "custom", name: "Custom Brackets", description: "Corner brackets + dot", defaultWidth: 36, defaultHeight: 36, centerLocked: true, config: { gap: 5, thickness: 2, outline: true, outlineThickness: 1, centerDot: true, dotSize: 2 } },
];

export const TEXT_TEMPLATES: ResourceTemplate[] = [
  { key: "text:heading", kind: "text", subtype: "heading", name: "Heading", description: "Bold display title", defaultWidth: 280, defaultHeight: 64, config: { text: "CATCLAWS", baseWidth: 280, baseHeight: 64 } },
  { key: "text:subheading", kind: "text", subtype: "subheading", name: "Subheading", description: "Clean secondary label", defaultWidth: 240, defaultHeight: 44, config: { text: "Live Gaming Overlay", baseWidth: 240, baseHeight: 44 } },
  { key: "text:label", kind: "text", subtype: "label", name: "Body Label", description: "Plain customizable text", defaultWidth: 220, defaultHeight: 40, config: { text: "Custom Note", baseWidth: 220, baseHeight: 40 } },
  { key: "text:badge", kind: "text", subtype: "badge", name: "Status Badge", description: "Rounded pill tag", defaultWidth: 140, defaultHeight: 40, config: { text: "LIVE", baseWidth: 140, baseHeight: 40 } },
  { key: "text:callout", kind: "text", subtype: "callout", name: "Callout Card", description: "Bordered note box", defaultWidth: 260, defaultHeight: 84, config: { text: "Focus Mode Active", baseWidth: 260, baseHeight: 84 } },
];

export const CLOCK_TEMPLATES: ResourceTemplate[] = [
  { key: "clock:digital-minimal", kind: "clock", subtype: "digital-minimal", name: "Minimal Digital", description: "Clean HH:MM readout", defaultWidth: 180, defaultHeight: 72, config: { use24h: true, showSeconds: false, baseWidth: 180, baseHeight: 72 } },
  { key: "clock:digital-seconds", kind: "clock", subtype: "digital-seconds", name: "Digital + Sec", description: "HH:MM:SS precision", defaultWidth: 230, defaultHeight: 72, config: { use24h: true, showSeconds: true, baseWidth: 230, baseHeight: 72 } },
  { key: "clock:digital-12h", kind: "clock", subtype: "digital-12h", name: "12-Hour AM/PM", description: "Classic 12h clock", defaultWidth: 210, defaultHeight: 72, config: { use24h: false, showSeconds: false, baseWidth: 210, baseHeight: 72 } },
  { key: "clock:digital-date", kind: "clock", subtype: "digital-date", name: "Clock + Date", description: "Time with day & date", defaultWidth: 240, defaultHeight: 88, config: { use24h: true, showSeconds: false, baseWidth: 240, baseHeight: 88 } },
  { key: "clock:stacked", kind: "clock", subtype: "stacked", name: "Stacked Clock", description: "Big hours over minutes", defaultWidth: 120, defaultHeight: 150, config: { use24h: true, baseWidth: 120, baseHeight: 150 } },
  { key: "clock:pill-badge", kind: "clock", subtype: "pill-badge", name: "Compact Pill", description: "Sleek corner badge", defaultWidth: 148, defaultHeight: 44, config: { use24h: true, showSeconds: false, baseWidth: 148, baseHeight: 44 } },
  { key: "clock:analog-classic", kind: "clock", subtype: "analog-classic", name: "Analog Classic", description: "Traditional tick dial", defaultWidth: 140, defaultHeight: 140, config: { baseWidth: 140, baseHeight: 140 } },
  { key: "clock:analog-minimal", kind: "clock", subtype: "analog-minimal", name: "Analog Minimal", description: "Clean modern dial", defaultWidth: 140, defaultHeight: 140, config: { baseWidth: 140, baseHeight: 140 } },
  { key: "clock:neon-mono", kind: "clock", subtype: "neon-mono", name: "Terminal Mono", description: "Monospace console time", defaultWidth: 220, defaultHeight: 64, config: { use24h: true, showSeconds: true, baseWidth: 220, baseHeight: 64 } },
  { key: "clock:flip-cards", kind: "clock", subtype: "flip-cards", name: "Flip Tiles", description: "Split dark hour/min tiles", defaultWidth: 210, defaultHeight: 92, config: { use24h: true, baseWidth: 210, baseHeight: 92 } },
  { key: "clock:progress-day", kind: "clock", subtype: "progress-day", name: "Day Progress", description: "Time + % of day bar", defaultWidth: 240, defaultHeight: 82, config: { use24h: true, baseWidth: 240, baseHeight: 82 } },
  { key: "clock:utc-dual", kind: "clock", subtype: "utc-dual", name: "Local + UTC", description: "Dual timezone readout", defaultWidth: 240, defaultHeight: 78, config: { use24h: true, baseWidth: 240, baseHeight: 78 } },
];

export const WIDGET_TEMPLATES: ResourceTemplate[] = [
  { key: "widget:session-timer", kind: "widget", subtype: "session-timer", name: "Session Timer", description: "Live elapsed uptime", defaultWidth: 180, defaultHeight: 64, config: { baseWidth: 180, baseHeight: 64 } },
  { key: "widget:countdown", kind: "widget", subtype: "countdown", name: "Countdown", description: "Custom minute timer", defaultWidth: 200, defaultHeight: 72, config: { minutes: 25, baseWidth: 200, baseHeight: 72 } },
  { key: "widget:stopwatch", kind: "widget", subtype: "stopwatch", name: "Stopwatch", description: "Start / pause / reset", defaultWidth: 220, defaultHeight: 76, config: { baseWidth: 220, baseHeight: 76 } },
  { key: "widget:key-hints", kind: "widget", subtype: "key-hints", name: "Hotkey Bar", description: "Shows CatClaws shortcuts", defaultWidth: 320, defaultHeight: 54, config: { baseWidth: 320, baseHeight: 54 } },
  { key: "widget:system-pill", kind: "widget", subtype: "system-pill", name: "System Pill", description: "Inline CPU / RAM / FPS", defaultWidth: 300, defaultHeight: 46, config: { baseWidth: 300, baseHeight: 46 } },
  { key: "widget:accent-badge", kind: "widget", subtype: "accent-badge", name: "Accent Tag", description: "Minimal gaming tag", defaultWidth: 160, defaultHeight: 44, config: { text: "PRO MODE", baseWidth: 160, baseHeight: 44 } },
];

export const METRIC_TEMPLATES: ResourceTemplate[] = [
  { key: "metric:text", kind: "metric", subtype: "text", name: "Metric Text", description: "Single live reading", defaultWidth: 160, defaultHeight: 42, config: { metricId: "cpu.usage", showSource: false, showUnits: true, baseWidth: 160, baseHeight: 42 } },
  { key: "metric:bar", kind: "metric", subtype: "bar", name: "Progress Bar", description: "Horizontal meter bar", defaultWidth: 220, defaultHeight: 52, config: { metricId: "ram.usage", min: 0, max: 100, showUnits: true, baseWidth: 220, baseHeight: 52 } },
  { key: "metric:gauge", kind: "metric", subtype: "gauge", name: "Circular Gauge", description: "Radial arc readout", defaultWidth: 120, defaultHeight: 120, config: { metricId: "cpu.usage", min: 0, max: 100, showUnits: true, baseWidth: 120, baseHeight: 120 } },
  { key: "metric:graph", kind: "metric", subtype: "graph", name: "Line Graph", description: "Live history sparkline", defaultWidth: 256, defaultHeight: 96, config: { metricId: "cpu.usage", showSource: true, showUnits: true, baseWidth: 256, baseHeight: 96 } },
  { key: "metric:table", kind: "metric", subtype: "table", name: "Compact Table", description: "System readings list", defaultWidth: 248, defaultHeight: 138, config: { metrics: ["cpu.usage", "cpu.frequency", "ram.usage", "ram.used_gb", "disk.usage"], baseWidth: 248, baseHeight: 138 } },
  { key: "metric:multi-panel", kind: "metric", subtype: "multi-panel", name: "Monitor Panel", description: "Combined CPU/RAM/Net/FPS", defaultWidth: 264, defaultHeight: 140, config: { metrics: ["cpu.usage", "ram.usage", "network.download", "network.upload", "gaming.fps"], showSource: true, showUnits: true, baseWidth: 264, baseHeight: 140 } },
];

export const ALL_METRIC_OPTIONS = [
  { id: "cpu.usage", label: "CPU Usage (%)" },
  { id: "cpu.frequency", label: "CPU Clock (MHz)" },
  { id: "ram.usage", label: "RAM Usage (%)" },
  { id: "ram.used_gb", label: "RAM Used (GB)" },
  { id: "ram.available_gb", label: "RAM Available (GB)" },
  { id: "disk.usage", label: "Disk Used (%)" },
  { id: "network.download", label: "Net Download (MB/s)" },
  { id: "network.upload", label: "Net Upload (MB/s)" },
  { id: "gpu.vram_total", label: "GPU VRAM Total (MB)" },
  { id: "gaming.fps", label: "FPS (RTSS)" },
  { id: "gaming.frametime", label: "Frame Time (ms, RTSS)" },
];

export const GRID_PRESETS: Array<{ label: string; config: Partial<GridConfig> }> = [
  { label: "Fine 20px", config: { spacingX: 20, spacingY: 20, style: "solid", opacity: 0.2 } },
  { label: "Standard 40px", config: { spacingX: 40, spacingY: 40, style: "solid", opacity: 0.3 } },
  { label: "Wide 80px", config: { spacingX: 80, spacingY: 80, style: "dashed", opacity: 0.35 } },
  { label: "Thirds", config: { spacingX: 640, spacingY: 360, style: "dashed", opacity: 0.45 } },
];

export function createObjectFromTemplate(
  tpl: ResourceTemplate,
  layerId: string,
  monitorWidth: number,
  monitorHeight: number,
  zIndex: number,
  extraConfig?: Record<string, unknown>,
): OverlayObject {
  const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const isReticle = tpl.kind === "reticle";
  const isTransparentText = tpl.kind === "text" && (tpl.subtype === "heading" || tpl.subtype === "subheading" || tpl.subtype === "label");
  const isAnalog = tpl.kind === "clock" && tpl.subtype.startsWith("analog");
  const centerLocked = !!tpl.centerLocked;
  const x = Math.round((monitorWidth - tpl.defaultWidth) / 2);
  const y = Math.round((monitorHeight - tpl.defaultHeight) / 2);

  return {
    id,
    layerId,
    name: tpl.name,
    kind: tpl.kind,
    subtype: tpl.subtype,
    x,
    y,
    width: tpl.defaultWidth,
    height: tpl.defaultHeight,
    rotation: 0,
    visible: true,
    locked: false,
    pinned: isReticle,
    centerLocked,
    zIndex,
    appearance: {
      primaryColor: isReticle ? "#22c55e" : "#1890ff",
      secondaryColor: isReticle ? "#000000" : "#1890ff",
      opacity: 1,
      background:
        isReticle || tpl.kind === "image" || tpl.kind === "video" || isTransparentText || isAnalog
          ? "transparent"
          : tpl.kind === "shape"
            ? "#1890ff"
            : "rgba(20, 22, 28, 0.88)",
      borderRadius: tpl.subtype === "rounded-rect" ? 16 : tpl.subtype === "badge" || tpl.subtype === "pill-badge" || tpl.subtype === "system-pill" ? 999 : tpl.kind === "metric" || tpl.kind === "clock" || tpl.kind === "widget" || tpl.kind === "audio" || tpl.subtype === "callout" ? 12 : 0,
      borderColor: isReticle || isTransparentText || isAnalog ? "transparent" : tpl.kind === "shape" ? "#38bdf8" : "rgba(255,255,255,0.12)",
      borderThickness: isReticle || isTransparentText || isAnalog || tpl.kind === "image" || tpl.kind === "video" ? 0 : 1,
      borderStyle: isReticle || isTransparentText || isAnalog ? "none" : "solid",
      shadowEnabled: tpl.kind === "metric" || tpl.kind === "widget" || tpl.kind === "audio",
      shadowColor: "rgba(0,0,0,0.45)",
      shadowBlur: 18,
      backdropBlur: tpl.kind === "metric" || tpl.kind === "widget" ? 10 : 0,
    },
    typography: {
      fontFamily: "Poppins",
      fontSize: tpl.subtype === "heading" ? 32 : tpl.subtype === "subheading" ? 20 : tpl.kind === "text" ? 15 : 13,
      fontWeight: tpl.subtype === "heading" ? 700 : tpl.subtype === "badge" ? 600 : 500,
      fontStyle: "normal",
      textAlign: tpl.kind === "text" ? "center" : "left",
      lineHeight: 1.3,
      letterSpacing: tpl.subtype === "badge" ? 1.2 : 0,
      textColor: "#f5f6f8",
    },
    animation: {
      enabled: false,
      style: "none",
      durationMs: 1200,
      speed: 1,
      looping: true,
    },
    config: { baseWidth: tpl.defaultWidth, baseHeight: tpl.defaultHeight, ...(tpl.config ?? {}), ...(extraConfig ?? {}) },
  };
}
