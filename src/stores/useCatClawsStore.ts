import { create } from "zustand";
import type {
  CatClawsConfig,
  EditorTool,
  GridConfig,
  Layer,
  MonitorInfo,
  OverlayObject,
  OverlayProfile,
  OverlayRuntimeState,
  ShortcutStatus,
  TelemetrySnapshot,
  ToastMessage,
} from "../types/catclaws";
import { api, extractErrorMessage } from "../utils/ipc";

const MAX_HISTORY = 50;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function cloneConfig(cfg: CatClawsConfig): CatClawsConfig {
  return JSON.parse(JSON.stringify(cfg)) as CatClawsConfig;
}

function scheduleSyncAndAutosave(cfg: CatClawsConfig, getState: () => CatClawsStore) {
  void api.updateConfigLive(cfg).catch((e) => {
    getState().addToast("error", `Sync failed: ${extractErrorMessage(e)}`);
  });
  if (!cfg.preferences.autosave) return;
  if (autosaveTimer) clearTimeout(autosaveTimer);
  const delay = Math.max(300, Math.min(5000, cfg.preferences.autosaveDebounceMs || 800));
  autosaveTimer = setTimeout(() => {
    const latest = getState().config;
    if (!latest) return;
    void api
      .saveConfig(latest)
      .then(() => {
        getState().markClean();
      })
      .catch((e) => {
        getState().addToast("error", `Autosave failed: ${extractErrorMessage(e)}`);
      });
  }, delay);
}

interface CatClawsStore {
  config: CatClawsConfig | null;
  initError: string | null;
  monitors: MonitorInfo[];
  runtime: OverlayRuntimeState | null;
  telemetry: TelemetrySnapshot | null;
  shortcutStatuses: ShortcutStatus[];
  selectedObjectIds: string[];
  selectedLayerId: string | null;
  activeTool: EditorTool;
  resizeMode: "single" | "points";
  leftTab: "layers" | "assets" | "telemetry";
  rightTab: "design" | "telemetry" | "export";
  dirty: boolean;
  saving: boolean;
  previewMode: boolean;
  canvasZoom: number;
  canvasPanX: number;
  canvasPanY: number;
  past: CatClawsConfig[];
  future: CatClawsConfig[];
  toasts: ToastMessage[];

  init: () => Promise<void>;
  setRuntime: (runtime: OverlayRuntimeState) => void;
  setMonitors: (monitors: MonitorInfo[]) => void;
  setTelemetry: (snapshot: TelemetrySnapshot) => void;
  setShortcutStatuses: (statuses: ShortcutStatus[]) => void;
  setActiveTool: (tool: EditorTool) => void;
  setResizeMode: (mode: "single" | "points") => void;
  setLeftTab: (tab: CatClawsStore["leftTab"]) => void;
  setRightTab: (tab: CatClawsStore["rightTab"]) => void;
  setPreviewMode: (enabled: boolean) => void;
  setCanvasTransform: (zoom: number, panX: number, panY: number) => void;
  selectObjects: (ids: string[]) => void;
  toggleSelectObject: (id: string) => void;
  selectLayer: (id: string | null) => void;
  addToast: (kind: ToastMessage["kind"], text: string) => void;
  dismissToast: (id: string) => void;
  markClean: () => void;

  mutateConfig: (fn: (draft: CatClawsConfig) => void, recordHistory?: boolean) => void;
  saveNow: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  resetAll: () => Promise<void>;
  replaceConfig: (cfg: CatClawsConfig) => void;

  getActiveProfile: () => OverlayProfile | null;
  getActiveMonitor: () => MonitorInfo | null;

  addObject: (obj: OverlayObject) => void;
  updateObject: (id: string, patch: Partial<OverlayObject>, recordHistory?: boolean) => void;
  deleteObjects: (ids: string[]) => void;
  duplicateObjects: (ids: string[]) => void;
  alignSelected: (alignment: "left" | "center-x" | "right" | "top" | "center-y" | "bottom" | "exact-center") => void;

  addLayer: (name: string, layerType?: string) => void;
  updateLayer: (id: string, patch: Partial<Layer>) => void;
  deleteLayer: (id: string) => void;
  reorderLayer: (id: string, direction: "up" | "down") => void;
  duplicateLayer: (id: string) => void;

  updateGrid: (patch: Partial<GridConfig>) => void;

  createProfile: (name: string) => void;
  switchProfile: (id: string) => void;
  renameProfile: (id: string, name: string) => void;
  duplicateProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
}

export const useCatClawsStore = create<CatClawsStore>((set, get) => ({
  config: null,
  initError: null,
  monitors: [],
  runtime: null,
  telemetry: null,
  shortcutStatuses: [],
  selectedObjectIds: [],
  selectedLayerId: null,
  activeTool: "select",
  resizeMode: "single",
  leftTab: "layers",
  rightTab: "design",
  dirty: false,
  saving: false,
  previewMode: false,
  canvasZoom: 0.45,
  canvasPanX: 0,
  canvasPanY: 0,
  past: [],
  future: [],
  toasts: [],

  init: async () => {
    try {
      const [config, monitors, runtime, telemetry, shortcutStatuses] = await Promise.all([
        api.getConfig(),
        api.getMonitors(),
        api.getRuntimeState(),
        api.getTelemetrySnapshot(),
        api.getShortcutStatuses(),
      ]);
      const activeProfile =
        config.profiles.find((p) => p.id === config.activeProfileId) ?? config.profiles[0] ?? null;
      set({
        config,
        initError: null,
        monitors,
        runtime,
        telemetry,
        shortcutStatuses,
        selectedLayerId: activeProfile?.layers[0]?.id ?? null,
        dirty: false,
      });
    } catch (e) {
      const msg = extractErrorMessage(e);
      set({ initError: msg });
      get().addToast("error", `Startup failed: ${msg}`);
    }
  },

  setRuntime: (runtime) => set({ runtime }),
  setMonitors: (monitors) => set({ monitors }),
  setTelemetry: (telemetry) => set({ telemetry }),
  setShortcutStatuses: (shortcutStatuses) => set({ shortcutStatuses }),
  setActiveTool: (activeTool) => set({ activeTool }),
  setResizeMode: (resizeMode) => set({ resizeMode }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  setCanvasTransform: (canvasZoom, canvasPanX, canvasPanY) =>
    set({ canvasZoom: Math.max(0.15, Math.min(3, canvasZoom)), canvasPanX, canvasPanY }),
  selectObjects: (selectedObjectIds) => set({ selectedObjectIds }),
  toggleSelectObject: (id) =>
    set((s) => ({
      selectedObjectIds: s.selectedObjectIds.includes(id)
        ? s.selectedObjectIds.filter((x) => x !== id)
        : [...s.selectedObjectIds, id],
    })),
  selectLayer: (selectedLayerId) => set({ selectedLayerId }),
  markClean: () => set({ dirty: false }),

  addToast: (kind, text) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, kind, text }] }));
    setTimeout(() => get().dismissToast(id), 3800);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  mutateConfig: (fn, recordHistory = true) => {
    const current = get().config;
    if (!current) return;
    const prevSnapshot = recordHistory ? cloneConfig(current) : null;
    const draft = cloneConfig(current);
    fn(draft);
    const active = draft.profiles.find((p) => p.id === draft.activeProfileId);
    if (active) active.updatedAt = new Date().toISOString();

    set((s) => ({
      config: draft,
      dirty: true,
      past: prevSnapshot ? [...s.past.slice(-(MAX_HISTORY - 1)), prevSnapshot] : s.past,
      future: prevSnapshot ? [] : s.future,
    }));
    scheduleSyncAndAutosave(draft, get);
  },

  saveNow: async () => {
    const cfg = get().config;
    if (!cfg) return;
    set({ saving: true });
    try {
      await api.saveConfig(cfg);
      set({ dirty: false, saving: false });
      get().addToast("success", "Saved.");
    } catch (e) {
      set({ saving: false });
      get().addToast("error", extractErrorMessage(e));
    }
  },

  undo: () => {
    const { past, config, future } = get();
    if (!config || past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      config: previous,
      past: past.slice(0, -1),
      future: [cloneConfig(config), ...future.slice(0, MAX_HISTORY - 1)],
      dirty: true,
    });
    scheduleSyncAndAutosave(previous, get);
  },

  redo: () => {
    const { future, config, past } = get();
    if (!config || future.length === 0) return;
    const next = future[0];
    set({
      config: next,
      future: future.slice(1),
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
      dirty: true,
    });
    scheduleSyncAndAutosave(next, get);
  },

  resetAll: async () => {
    try {
      const cfg = await api.resetConfig();
      set({
        config: cfg,
        past: [],
        future: [],
        selectedObjectIds: [],
        selectedLayerId: cfg.profiles[0]?.layers[0]?.id ?? null,
        dirty: false,
      });
      get().addToast("info", "Reset to defaults.");
    } catch (e) {
      get().addToast("error", extractErrorMessage(e));
    }
  },

  replaceConfig: (cfg) => {
    set({
      config: cfg,
      past: [],
      future: [],
      selectedObjectIds: [],
      selectedLayerId: cfg.profiles.find((p) => p.id === cfg.activeProfileId)?.layers[0]?.id ?? null,
      dirty: false,
    });
  },

  getActiveProfile: () => {
    const cfg = get().config;
    if (!cfg) return null;
    return cfg.profiles.find((p) => p.id === cfg.activeProfileId) ?? cfg.profiles[0] ?? null;
  },

  getActiveMonitor: () => {
    const { monitors, runtime } = get();
    if (monitors.length === 0) return null;
    if (runtime) {
      const found = monitors.find((m) => m.id === runtime.activeMonitorId);
      if (found) return found;
    }
    return monitors.find((m) => m.isPrimary) ?? monitors[0];
  },

  addObject: (obj) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      const validLayer = profile.layers.some((l) => l.id === obj.layerId);
      if (!validLayer && profile.layers[0]) {
        obj.layerId = profile.layers[0].id;
      }
      profile.objects.push(obj);
      const key = `${obj.kind}:${obj.subtype}`;
      draft.recentlyUsed = [key, ...draft.recentlyUsed.filter((k) => k !== key)].slice(0, 12);
    });
    set({ selectedObjectIds: [obj.id] });
  },

  updateObject: (id, patch, recordHistory = true) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      const obj = profile?.objects.find((o) => o.id === id);
      if (!obj) return;
      Object.assign(obj, patch);
    }, recordHistory);
  },

  deleteObjects: (ids) => {
    if (ids.length === 0) return;
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      profile.objects = profile.objects.filter((o) => !ids.includes(o.id));
    });
    set((s) => ({ selectedObjectIds: s.selectedObjectIds.filter((id) => !ids.includes(id)) }));
  },

  duplicateObjects: (ids) => {
    const newIds: string[] = [];
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      for (const id of ids) {
        const src = profile.objects.find((o) => o.id === id);
        if (!src) continue;
        const copy: OverlayObject = JSON.parse(JSON.stringify(src));
        copy.id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        copy.name = `${src.name} Copy`;
        copy.x = src.centerLocked ? src.x : src.x + 24;
        copy.y = src.centerLocked ? src.y : src.y + 24;
        copy.zIndex = src.zIndex + 1;
        profile.objects.push(copy);
        newIds.push(copy.id);
      }
    });
    if (newIds.length > 0) set({ selectedObjectIds: newIds });
  },

  alignSelected: (alignment) => {
    const mon = get().getActiveMonitor();
    const ids = get().selectedObjectIds;
    if (!mon || ids.length === 0) return;
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      for (const obj of profile.objects) {
        if (!ids.includes(obj.id) || obj.locked) continue;
        switch (alignment) {
          case "left": obj.x = 0; obj.centerLocked = false; break;
          case "center-x": obj.x = Math.round((mon.width - obj.width) / 2); break;
          case "right": obj.x = Math.round(mon.width - obj.width); obj.centerLocked = false; break;
          case "top": obj.y = 0; obj.centerLocked = false; break;
          case "center-y": obj.y = Math.round((mon.height - obj.height) / 2); break;
          case "bottom": obj.y = Math.round(mon.height - obj.height); obj.centerLocked = false; break;
          case "exact-center":
            obj.x = Math.round((mon.width - obj.width) / 2);
            obj.y = Math.round((mon.height - obj.height) / 2);
            obj.centerLocked = true;
            break;
        }
      }
    });
  },

  addLayer: (name, layerType = "default") => {
    const id = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      const maxZ = profile.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      profile.layers.push({
        id,
        name: name.trim() || `Layer ${profile.layers.length + 1}`,
        layerType,
        parentId: null,
        visible: true,
        locked: false,
        pinned: false,
        opacity: 1,
        color: "#0c8ce9",
        zIndex: maxZ + 10,
      });
    });
    set({ selectedLayerId: id });
  },

  updateLayer: (id, patch) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      const layer = profile?.layers.find((l) => l.id === id);
      if (!layer) return;
      Object.assign(layer, patch);
    });
  },

  deleteLayer: (id) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile || profile.layers.length <= 1) return;
      profile.layers = profile.layers.filter((l) => l.id !== id);
      const fallbackId = profile.layers[0].id;
      for (const obj of profile.objects) {
        if (obj.layerId === id) obj.layerId = fallbackId;
      }
    });
  },

  reorderLayer: (id, direction) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      const sorted = [...profile.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const swapIdx = direction === "up" ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return;
      const tmp = sorted[idx].zIndex;
      sorted[idx].zIndex = sorted[swapIdx].zIndex;
      sorted[swapIdx].zIndex = tmp;
      profile.layers = sorted;
    });
  },

  duplicateLayer: (id) => {
    const newLayerId = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      const src = profile?.layers.find((l) => l.id === id);
      if (!profile || !src) return;
      profile.layers.push({ ...src, id: newLayerId, name: `${src.name} Copy`, zIndex: src.zIndex + 1 });
      const copies = profile.objects
        .filter((o) => o.layerId === id)
        .map((o) => {
          const c: OverlayObject = JSON.parse(JSON.stringify(o));
          c.id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          c.layerId = newLayerId;
          return c;
        });
      profile.objects.push(...copies);
    });
    set({ selectedLayerId: newLayerId });
  },

  updateGrid: (patch) => {
    get().mutateConfig((draft) => {
      const profile = draft.profiles.find((p) => p.id === draft.activeProfileId);
      if (!profile) return;
      Object.assign(profile.grid, patch);
    });
  },

  createProfile: (name) => {
    const id = `profile-${Date.now()}`;
    const baseLayerId = `layer-${Date.now()}`;
    get().mutateConfig((draft) => {
      draft.profiles.push({
        id,
        name: name.trim() || `Profile ${draft.profiles.length + 1}`,
        monitorId: null,
        layers: [
          {
            id: baseLayerId,
            name: "Main Layer",
            layerType: "default",
            parentId: null,
            visible: true,
            locked: false,
            pinned: false,
            opacity: 1,
            color: "#0c8ce9",
            zIndex: 10,
          },
        ],
        objects: [],
        grid: {
          visible: true,
          showHorizontal: true,
          showVertical: true,
          spacingX: 40,
          spacingY: 40,
          color: "#3f4654",
          opacity: 0.3,
          thickness: 1,
          style: "solid",
          snapToGrid: true,
        },
        updatedAt: new Date().toISOString(),
      });
      draft.activeProfileId = id;
    });
    set({ selectedObjectIds: [], selectedLayerId: baseLayerId });
  },

  switchProfile: (id) => {
    get().mutateConfig((draft) => {
      if (draft.profiles.some((p) => p.id === id)) draft.activeProfileId = id;
    });
    const prof = get().getActiveProfile();
    set({ selectedObjectIds: [], selectedLayerId: prof?.layers[0]?.id ?? null });
  },

  renameProfile: (id, name) => {
    get().mutateConfig((draft) => {
      const p = draft.profiles.find((x) => x.id === id);
      if (p && name.trim()) p.name = name.trim();
    });
  },

  duplicateProfile: (id) => {
    get().mutateConfig((draft) => {
      const src = draft.profiles.find((x) => x.id === id);
      if (!src) return;
      const copy: OverlayProfile = JSON.parse(JSON.stringify(src));
      copy.id = `profile-${Date.now()}`;
      copy.name = `${src.name} Copy`;
      copy.updatedAt = new Date().toISOString();
      draft.profiles.push(copy);
      draft.activeProfileId = copy.id;
    });
    const prof = get().getActiveProfile();
    set({ selectedObjectIds: [], selectedLayerId: prof?.layers[0]?.id ?? null });
  },

  deleteProfile: (id) => {
    get().mutateConfig((draft) => {
      if (draft.profiles.length <= 1) return;
      draft.profiles = draft.profiles.filter((x) => x.id !== id);
      if (draft.activeProfileId === id) draft.activeProfileId = draft.profiles[0].id;
    });
    const prof = get().getActiveProfile();
    set({ selectedObjectIds: [], selectedLayerId: prof?.layers[0]?.id ?? null });
  },
}));
