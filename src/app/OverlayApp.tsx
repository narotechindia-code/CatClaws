import React, { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import type { CatClawsConfig, MonitorInfo, OverlayRuntimeState, TelemetrySnapshot } from "../types/catclaws";
import { api } from "../utils/ipc";
import { ObjectRenderer } from "../components/ObjectRenderer";

export const OverlayApp: React.FC = () => {
  const [config, setConfig] = useState<CatClawsConfig | null>(null);
  const [runtime, setRuntime] = useState<OverlayRuntimeState | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);

  const targetMonitorId = new URLSearchParams(window.location.search).get("monitorId");

  useEffect(() => {
    void Promise.all([
      api.getConfig(),
      api.getRuntimeState(),
      api.getTelemetrySnapshot(),
      api.getMonitors(),
    ]).then(([cfg, rt, tel, mons]) => {
      setConfig(cfg);
      setRuntime(rt);
      setTelemetry(tel);
      setMonitors(mons);
    });

    const u1 = listen<CatClawsConfig>("overlay:config-updated", (e) => setConfig(e.payload));
    const u2 = listen<OverlayRuntimeState>("overlay:state-changed", (e) => setRuntime(e.payload));
    const u3 = listen<TelemetrySnapshot>("telemetry:snapshot", (e) => setTelemetry(e.payload));
    const u4 = listen<MonitorInfo[]>("monitors:changed", (e) => setMonitors(e.payload));
    return () => {
      void u1.then((u) => u());
      void u2.then((u) => u());
      void u3.then((u) => u());
      void u4.then((u) => u());
    };
  }, []);

  if (!config || !runtime || !runtime.enabled || !runtime.visible) return null;

  const mon = monitors.find((m) => m.id === (targetMonitorId || runtime.activeMonitorId)) ?? monitors[0];
  const profile = config.profiles.find((p) => p.id === config.activeProfileId) ?? config.profiles[0];
  if (!profile || !mon) return null;

  const layers = new Map(profile.layers.map((l) => [l.id, l]));
  const sorted = [...profile.objects].sort((a, b) => {
    const la = layers.get(a.layerId)?.zIndex ?? 0;
    const lb = layers.get(b.layerId)?.zIndex ?? 0;
    return la !== lb ? la - lb : a.zIndex - b.zIndex;
  });

  const vw = window.innerWidth || mon.width;
  const vh = window.innerHeight || mon.height;
  const scaleX = vw / mon.width;
  const scaleY = vh / mon.height;

  return (
    <div style={{ position: "fixed", inset: 0, background: "transparent", overflow: "hidden", pointerEvents: runtime.mode === "interactive" ? "auto" : "none" }}>
      {sorted.map((obj) => {
        const layer = layers.get(obj.layerId);
        if (!obj.visible || (layer && !layer.visible)) return null;
        const w = obj.width * scaleX;
        const h = obj.height * scaleY;
        const x = obj.centerLocked ? (vw - w) / 2 : obj.x * scaleX;
        const y = obj.centerLocked ? (vh - h) / 2 : obj.y * scaleY;
        return (
          <div
            key={obj.id}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: w,
              height: h,
              transform: obj.rotation ? `rotate(${obj.rotation}deg)` : undefined,
              opacity: layer?.opacity ?? 1,
            }}
          >
            <ObjectRenderer
              obj={obj}
              telemetry={telemetry}
              paused={runtime.paused}
              suspended={!runtime.enabled}
              interactiveControls={runtime.mode === "interactive"}
            />
          </div>
        );
      })}
    </div>
  );
};
