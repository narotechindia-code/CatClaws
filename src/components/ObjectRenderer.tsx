import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import type { MetricSample, OverlayObject, TelemetrySnapshot } from "../types/catclaws";
import { api } from "../utils/ipc";

interface ObjectRendererProps {
  obj: OverlayObject;
  telemetry: TelemetrySnapshot | null;
  paused?: boolean;
  suspended?: boolean;
  interactiveControls?: boolean;
}

function getMetric(telemetry: TelemetrySnapshot | null, id: string): MetricSample | undefined {
  return telemetry?.metrics.find((m) => m.id === id);
}

function formatVal(m: MetricSample | undefined): string {
  if (!m || !m.available || m.value === null || !Number.isFinite(m.value)) return "N/A";
  if (m.unit === "MHz" || m.unit === "MB" || m.unit === "W") return `${Math.round(m.value)}`;
  if (m.unit === "GB" || m.unit === "MB/s" || m.unit === "ms") return m.value.toFixed(2);
  return m.value.toFixed(1);
}

function ScaledInner({
  obj,
  fallbackW,
  fallbackH,
  children,
}: {
  obj: OverlayObject;
  fallbackW: number;
  fallbackH: number;
  children: React.ReactNode;
}) {
  const baseW = Math.max(24, Number(obj.config.baseWidth ?? fallbackW));
  const baseH = Math.max(24, Number(obj.config.baseHeight ?? fallbackH));
  const sx = obj.width / baseW;
  const sy = obj.height / baseH;
  const scale = Math.max(0.25, Math.min(sx, sy));

  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden">
      <div
        style={{
          width: baseW,
          height: baseH,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          flexShrink: 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}

export const ObjectRenderer: React.FC<ObjectRendererProps> = ({
  obj,
  telemetry,
  paused = false,
  suspended = false,
  interactiveControls = false,
}) => {
  const { appearance, typography, animation } = obj;
  const animCss =
    animation.enabled && !paused && !suspended && animation.style !== "none"
      ? `cc-${animation.style} ${Math.max(50, Math.round(animation.durationMs / Math.max(0.05, animation.speed)))}ms ease-in-out ${animation.looping ? "infinite" : "1"}`
      : undefined;

  const extraTransform = [
    obj.config.flipX ? "scaleX(-1)" : "",
    obj.config.flipY ? "scaleY(-1)" : "",
    Number(obj.config.skewX ?? 0) !== 0 ? `skewX(${Number(obj.config.skewX)}deg)` : "",
    Number(obj.config.skewY ?? 0) !== 0 ? `skewY(${Number(obj.config.skewY)}deg)` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const style: React.CSSProperties = {
    width: "100%",
    height: "100%",
    opacity: appearance.opacity,
    background:
      obj.kind === "shape" || obj.kind === "reticle"
        ? "transparent"
        : Boolean(obj.config.gradientEnabled)
          ? `linear-gradient(${Number(obj.config.gradientAngle ?? 135)}deg, ${appearance.background}, ${String(obj.config.gradientColor2 ?? "#0c8ce9")})`
          : appearance.background,
    borderRadius: obj.kind === "shape" ? 0 : appearance.borderRadius,
    border:
      obj.kind === "shape" || obj.kind === "reticle" || appearance.borderStyle === "none" || appearance.borderThickness <= 0
        ? "none"
        : `${appearance.borderThickness}px ${appearance.borderStyle} ${appearance.borderColor}`,
    outline:
      Number(obj.config.outlineWidth ?? 0) > 0
        ? `${Number(obj.config.outlineWidth)}px solid ${String(obj.config.outlineColor ?? "#1890ff")}`
        : undefined,
    boxShadow: appearance.shadowEnabled ? `0 8px ${appearance.shadowBlur}px ${appearance.shadowColor}` : undefined,
    backdropFilter: appearance.backdropBlur > 0 ? `blur(${appearance.backdropBlur}px)` : undefined,
    mixBlendMode: (obj.config.blendMode as React.CSSProperties["mixBlendMode"]) ?? "normal",
    transform: extraTransform || undefined,
    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize,
    fontWeight: typography.fontWeight,
    fontStyle: typography.fontStyle,
    textAlign: typography.textAlign,
    lineHeight: typography.lineHeight,
    letterSpacing: `${typography.letterSpacing}px`,
    wordSpacing: `${Number(obj.config.wordSpacing ?? 0)}px`,
    textTransform: (obj.config.textTransform as React.CSSProperties["textTransform"]) ?? "none",
    textDecoration: [
      obj.config.underline ? "underline" : "",
      obj.config.strikethrough ? "line-through" : "",
    ]
      .filter(Boolean)
      .join(" ") || "none",
    textShadow: obj.config.textShadow ? "0 2px 6px rgba(0,0,0,0.85)" : undefined,
    padding:
      obj.kind === "shape" || obj.kind === "reticle"
        ? undefined
        : `${Number(obj.config.paddingY ?? 0)}px ${Number(obj.config.paddingX ?? 0)}px`,
    color: typography.textColor,
    animation: animCss,
    overflow: "hidden",
    boxSizing: "border-box",
  };

  return (
    <div style={style}>
      {obj.kind === "shape" && <ShapeView obj={obj} />}
      {obj.kind === "reticle" && <ReticleView obj={obj} />}
      {obj.kind === "text" && <TextView obj={obj} />}
      {obj.kind === "clock" && <ClockView obj={obj} paused={paused} />}
      {obj.kind === "widget" && <WidgetView obj={obj} telemetry={telemetry} paused={paused} interactiveControls={interactiveControls} />}
      {obj.kind === "metric" && <MetricWidgetView obj={obj} telemetry={telemetry} />}
      {obj.kind === "image" && <ImageView obj={obj} />}
      {obj.kind === "video" && <VideoView obj={obj} paused={paused} suspended={suspended} interactiveControls={interactiveControls} />}
      {obj.kind === "audio" && <AudioView obj={obj} suspended={suspended} interactiveControls={interactiveControls} />}
    </div>
  );
};

const TextView: React.FC<{ obj: OverlayObject }> = ({ obj }) => {
  const text = String(obj.config.text ?? obj.name);
  return (
    <ScaledInner obj={obj} fallbackW={220} fallbackH={48}>
      <div
        className="flex h-full w-full items-center px-3"
        style={{
          justifyContent:
            obj.typography.textAlign === "center"
              ? "center"
              : obj.typography.textAlign === "right"
                ? "flex-end"
                : "flex-start",
          fontFamily: obj.typography.fontFamily,
          fontSize: obj.typography.fontSize,
          fontWeight: obj.typography.fontWeight,
          fontStyle: obj.typography.fontStyle,
          letterSpacing: `${obj.typography.letterSpacing}px`,
          wordSpacing: `${Number(obj.config.wordSpacing ?? 0)}px`,
          lineHeight: obj.typography.lineHeight,
          color: obj.typography.textColor,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {text}
      </div>
    </ScaledInner>
  );
};

const pad2 = (n: number) => String(n).padStart(2, "0");

const ClockView: React.FC<{ obj: OverlayObject; paused: boolean }> = ({ obj, paused }) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [paused]);

  const use24h = Boolean(obj.config.use24h ?? obj.subtype !== "digital-12h");
  const showSec = Boolean(obj.config.showSeconds ?? (obj.subtype === "digital-seconds" || obj.subtype === "neon-mono"));
  const hRaw = now.getHours();
  const h12 = hRaw % 12 || 12;
  const ampm = hRaw >= 12 ? "PM" : "AM";
  const hh = pad2(use24h ? hRaw : h12);
  const mm = pad2(now.getMinutes());
  const ss = pad2(now.getSeconds());
  const accent = obj.appearance.primaryColor || "#1890ff";
  const dateStr = now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const dayPct = ((hRaw * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400) * 100;

  if (obj.subtype === "analog-classic" || obj.subtype === "analog-minimal") {
    const secDeg = now.getSeconds() * 6;
    const minDeg = now.getMinutes() * 6 + now.getSeconds() * 0.1;
    const hrDeg = (hRaw % 12) * 30 + now.getMinutes() * 0.5;
    return (
      <div className="flex h-full w-full items-center justify-center p-1">
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <circle cx="50" cy="50" r="46" fill="rgba(18,20,26,0.9)" stroke={accent} strokeWidth="2.5" />
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1="50"
              y1={obj.subtype === "analog-classic" ? "9" : "10"}
              x2="50"
              y2={obj.subtype === "analog-classic" ? (i % 3 === 0 ? "18" : "14") : "12"}
              stroke="#e5e7eb"
              strokeWidth={i % 3 === 0 ? "2.4" : "1.2"}
              transform={`rotate(${i * 30} 50 50)`}
            />
          ))}
          <line x1="50" y1="50" x2="50" y2="27" stroke="#f5f6f8" strokeWidth="3.5" strokeLinecap="round" transform={`rotate(${hrDeg} 50 50)`} />
          <line x1="50" y1="50" x2="50" y2="18" stroke="#f5f6f8" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${minDeg} 50 50)`} />
          <line x1="50" y1="54" x2="50" y2="14" stroke={accent} strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${secDeg} 50 50)`} />
          <circle cx="50" cy="50" r="3" fill={accent} />
        </svg>
      </div>
    );
  }

  return (
    <ScaledInner obj={obj} fallbackW={210} fallbackH={72}>
      {obj.subtype === "stacked" ? (
        <div className="flex h-full w-full flex-col items-center justify-center leading-none tabular-nums">
          <span className="text-[48px] font-bold" style={{ color: obj.typography.textColor }}>{hh}</span>
          <span className="text-[48px] font-bold" style={{ color: accent }}>{mm}</span>
        </div>
      ) : obj.subtype === "flip-cards" ? (
        <div className="flex h-full w-full items-center justify-center gap-2 p-2 tabular-nums">
          <div className="flex h-full flex-1 items-center justify-center rounded-xl bg-white/10 text-[34px] font-bold">{hh}</div>
          <span className="text-[28px] font-bold" style={{ color: accent }}>:</span>
          <div className="flex h-full flex-1 items-center justify-center rounded-xl bg-white/10 text-[34px] font-bold">{mm}</div>
        </div>
      ) : obj.subtype === "progress-day" ? (
        <div className="flex h-full w-full flex-col justify-center gap-2 px-4">
          <div className="flex items-baseline justify-between tabular-nums">
            <span className="text-[28px] font-semibold">{hh}:{mm}</span>
            <span className="text-[12px]" style={{ color: "var(--text-secondary)" }}>{dayPct.toFixed(0)}%</span>
          </div>
          <div className="h-2 w-full rounded-full overflow-hidden bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${dayPct}%`, background: accent }} />
          </div>
        </div>
      ) : obj.subtype === "utc-dual" ? (
        <div className="flex h-full w-full items-center justify-around px-3 tabular-nums">
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Local</div>
            <div className="text-[22px] font-semibold">{hh}:{mm}</div>
          </div>
          <div className="h-8 w-px bg-white/15" />
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider" style={{ color: accent }}>UTC</div>
            <div className="text-[22px] font-semibold">{pad2(now.getUTCHours())}:{pad2(now.getUTCMinutes())}</div>
          </div>
        </div>
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center px-3 tabular-nums"
          style={{ fontFamily: obj.subtype === "neon-mono" ? "var(--font-mono)" : obj.typography.fontFamily }}
        >
          <div
            className={obj.subtype === "pill-badge" ? "text-[18px] font-semibold" : "text-[34px] font-semibold leading-none"}
            style={{ color: obj.subtype === "neon-mono" ? accent : obj.typography.textColor }}
          >
            {hh}:{mm}{showSec ? `:${ss}` : ""}
            {!use24h && <span className="ml-1.5 text-[14px] font-medium opacity-75">{ampm}</span>}
          </div>
          {obj.subtype === "digital-date" && (
            <div className="mt-1 text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>{dateStr}</div>
          )}
        </div>
      )}
    </ScaledInner>
  );
};

const WidgetView: React.FC<{ obj: OverlayObject; telemetry: TelemetrySnapshot | null; paused: boolean; interactiveControls: boolean }> = ({
  obj,
  telemetry,
  paused,
  interactiveControls,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(obj.subtype === "session-timer");
  const targetSec = Math.max(60, Number(obj.config.minutes ?? 25) * 60);

  useEffect(() => {
    if (!running || paused) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, paused]);

  const displaySec = obj.subtype === "countdown" ? Math.max(0, targetSec - elapsedSec) : elapsedSec;
  const h = Math.floor(displaySec / 3600);
  const m = Math.floor((displaySec % 3600) / 60);
  const s = displaySec % 60;
  const accent = obj.appearance.primaryColor || "#1890ff";

  if (obj.subtype === "system-pill") {
    const cpu = getMetric(telemetry, "cpu.usage");
    const ram = getMetric(telemetry, "ram.usage");
    const fps = getMetric(telemetry, "gaming.fps");
    return (
      <ScaledInner obj={obj} fallbackW={300} fallbackH={46}>
        <div className="flex h-full w-full items-center justify-around px-3 text-[13px] font-semibold tabular-nums">
          <span><span className="opacity-60 mr-1">CPU</span>{formatVal(cpu)}%</span>
          <span className="h-4 w-px bg-white/15" />
          <span><span className="opacity-60 mr-1">RAM</span>{formatVal(ram)}%</span>
          <span className="h-4 w-px bg-white/15" />
          <span style={{ color: accent }}><span className="opacity-75 mr-1">FPS</span>{formatVal(fps)}</span>
        </div>
      </ScaledInner>
    );
  }

  if (obj.subtype === "key-hints") {
    return (
      <ScaledInner obj={obj} fallbackW={320} fallbackH={54}>
        <div className="flex h-full w-full items-center justify-around px-3 text-[11.5px] font-medium">
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 mr-1">Ctrl+Shift+H</kbd>Hide</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 mr-1">Ctrl+Shift+P</kbd>Pause</span>
        </div>
      </ScaledInner>
    );
  }

  if (obj.subtype === "accent-badge") {
    return (
      <ScaledInner obj={obj} fallbackW={160} fallbackH={44}>
        <div className="flex h-full w-full items-center justify-center gap-2 text-[13px] font-bold tracking-wider uppercase">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} />
          <span>{String(obj.config.text ?? "PRO MODE")}</span>
        </div>
      </ScaledInner>
    );
  }

  return (
    <ScaledInner obj={obj} fallbackW={200} fallbackH={72}>
      <div className="flex h-full w-full items-center justify-between gap-2 px-4 tabular-nums">
        <div>
          <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            {obj.subtype === "countdown" ? "Countdown" : obj.subtype === "stopwatch" ? "Stopwatch" : "Session"}
          </div>
          <div className="text-[24px] font-bold leading-tight">{h > 0 ? `${pad2(h)}:` : ""}{pad2(m)}:{pad2(s)}</div>
        </div>
        {(interactiveControls || obj.subtype !== "session-timer") && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setRunning((r) => !r)} className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20">
              {running ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button type="button" onClick={() => { setRunning(false); setElapsedSec(0); }} className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20">
              <RotateCcw size={13} />
            </button>
          </div>
        )}
      </div>
    </ScaledInner>
  );
};

const ShapeView: React.FC<{ obj: OverlayObject }> = ({ obj }) => {
  const { primaryColor, background, borderColor, borderThickness, borderRadius, borderStyle } = obj.appearance;
  const stroke = borderStyle === "none" ? "none" : borderColor;
  const sw = borderStyle === "none" ? 0 : borderThickness;
  const dash = borderStyle === "dashed" ? "8 5" : borderStyle === "dotted" ? "2 4" : undefined;

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${Math.max(1, obj.width)} ${Math.max(1, obj.height)}`} preserveAspectRatio="none">
      {(obj.subtype === "rect" || obj.subtype === "rounded-rect") && (
        <rect x={sw / 2} y={sw / 2} rx={borderRadius} ry={borderRadius} width={Math.max(0, obj.width - sw)} height={Math.max(0, obj.height - sw)} fill={background} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
      {(obj.subtype === "circle" || obj.subtype === "ellipse") && (
        <ellipse cx={obj.width / 2} cy={obj.height / 2} rx={Math.max(0, obj.width / 2 - sw / 2)} ry={Math.max(0, obj.height / 2 - sw / 2)} fill={background} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
      {obj.subtype === "line-h" && (
        <line x1={0} y1={obj.height / 2} x2={obj.width} y2={obj.height / 2} stroke={primaryColor} strokeWidth={Math.max(2, sw || 2)} strokeDasharray={dash} />
      )}
      {obj.subtype === "line-v" && (
        <line x1={obj.width / 2} y1={0} x2={obj.width / 2} y2={obj.height} stroke={primaryColor} strokeWidth={Math.max(2, sw || 2)} strokeDasharray={dash} />
      )}
      {obj.subtype === "arrow" && (
        <g stroke={primaryColor} fill={primaryColor} strokeWidth={Math.max(2, sw || 2)}>
          <line x1={4} y1={obj.height / 2} x2={Math.max(10, obj.width - 14)} y2={obj.height / 2} />
          <polygon points={`${obj.width - 2},${obj.height / 2} ${obj.width - 16},${obj.height / 2 - 7} ${obj.width - 16},${obj.height / 2 + 7}`} />
        </g>
      )}
      {obj.subtype === "triangle" && (
        <polygon points={`${obj.width / 2},${sw} ${obj.width - sw},${obj.height - sw} ${sw},${obj.height - sw}`} fill={background} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
      {obj.subtype === "polygon" && (
        <polygon
          points={[
            `${obj.width * 0.25},${sw}`, `${obj.width * 0.75},${sw}`,
            `${obj.width - sw},${obj.height * 0.5}`, `${obj.width * 0.75},${obj.height - sw}`,
            `${obj.width * 0.25},${obj.height - sw}`, `${sw},${obj.height * 0.5}`,
          ].join(" ")}
          fill={background}
          stroke={stroke}
          strokeWidth={sw}
          strokeDasharray={dash}
        />
      )}
      {obj.subtype === "custom-path" && (
        <path d={String(obj.config.pathData ?? "M60 10 L105 95 L60 72 L15 95 Z")} fill={background} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
      )}
    </svg>
  );
};

const ReticleView: React.FC<{ obj: OverlayObject }> = ({ obj }) => {
  const size = 64;
  const c = size / 2;
  const color = obj.appearance.primaryColor || "#22c55e";
  const outlineColor = obj.appearance.secondaryColor || "#000000";
  const thickness = Number(obj.config.thickness ?? 2);
  const gap = Number(obj.config.gap ?? 4) * 1.4;
  const outline = Boolean(obj.config.outline ?? true);
  const outlineT = Number(obj.config.outlineThickness ?? 1);
  const centerDot = Boolean(obj.config.centerDot ?? false);
  const dotSize = Number(obj.config.dotSize ?? 2.5);
  const armLen = Math.max(4, c - gap - 4);

  const draw = (strokeCol: string, extra: number) => {
    const sw = thickness + extra;
    switch (obj.subtype) {
      case "dot":
      case "minimal-dot":
        return <circle cx={c} cy={c} r={dotSize + extra / 2} fill={strokeCol} />;
      case "circle":
        return <circle cx={c} cy={c} r={c - 10} fill="none" stroke={strokeCol} strokeWidth={sw} />;
      case "hollow-circle":
        return <circle cx={c} cy={c} r={c - 12} fill="none" stroke={strokeCol} strokeWidth={Math.max(1, sw * 0.7)} />;
      case "square":
        return <rect x={14} y={14} width={size - 28} height={size - 28} fill="none" stroke={strokeCol} strokeWidth={sw} />;
      case "diamond":
        return <polygon points={`${c},10 ${size - 10},${c} ${c},${size - 10} 10,${c}`} fill="none" stroke={strokeCol} strokeWidth={sw} />;
      case "circle-crosshair":
        return (
          <g stroke={strokeCol} strokeWidth={sw} fill="none">
            <circle cx={c} cy={c} r={14} />
            <line x1={c} y1={4} x2={c} y2={15} />
            <line x1={c} y1={size - 15} x2={c} y2={size - 4} />
            <line x1={4} y1={c} x2={15} y2={c} />
            <line x1={size - 15} y1={c} x2={size - 4} y2={c} />
          </g>
        );
      case "four-point":
        return (
          <g stroke={strokeCol} strokeWidth={sw} strokeLinecap="round">
            <line x1={c} y1={c - gap} x2={c} y2={c - gap - 8} />
            <line x1={c} y1={c + gap} x2={c} y2={c + gap + 8} />
            <line x1={c - gap} y1={c} x2={c - gap - 8} y2={c} />
            <line x1={c + gap} y1={c} x2={c + gap + 8} y2={c} />
          </g>
        );
      case "t-style":
        return (
          <g stroke={strokeCol} strokeWidth={sw} strokeLinecap="square">
            <line x1={c} y1={c + gap} x2={c} y2={c + gap + armLen} />
            <line x1={c - gap} y1={c} x2={c - gap - armLen} y2={c} />
            <line x1={c + gap} y1={c} x2={c + gap + armLen} y2={c} />
          </g>
        );
      case "custom":
        return (
          <g stroke={strokeCol} strokeWidth={sw} fill="none" strokeLinecap="square">
            <path d="M18 22 L18 16 L24 16 M46 22 L46 16 L40 16 M18 42 L18 48 L24 48 M46 42 L46 48 L40 48" />
            <circle cx={c} cy={c} r={dotSize} fill={strokeCol} stroke="none" />
          </g>
        );
      default:
        return (
          <g stroke={strokeCol} strokeWidth={sw} strokeLinecap="square">
            <line x1={c} y1={c - gap} x2={c} y2={Math.max(2, c - gap - armLen)} />
            <line x1={c} y1={c + gap} x2={c} y2={Math.min(size - 2, c + gap + armLen)} />
            <line x1={c - gap} y1={c} x2={Math.max(2, c - gap - armLen)} y2={c} />
            <line x1={c + gap} y1={c} x2={Math.min(size - 2, c + gap + armLen)} y2={c} />
            {centerDot && <circle cx={c} cy={c} r={dotSize} fill={strokeCol} stroke="none" />}
          </g>
        );
    }
  };

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible" }}>
      {outline && draw(outlineColor, outlineT * 2)}
      {draw(color, 0)}
    </svg>
  );
};

const MetricWidgetView: React.FC<{ obj: OverlayObject; telemetry: TelemetrySnapshot | null }> = ({ obj, telemetry }) => {
  const accent = obj.appearance.primaryColor || "#1890ff";
  const showUnits = Boolean(obj.config.showUnits ?? true);
  const showLabel = Boolean(obj.config.showLabel ?? true);
  const showSource = Boolean(obj.config.showSource ?? false);
  const wordGap = Math.max(0, Number(obj.config.wordSpacing ?? 10));
  const alignJustify =
    obj.typography.textAlign === "center"
      ? "center"
      : obj.typography.textAlign === "right"
        ? "flex-end"
        : "flex-start";
  const textStyle: React.CSSProperties = {
    fontFamily: obj.typography.fontFamily,
    fontSize: `${obj.typography.fontSize}px`,
    fontWeight: obj.typography.fontWeight,
    fontStyle: obj.typography.fontStyle,
    lineHeight: obj.typography.lineHeight,
    letterSpacing: `${obj.typography.letterSpacing}px`,
    wordSpacing: `${wordGap}px`,
    color: obj.typography.textColor,
  };

  if (obj.subtype === "multi-panel" || obj.subtype === "table") {
    const ids = Array.isArray(obj.config.metrics)
      ? (obj.config.metrics as string[])
      : ["cpu.usage", "ram.usage", "gaming.fps"];
    return (
      <div className="flex h-full w-full flex-col justify-center overflow-hidden p-3" style={{ ...textStyle, gap: `${Math.max(2, Math.round((obj.typography.lineHeight - 0.8) * 12))}px` }}>
        <div className="flex items-center justify-between uppercase opacity-60" style={{ fontSize: "0.78em", fontWeight: 600 }}>
          <span className="truncate">{obj.name}</span>
          <span style={{ color: "#22c55e" }}>LIVE</span>
        </div>
        <div className="flex flex-col" style={{ gap: `${Math.max(2, Math.round((obj.typography.lineHeight - 0.8) * 10))}px` }}>
          {ids.map((id) => {
            const m = getMetric(telemetry, id);
            return (
              <div
                key={id}
                className="flex items-center"
                style={{
                  justifyContent: alignJustify,
                  gap: `${wordGap}px`,
                  opacity: m?.isStale ? 0.5 : 1,
                }}
              >
                <span className="truncate" style={{ color: "var(--text-secondary)" }}>{m?.displayName ?? id}</span>
                <span className="tabular-nums font-semibold shrink-0">{formatVal(m)}{m?.available && showUnits ? ` ${m.unit}` : ""}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const metricId = String(obj.config.metricId ?? "cpu.usage");
  const m = getMetric(telemetry, metricId);
  const valText = formatVal(m);
  const pct = m?.value !== null && m?.value !== undefined && m.available ? Math.max(0, Math.min(100, m.value)) : 0;

  if (obj.subtype === "bar") {
    return (
      <div className="flex h-full w-full flex-col justify-center px-3" style={{ ...textStyle, gap: "6px" }}>
        <div className="flex items-center" style={{ justifyContent: alignJustify, gap: `${wordGap}px` }}>
          <span style={{ color: "var(--text-secondary)" }}>{m?.displayName ?? metricId}</span>
          <span className="tabular-nums font-semibold">{valText}{m?.available && showUnits ? ` ${m.unit}` : ""}</span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-white/10">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: accent }} />
        </div>
      </div>
    );
  }

  if (obj.subtype === "gauge") {
    const r = 38;
    const circ = 2 * Math.PI * r;
    return (
      <div className="flex h-full w-full items-center justify-center p-1">
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
          <circle cx="50" cy="50" r={r} fill="none" stroke={accent} strokeWidth="7" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} strokeLinecap="round" transform="rotate(-90 50 50)" />
          <text x="50" y="49" textAnchor="middle" fill={obj.typography.textColor} fontSize="18" fontWeight="600">{valText}</text>
          <text x="50" y="65" textAnchor="middle" fill="#a1a6b3" fontSize="9">{m?.displayName ?? metricId}</text>
        </svg>
      </div>
    );
  }

  if (obj.subtype === "graph") {
    const hist = m?.history ?? [];
    const maxV = Math.max(10, ...hist, 100);
    const pts = hist.map((v, i) => `${(hist.length > 1 ? (i / (hist.length - 1)) * 100 : 100).toFixed(1)},${(36 - (Math.max(0, Math.min(maxV, v)) / maxV) * 32).toFixed(1)}`).join(" ");
    return (
      <div className="flex h-full w-full flex-col justify-between p-2.5" style={textStyle}>
        <div className="flex items-center" style={{ justifyContent: alignJustify, gap: `${wordGap}px` }}>
          <span style={{ color: "var(--text-secondary)" }}>{m?.displayName ?? metricId}</span>
          <span className="tabular-nums font-semibold">{valText}{m?.available && showUnits ? ` ${m.unit}` : ""}</span>
        </div>
        <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="h-full w-full min-h-[28px]">
          {hist.length > 1 ? (
            <polyline fill="none" stroke={accent} strokeWidth="2" points={pts} />
          ) : (
            <line x1="0" y1="30" x2="100" y2="30" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="3 3" />
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      className="flex h-full w-full items-center px-3 overflow-hidden"
      style={{
        ...textStyle,
        justifyContent: alignJustify,
        gap: `${wordGap}px`,
      }}
    >
      {showLabel && (
        <span className="shrink-0" style={{ color: "var(--text-secondary)" }}>
          {m?.displayName ?? metricId}
          {showSource && m ? ` (${m.sourceLabel})` : ""}
        </span>
      )}
      <span className="tabular-nums font-semibold shrink-0">{valText}{m?.available && showUnits ? ` ${m.unit}` : ""}</span>
    </div>
  );
};

const ImageView: React.FC<{ obj: OverlayObject }> = ({ obj }) => {
  const sourcePath = String(obj.config.sourcePath ?? "");
  if (!sourcePath) {
    return <div className="flex h-full w-full items-center justify-center border border-dashed text-[12px]" style={{ borderColor: "var(--border-strong)", color: "var(--text-muted)" }}>No image</div>;
  }
  return <img src={api.toAssetUrl(sourcePath)} alt={obj.name} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />;
};

const VideoView: React.FC<{ obj: OverlayObject; paused: boolean; suspended: boolean; interactiveControls: boolean }> = ({ obj, paused, suspended, interactiveControls }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const sourcePath = String(obj.config.sourcePath ?? "");
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.volume = Math.max(0, Math.min(1, Number(obj.config.volume ?? 0.5)));
    el.muted = Boolean(obj.config.muted ?? false);
    if (paused || suspended || !playing) el.pause();
    else void el.play().catch(() => undefined);
  }, [paused, suspended, playing, obj.config.volume, obj.config.muted, sourcePath]);

  if (!sourcePath || suspended) {
    return <div className="flex h-full w-full items-center justify-center border border-dashed text-[12px]" style={{ borderColor: "var(--border-strong)", color: "var(--text-muted)" }}>{suspended ? "Suspended" : "No video"}</div>;
  }

  return (
    <div className="relative h-full w-full">
      <video ref={ref} src={api.toAssetUrl(sourcePath)} loop={Boolean(obj.config.loop ?? true)} playsInline style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      {interactiveControls && (
        <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md px-1.5 py-0.5" style={{ background: "rgba(0,0,0,0.75)" }}>
          <button type="button" className="p-0.5 text-white" onClick={() => setPlaying((p) => !p)}>{playing ? <Pause size={12} /> : <Play size={12} />}</button>
          <button type="button" className="p-0.5 text-white" onClick={() => { if (ref.current) { ref.current.pause(); ref.current.currentTime = 0; } setPlaying(false); }}><Square size={11} /></button>
        </div>
      )}
    </div>
  );
};

const AudioView: React.FC<{ obj: OverlayObject; suspended: boolean; interactiveControls: boolean }> = ({ obj, suspended, interactiveControls }) => {
  const ref = useRef<HTMLAudioElement>(null);
  const sourcePath = String(obj.config.sourcePath ?? "");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(Boolean(obj.config.muted ?? false));
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.volume = Math.max(0, Math.min(1, Number(obj.config.volume ?? 0.6)));
    el.muted = muted;
    if (suspended && playing) { el.pause(); setPlaying(false); }
  }, [obj.config.volume, muted, suspended, playing]);

  const togglePlay = () => {
    const el = ref.current;
    if (!el || !sourcePath) return;
    if (playing) { el.pause(); setPlaying(false); }
    else void el.play().then(() => setPlaying(true)).catch(() => undefined);
  };

  return (
    <ScaledInner obj={obj} fallbackW={280} fallbackH={64}>
      <div className="flex h-full w-full items-center gap-2.5 px-3">
        {sourcePath && (
          <audio
            ref={ref}
            src={api.toAssetUrl(sourcePath)}
            loop={Boolean(obj.config.loop ?? true)}
            onTimeUpdate={(e) => {
              if (e.currentTarget.duration > 0) setProgress((e.currentTarget.currentTime / e.currentTarget.duration) * 100);
            }}
          />
        )}
        <button type="button" disabled={!interactiveControls && !sourcePath} onClick={togglePlay} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium">{obj.name}</div>
          <div className="mt-1 h-1.5 w-full rounded-full overflow-hidden bg-white/15">
            <div className="h-full rounded-full" style={{ width: `${progress}%`, background: obj.appearance.primaryColor || "#1890ff" }} />
          </div>
        </div>
        <button type="button" onClick={() => setMuted((m) => !m)} className="p-1 text-neutral-300">
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
      </div>
    </ScaledInner>
  );
};
