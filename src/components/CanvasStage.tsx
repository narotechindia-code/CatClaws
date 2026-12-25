import React, { useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUp, Copy, Crosshair, Eye, EyeOff, Grid3x3, Lock, Pin, Shapes, Trash2 } from "lucide-react";
import { useCatClawsStore } from "../stores/useCatClawsStore";
import { createObjectFromTemplate, METRIC_TEMPLATES, RETICLE_TEMPLATES, SHAPE_TEMPLATES, type ResourceTemplate } from "../utils/catalog";
import { ObjectRenderer } from "./ObjectRenderer";
import { ToolDock } from "./ToolDock";
import { ContextMenu, type ContextMenuItem } from "./ui/ContextMenu";

type HandleCorner = "se" | "sw" | "ne" | "nw" | "n" | "s" | "e" | "w";

type DragState =
  | { kind: "move"; sx: number; sy: number; origins: Record<string, { x: number; y: number }> }
  | { kind: "resize"; id: string; corner: HandleCorner; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number; oFontSize: number }
  | { kind: "pan"; sx: number; sy: number; px: number; py: number };

export const CanvasStage: React.FC = () => {
  const {
    getActiveProfile,
    getActiveMonitor,
    selectedObjectIds,
    selectedLayerId,
    selectObjects,
    toggleSelectObject,
    updateObject,
    deleteObjects,
    duplicateObjects,
    updateGrid,
    addObject,
    activeTool,
    resizeMode,
    canvasZoom,
    canvasPanX,
    canvasPanY,
    setCanvasTransform,
    previewMode,
    telemetry,
  } = useCatClawsStore();

  const profile = getActiveProfile();
  const monitor = getActiveMonitor();
  const stageRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);

  if (!profile || !monitor) return null;

  const { grid } = profile;
  const monW = monitor.width;
  const monH = monitor.height;
  const snap = (v: number, step: number) => (grid.snapToGrid && step > 1 ? Math.round(v / step) * step : Math.round(v));

  const layerMap = new Map(profile.layers.map((l) => [l.id, l]));
  const sorted = [...profile.objects].sort((a, b) => {
    const la = layerMap.get(a.layerId)?.zIndex ?? 0;
    const lb = layerMap.get(b.layerId)?.zIndex ?? 0;
    return la !== lb ? la - lb : a.zIndex - b.zIndex;
  });

  const handleSize = Math.max(8, Math.min(18, Math.round(9 / Math.max(0.3, canvasZoom))));
  const outlinePx = Math.max(1.2, Math.min(3, 1.6 / Math.max(0.35, canvasZoom)));

  const startDrag = (e: React.PointerEvent, state: DragState) => {
    setDrag(state);
    stageRef.current?.setPointerCapture(e.pointerId);
  };

  const endDrag = (e: React.PointerEvent) => {
    if (drag && stageRef.current?.hasPointerCapture(e.pointerId)) {
      stageRef.current.releasePointerCapture(e.pointerId);
    }
    setDrag(null);
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    if (drag.kind === "pan") {
      setCanvasTransform(canvasZoom, drag.px + (e.clientX - drag.sx), drag.py + (e.clientY - drag.sy));
      return;
    }
    const dx = (e.clientX - drag.sx) / canvasZoom;
    const dy = (e.clientY - drag.sy) / canvasZoom;

    if (drag.kind === "move") {
      for (const [id, o] of Object.entries(drag.origins)) {
        const obj = profile.objects.find((item) => item.id === id);
        if (!obj || obj.locked) continue;
        updateObject(id, { x: snap(o.x + dx, grid.spacingX), y: snap(o.y + dy, grid.spacingY), centerLocked: false }, false);
      }
    } else if (drag.kind === "resize") {
      const obj = profile.objects.find((item) => item.id === drag.id);
      if (!obj || obj.locked) return;
      const minSize = 12;

      if (resizeMode === "single" && drag.corner === "se") {
        const nextW = Math.max(minSize, Math.round(drag.ow + dx));
        const nextH = Math.max(minSize, Math.round(drag.oh + dy));
        const scale = Math.max(0.2, Math.min(nextW / Math.max(1, drag.ow), nextH / Math.max(1, drag.oh)));
        const nextFontSize = Math.max(1, Math.round(drag.oFontSize * scale));
        const nextX = obj.centerLocked ? Math.round((monW - nextW) / 2) : drag.ox;
        const nextY = obj.centerLocked ? Math.round((monH - nextH) / 2) : drag.oy;

        updateObject(
          drag.id,
          { x: nextX, y: nextY, width: nextW, height: nextH, typography: { ...obj.typography, fontSize: nextFontSize } },
          false,
        );
      } else {
        let nextX = drag.ox;
        let nextY = drag.oy;
        let nextW = drag.ow;
        let nextH = drag.oh;

        if (drag.corner === "se") { nextW = Math.max(minSize, Math.round(drag.ow + dx)); nextH = Math.max(minSize, Math.round(drag.oh + dy)); }
        else if (drag.corner === "sw") { nextW = Math.max(minSize, Math.round(drag.ow - dx)); nextH = Math.max(minSize, Math.round(drag.oh + dy)); nextX = drag.ox + (drag.ow - nextW); }
        else if (drag.corner === "ne") { nextW = Math.max(minSize, Math.round(drag.ow + dx)); nextH = Math.max(minSize, Math.round(drag.oh - dy)); nextY = drag.oy + (drag.oh - nextH); }
        else if (drag.corner === "nw") { nextW = Math.max(minSize, Math.round(drag.ow - dx)); nextH = Math.max(minSize, Math.round(drag.oh - dy)); nextX = drag.ox + (drag.ow - nextW); nextY = drag.oy + (drag.oh - nextH); }
        else if (drag.corner === "e") { nextW = Math.max(minSize, Math.round(drag.ow + dx)); }
        else if (drag.corner === "w") { nextW = Math.max(minSize, Math.round(drag.ow - dx)); nextX = drag.ox + (drag.ow - nextW); }
        else if (drag.corner === "s") { nextH = Math.max(minSize, Math.round(drag.oh + dy)); }
        else if (drag.corner === "n") { nextH = Math.max(minSize, Math.round(drag.oh - dy)); nextY = drag.oy + (drag.oh - nextH); }

        if (obj.centerLocked) {
          nextX = Math.round((monW - nextW) / 2);
          nextY = Math.round((monH - nextH) / 2);
        }

        updateObject(drag.id, { x: nextX, y: nextY, width: nextW, height: nextH }, false);
      }
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/catclaws-template");
    if (!raw) return;
    try {
      const tpl = JSON.parse(raw) as ResourceTemplate;
      const layerId = profile.layers.some((l) => l.id === selectedLayerId)
        ? (selectedLayerId as string)
        : profile.layers[0]?.id;
      if (!layerId) return;
      const maxZ = profile.objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
      addObject(createObjectFromTemplate(tpl, layerId, monW, monH, maxZ + 1));
    } catch {
      // ignore invalid drop
    }
  };

  const corners: Array<{ corner: HandleCorner; style: React.CSSProperties; cursor: string }> =
    resizeMode === "points"
      ? [
          { corner: "nw", style: { left: -handleSize / 2, top: -handleSize / 2 }, cursor: "nwse-resize" },
          { corner: "ne", style: { right: -handleSize / 2, top: -handleSize / 2 }, cursor: "nesw-resize" },
          { corner: "sw", style: { left: -handleSize / 2, bottom: -handleSize / 2 }, cursor: "nesw-resize" },
          { corner: "se", style: { right: -handleSize / 2, bottom: -handleSize / 2 }, cursor: "nwse-resize" },
          { corner: "n", style: { left: "50%", top: -handleSize / 2, transform: "translateX(-50%)" }, cursor: "ns-resize" },
          { corner: "s", style: { left: "50%", bottom: -handleSize / 2, transform: "translateX(-50%)" }, cursor: "ns-resize" },
          { corner: "w", style: { left: -handleSize / 2, top: "50%", transform: "translateY(-50%)" }, cursor: "ew-resize" },
          { corner: "e", style: { right: -handleSize / 2, top: "50%", transform: "translateY(-50%)" }, cursor: "ew-resize" },
        ]
      : [{ corner: "se", style: { right: -handleSize / 2, bottom: -handleSize / 2 }, cursor: "nwse-resize" }];

  return (
    <div
      ref={stageRef}
      className="relative flex flex-1 items-center justify-center overflow-hidden"
      style={{ cursor: activeTool === "hand" ? "grab" : "default" }}
      onPointerMove={onMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onContextMenu={(e) => {
        e.preventDefault();
        const validLayerId = profile.layers.some((l) => l.id === selectedLayerId)
          ? (selectedLayerId as string)
          : profile.layers[0]?.id;
        const maxZ = profile.objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
        setMenu({
          x: e.clientX,
          y: e.clientY,
          items: [
            { id: "add-rect", label: "Add Rectangle", icon: <Shapes size={15} />, onClick: () => validLayerId && addObject(createObjectFromTemplate(SHAPE_TEMPLATES[0], validLayerId, monW, monH, maxZ + 1)) },
            { id: "add-rrect", label: "Add Rounded Rect", icon: <Shapes size={15} />, onClick: () => validLayerId && addObject(createObjectFromTemplate(SHAPE_TEMPLATES[1], validLayerId, monW, monH, maxZ + 1)) },
            { id: "add-ret", label: "Add Center Crosshair", icon: <Crosshair size={15} />, onClick: () => validLayerId && addObject(createObjectFromTemplate(RETICLE_TEMPLATES[5], validLayerId, monW, monH, maxZ + 1)) },
            { id: "add-met", label: "Add Telemetry Panel", icon: <Activity size={15} />, dividerAfter: true, onClick: () => validLayerId && addObject(createObjectFromTemplate(METRIC_TEMPLATES[5], validLayerId, monW, monH, maxZ + 1)) },
            { id: "grid", label: grid.visible ? "Hide Grid" : "Show Grid", icon: <Grid3x3 size={15} />, onClick: () => updateGrid({ visible: !grid.visible }) },
          ],
        });
      }}
      onWheel={(e) => {
        if (e.ctrlKey) {
          e.preventDefault();
          setCanvasTransform(canvasZoom + (e.deltaY < 0 ? 0.08 : -0.08), canvasPanX, canvasPanY);
        }
      }}
      onPointerDown={(e) => {
        if (activeTool === "hand" || e.button === 1 || e.altKey) {
          startDrag(e, { kind: "pan", sx: e.clientX, sy: e.clientY, px: canvasPanX, py: canvasPanY });
          return;
        }
        if (e.target === e.currentTarget) selectObjects([]);
      }}
    >
      <div
        className="relative shrink-0"
        style={{
          width: monW,
          height: monH,
          transform: `translate(${canvasPanX}px, ${canvasPanY}px) scale(${canvasZoom})`,
          transformOrigin: "center center",
          background: "#090a0d",
          border: "1px solid rgba(255,255,255,0.14)",
          boxShadow: "0 30px 90px rgba(0,0,0,0.65)",
        }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget && activeTool === "select") selectObjects([]);
        }}
      >
        <div
          className="pointer-events-none absolute -top-9 left-0 flex items-center gap-2 text-[24px] font-medium tracking-tight whitespace-nowrap"
          style={{ color: "rgba(255,255,255,0.45)" }}
        >
          <span>{profile.name}</span>
          <span className="text-[18px]" style={{ color: "rgba(255,255,255,0.25)" }}>{monW} × {monH}</span>
        </div>

        {grid.visible && !previewMode && (
          <svg className="pointer-events-none absolute inset-0" width={monW} height={monH} style={{ opacity: grid.opacity }}>
            <defs>
              <pattern id="fg-grid" width={Math.max(8, grid.spacingX)} height={Math.max(8, grid.spacingY)} patternUnits="userSpaceOnUse">
                {grid.showHorizontal && <line x1="0" y1="0" x2={Math.max(8, grid.spacingX)} y2="0" stroke={grid.color} strokeWidth={grid.thickness} strokeDasharray={grid.style === "dashed" ? "6 4" : undefined} />}
                {grid.showVertical && <line x1="0" y1="0" x2="0" y2={Math.max(8, grid.spacingY)} stroke={grid.color} strokeWidth={grid.thickness} strokeDasharray={grid.style === "dashed" ? "6 4" : undefined} />}
              </pattern>
            </defs>
            <rect width={monW} height={monH} fill="url(#fg-grid)" />
            <line x1={monW / 2} y1="0" x2={monW / 2} y2={monH} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="10 8" opacity="0.3" />
            <line x1="0" y1={monH / 2} x2={monW} y2={monH / 2} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="10 8" opacity="0.3" />
          </svg>
        )}

        {sorted.map((obj) => {
          const layer = layerMap.get(obj.layerId);
          if (!obj.visible || (layer && !layer.visible)) return null;
          const isSel = selectedObjectIds.includes(obj.id);
          const effX = obj.centerLocked ? (monW - obj.width) / 2 : obj.x;
          const effY = obj.centerLocked ? (monH - obj.height) / 2 : obj.y;

          return (
            <div
              key={obj.id}
              style={{
                position: "absolute",
                left: effX,
                top: effY,
                width: obj.width,
                height: obj.height,
                transform: obj.rotation ? `rotate(${obj.rotation}deg)` : undefined,
                opacity: layer?.opacity ?? 1,
                cursor: activeTool === "hand" ? "grab" : obj.locked || layer?.locked ? "default" : "move",
                outline: isSel && !previewMode ? `${outlinePx}px solid var(--accent)` : "none",
                outlineOffset: 1,
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectObjects([obj.id]);
                setMenu({
                  x: e.clientX,
                  y: e.clientY,
                  items: [
                    { id: "dup", label: "Duplicate", icon: <Copy size={15} />, onClick: () => duplicateObjects([obj.id]) },
                    { id: "center", label: "Lock Exact Center", icon: <Crosshair size={15} />, onClick: () => updateObject(obj.id, { x: Math.round((monW - obj.width) / 2), y: Math.round((monH - obj.height) / 2), centerLocked: true }) },
                    { id: "fwd", label: "Bring Forward", icon: <ArrowUp size={15} />, onClick: () => updateObject(obj.id, { zIndex: obj.zIndex + 1 }) },
                    { id: "back", label: "Send Backward", icon: <ArrowDown size={15} />, dividerAfter: true, onClick: () => updateObject(obj.id, { zIndex: obj.zIndex - 1 }) },
                    { id: "vis", label: obj.visible ? "Hide" : "Show", icon: obj.visible ? <EyeOff size={15} /> : <Eye size={15} />, onClick: () => updateObject(obj.id, { visible: !obj.visible }) },
                    { id: "lock", label: obj.locked ? "Unlock" : "Lock", icon: <Lock size={15} />, onClick: () => updateObject(obj.id, { locked: !obj.locked }) },
                    { id: "pin", label: obj.pinned ? "Unpin" : "Pin", icon: <Pin size={15} />, dividerAfter: true, onClick: () => updateObject(obj.id, { pinned: !obj.pinned }) },
                    { id: "del", label: "Delete", icon: <Trash2 size={15} />, danger: true, onClick: () => deleteObjects([obj.id]) },
                  ],
                });
              }}
              onPointerDown={(e) => {
                if (activeTool === "hand") return;
                e.stopPropagation();
                if (previewMode) return;
                if (e.shiftKey) { toggleSelectObject(obj.id); return; }
                const nextSel = selectedObjectIds.includes(obj.id) ? selectedObjectIds : [obj.id];
                selectObjects(nextSel);
                if (obj.locked || layer?.locked) return;
                const origins: Record<string, { x: number; y: number }> = {};
                for (const id of nextSel) {
                  const item = profile.objects.find((x) => x.id === id);
                  if (item) origins[id] = { x: item.centerLocked ? (monW - item.width) / 2 : item.x, y: item.centerLocked ? (monH - item.height) / 2 : item.y };
                }
                startDrag(e, { kind: "move", sx: e.clientX, sy: e.clientY, origins });
              }}
            >
              <ObjectRenderer obj={obj} telemetry={telemetry} interactiveControls={previewMode} />
              {isSel && !previewMode && !obj.locked && !layer?.locked && corners.map(({ corner, style, cursor }) => (
                <div
                  key={corner}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startDrag(e, {
                      kind: "resize",
                      id: obj.id,
                      corner,
                      sx: e.clientX,
                      sy: e.clientY,
                      ox: effX,
                      oy: effY,
                      ow: obj.width,
                      oh: obj.height,
                      oFontSize: obj.typography.fontSize,
                    });
                  }}
                  style={{
                    position: "absolute",
                    ...style,
                    width: handleSize,
                    height: handleSize,
                    borderRadius: Math.max(3, handleSize * 0.25),
                    background: "#ffffff",
                    border: `${outlinePx}px solid var(--accent)`,
                    cursor,
                    zIndex: 10,
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
        <ToolDock />
      </div>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </div>
  );
};
