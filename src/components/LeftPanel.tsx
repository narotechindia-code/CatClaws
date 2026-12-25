import React, { useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Music,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import {
  CLOCK_TEMPLATES,
  createObjectFromTemplate,
  METRIC_TEMPLATES,
  RETICLE_TEMPLATES,
  SHAPE_TEMPLATES,
  TEXT_TEMPLATES,
  WIDGET_TEMPLATES,
  type ResourceTemplate,
} from "../utils/catalog";
import { api, extractErrorMessage } from "../utils/ipc";
import { ContextMenu, type ContextMenuItem } from "./ui/ContextMenu";

export const LeftPanel: React.FC = () => {
  const {
    leftTab,
    setLeftTab,
    telemetry,
    setTelemetry,
    getActiveProfile,
    getActiveMonitor,
    selectedLayerId,
    selectLayer,
    selectedObjectIds,
    selectObjects,
    addLayer,
    updateLayer,
    deleteLayer,
    reorderLayer,
    duplicateLayer,
    addObject,
    duplicateObjects,
    deleteObjects,
    addToast,
  } = useCatClawsStore();

  const [search, setSearch] = useState("");
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const toggleGroup = (k: string) => setCollapsed((s) => ({ ...s, [k]: !s[k] }));
  const handleRefreshProviders = async () => {
    setRefreshing(true);
    try {
      const snap = await api.getTelemetrySnapshot();
      setTelemetry(snap);
      const connected = snap.providers.filter((p) => p.status === "connected" || p.status === "detected").length;
      addToast("success", `Providers refreshed (${connected} active/detected).`);
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  };
  const profile = getActiveProfile();
  const monitor = getActiveMonitor();
  if (!profile || !monitor) return null;

  const q = search.trim().toLowerCase();
  const sortedLayers = [...profile.layers].sort((a, b) => b.zIndex - a.zIndex);
  const validLayerIds = new Set(profile.layers.map((l) => l.id));
  const fallbackLayerId = profile.layers[0]?.id;

  const addTemplate = (tpl: ResourceTemplate, extra?: Record<string, unknown>) => {
    const layerId = validLayerIds.has(selectedLayerId ?? "") ? (selectedLayerId as string) : fallbackLayerId;
    if (!layerId) return;
    const maxZ = profile.objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
    addObject(createObjectFromTemplate(tpl, layerId, monitor.width, monitor.height, maxZ + 1, extra));
  };

  const handleMedia = async (kind: "image" | "video" | "audio") => {
    const filters =
      kind === "image"
        ? [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "svg"] }]
        : kind === "video"
          ? [{ name: "Videos", extensions: ["webm", "mp4", "mov", "mkv"] }]
          : [{ name: "Audio", extensions: ["mp3", "wav", "ogg", "flac", "m4a"] }];
    try {
      const selected = await openDialog({ multiple: false, filters });
      if (!selected || typeof selected !== "string") return;
      await api.allowMediaFile(selected);
      const name = selected.split(/[\\/]/).pop() ?? `${kind} item`;
      addTemplate(
        {
          key: `${kind}:local`,
          kind,
          subtype: "local",
          name,
          description: selected,
          defaultWidth: kind === "audio" ? 280 : kind === "video" ? 380 : 240,
          defaultHeight: kind === "audio" ? 64 : kind === "video" ? 214 : 240,
        },
        { sourcePath: selected, loop: true, volume: 0.6, muted: false },
      );
      addToast("success", `Added ${name}.`);
    } catch (e) {
      addToast("error", extractErrorMessage(e));
    }
  };

  const renderGroup = (title: string, icon: React.ReactNode, items: ResourceTemplate[]) => {
    const filtered = q ? items.filter((i) => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)) : items;
    if (filtered.length === 0) return null;
    const isClosed = Boolean(collapsed[title]) && !q;
    return (
      <div className="mb-3">
        <button
          type="button"
          onClick={() => toggleGroup(title)}
          className="flex w-full items-center justify-between px-3 pb-2 text-[11.5px] font-semibold uppercase tracking-wider hover:text-[var(--text-primary)] transition-colors"
          style={{ color: "var(--text-muted)" }}
        >
          <span className="flex items-center gap-2">{icon} {title}</span>
          {isClosed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
        </button>
        {!isClosed && (
          <div className="grid grid-cols-2 gap-2 px-2.5">
            {filtered.map((item) => (
              <button
                key={item.key}
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("application/catclaws-template", JSON.stringify(item))}
                onClick={() => addTemplate(item)}
                className="flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] active:scale-[0.97]"
                style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)" }}
                title={item.description}
              >
                <span className="truncate w-full text-[12.5px] font-medium text-[var(--text-primary)]">{item.name}</span>
                <span className="truncate w-full text-[11px] mt-0.5 capitalize" style={{ color: "var(--text-muted)" }}>{item.kind}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="fg-panel flex w-[296px] shrink-0 flex-col overflow-hidden">
      {/* Search Bar */}
      <div className="p-3 pb-2.5">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-[10px]" style={{ color: "var(--text-muted)" }} />
          <input
            type="text"
            className="fg-input"
            style={{ paddingLeft: 36, height: 38, borderRadius: 12 }}
            placeholder="Search layers & assets"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Tabs: Layers / Assets / Telemetry */}
      <div className="flex items-center justify-between gap-1.5 border-b px-2.5 pb-2.5" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="grid flex-1 grid-cols-3 gap-0.5 rounded-xl p-1" style={{ background: "var(--bg-input)" }}>
          <button
            type="button"
            onClick={() => setLeftTab("layers")}
            className="rounded-lg py-1.5 text-[11.5px] font-semibold transition-all"
            style={{
              background: leftTab === "layers" ? "var(--bg-elevated)" : "transparent",
              color: leftTab === "layers" ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            Layers
          </button>
          <button
            type="button"
            onClick={() => setLeftTab("assets")}
            className="rounded-lg py-1.5 text-[11.5px] font-semibold transition-all"
            style={{
              background: leftTab === "assets" ? "var(--bg-elevated)" : "transparent",
              color: leftTab === "assets" ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            Assets
          </button>
          <button
            type="button"
            onClick={() => setLeftTab("telemetry")}
            className="rounded-lg py-1.5 text-[11.5px] font-semibold transition-all"
            style={{
              background: leftTab === "telemetry" ? "var(--bg-elevated)" : "transparent",
              color: leftTab === "telemetry" ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            Data
          </button>
        </div>
        {leftTab === "layers" && (
          <button
            type="button"
            className="fg-btn-icon shrink-0"
            style={{ width: 32, height: 32 }}
            onClick={() => addLayer(`Layer ${profile.layers.length + 1}`)}
            title="New Layer"
          >
            <Plus size={16} />
          </button>
        )}
        {leftTab === "telemetry" && (
          <button
            type="button"
            className="fg-btn-icon shrink-0"
            style={{ width: 32, height: 32 }}
            onClick={() => void handleRefreshProviders()}
            title="Refresh Providers"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto py-2.5">
        {leftTab === "layers" ? (
          <div className="space-y-1.5 px-2">
            {sortedLayers.map((layer) => {
              const isLayerSel = selectedLayerId === layer.id;
              const objs = profile.objects
                .filter((o) => o.layerId === layer.id || (!validLayerIds.has(o.layerId) && layer.id === fallbackLayerId))
                .filter((o) => !q || o.name.toLowerCase().includes(q));
              return (
                <div key={layer.id} className="rounded-xl overflow-hidden" style={{ background: isLayerSel ? "rgba(255,255,255,0.035)" : "transparent" }}>
                  <div
                    className="group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                    onClick={() => selectLayer(layer.id)}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-3 w-3 rounded-[4px] shrink-0" style={{ background: layer.color }} />
                      <span className="truncate text-[13px] font-medium">{layer.name}</span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => updateLayer(layer.id, { visible: !layer.visible })} title="Toggle Visibility">
                        {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => updateLayer(layer.id, { locked: !layer.locked })} title="Toggle Lock">
                        {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
                      </button>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => updateLayer(layer.id, { pinned: !layer.pinned })} title="Pin">
                        <Pin size={14} style={{ color: layer.pinned ? "var(--accent)" : undefined }} />
                      </button>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => reorderLayer(layer.id, "up")} title="Move Up"><ArrowUp size={13} /></button>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => reorderLayer(layer.id, "down")} title="Move Down"><ArrowDown size={13} /></button>
                      <button type="button" className="p-1 rounded-md hover:bg-white/10" onClick={() => duplicateLayer(layer.id)} title="Duplicate"><Copy size={13} /></button>
                      {profile.layers.length > 1 && (
                        <button type="button" className="p-1 rounded-md hover:bg-red-500/20 hover:text-red-400" onClick={() => deleteLayer(layer.id)} title="Delete Layer"><Trash2 size={13} /></button>
                      )}
                    </div>
                  </div>
                  {objs.map((o) => {
                    const sel = selectedObjectIds.includes(o.id);
                    return (
                      <div
                        key={o.id}
                        onClick={() => selectObjects([o.id])}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          selectObjects([o.id]);
                          setMenu({
                            x: e.clientX,
                            y: e.clientY,
                            items: [
                              { id: "dup", label: "Duplicate", icon: <Copy size={15} />, onClick: () => duplicateObjects([o.id]) },
                              { id: "del", label: "Delete", icon: <Trash2 size={15} />, danger: true, onClick: () => deleteObjects([o.id]) },
                            ],
                          });
                        }}
                        className="group flex items-center justify-between rounded-lg pl-8 pr-2.5 py-2 text-[12.5px] cursor-pointer transition-colors"
                        style={{
                          background: sel ? "var(--accent-soft)" : "transparent",
                          color: sel ? "#9bd5ff" : "var(--text-secondary)",
                        }}
                      >
                        <span className="truncate font-medium">{o.name}</span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="p-1 rounded hover:bg-white/10" onClick={() => duplicateObjects([o.id])} title="Duplicate"><Copy size={13} /></button>
                          <button type="button" className="p-1 rounded hover:bg-red-500/20 hover:text-red-400" onClick={() => deleteObjects([o.id])} title="Delete"><Trash2 size={13} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : leftTab === "telemetry" ? (
          <div className="space-y-2 px-2.5">
            {telemetry?.providers.map((p) => {
              const pKey = `prov:${p.id}`;
              const isClosed = Boolean(collapsed[pKey]);
              const pMetrics = telemetry.metrics.filter((m) => m.sourceProvider === p.id);
              const color = p.status === "connected" ? "var(--ok)" : p.status === "detected" ? "var(--accent)" : "var(--warn)";
              return (
                <div key={p.id} className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-input)" }}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(pKey)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: color }} />
                      <span className="truncate text-[12.5px] font-semibold">{p.displayName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>{pMetrics.length}</span>
                      {isClosed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    </div>
                  </button>
                  {!isClosed && (
                    <div className="border-t p-2 space-y-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                      {pMetrics.length === 0 ? (
                        <div className="px-1 py-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {p.detail}
                        </div>
                      ) : (
                        pMetrics.map((m) => {
                          const tpl: ResourceTemplate = {
                            key: `metric:${m.id}`,
                            kind: "metric",
                            subtype: "text",
                            name: m.displayName,
                            description: `${m.sourceLabel} · ${m.unit}`,
                            defaultWidth: 180,
                            defaultHeight: 46,
                            config: { metricId: m.id, showUnits: true, baseWidth: 180, baseHeight: 46 },
                          };
                          return (
                            <button
                              key={m.id}
                              type="button"
                              draggable
                              onDragStart={(e) => e.dataTransfer.setData("application/catclaws-template", JSON.stringify(tpl))}
                              onClick={() => addTemplate(tpl)}
                              className="flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[12px] transition-all hover:bg-[var(--bg-hover)] active:scale-[0.98]"
                              style={{ borderColor: "var(--border-subtle)", background: "var(--bg-panel)" }}
                              title="Click or drag onto canvas"
                            >
                              <span className="truncate">{m.displayName}</span>
                              <span className="tabular-nums font-semibold ml-2 shrink-0" style={{ color: "var(--accent)" }}>
                                {m.available && m.value !== null ? `${m.value} ${m.unit}` : "N/A"}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div>
            {renderGroup("Text", <Type size={14} />, TEXT_TEMPLATES)}
            {renderGroup("Clocks (12)", <Clock size={14} />, CLOCK_TEMPLATES)}
            {renderGroup("Widgets", <LayoutGrid size={14} />, WIDGET_TEMPLATES)}
            {renderGroup("Reticles", <Crosshair size={14} />, RETICLE_TEMPLATES)}
            {renderGroup("Shapes", <Shapes size={14} />, SHAPE_TEMPLATES)}
            {renderGroup("Telemetry", <Activity size={14} />, METRIC_TEMPLATES)}
            <div className="px-2.5 pt-1 space-y-2">
              <div className="px-0.5 text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Media Files</div>
              <button type="button" className="fg-btn w-full justify-start" onClick={() => void handleMedia("image")}><ImageIcon size={16} /> Import Image</button>
              <button type="button" className="fg-btn w-full justify-start" onClick={() => void handleMedia("video")}><Film size={16} /> Import Video</button>
              <button type="button" className="fg-btn w-full justify-start" onClick={() => void handleMedia("audio")}><Music size={16} /> Import Audio</button>
            </div>
          </div>
        )}
      </div>
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </aside>
  );
};
