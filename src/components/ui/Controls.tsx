import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  options,
  onChange,
  placeholder = "Select…",
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div ref={wrapRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="fg-select-trigger"
      >
        <span className="truncate">{current ? current.label : placeholder}</span>
        <ChevronDown
          size={16}
          style={{
            color: "var(--text-secondary)",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
            flexShrink: 0,
          }}
        />
      </button>

      {open && (
        <div role="listbox" className="fg-popover fg-animate-pop">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`fg-popover-item ${active ? "active" : ""}`}
              >
                <div className="min-w-0 text-left">
                  <div className="truncate">{opt.label}</div>
                  {opt.hint && (
                    <div className="truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {opt.hint}
                    </div>
                  )}
                </div>
                {active && <Check size={15} style={{ color: "var(--accent)", flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, label }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`fg-switch ${checked ? "on" : ""}`}
    >
      <span className="fg-switch-thumb" />
    </button>
  );
};

interface CustomSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export const CustomSlider: React.FC<CustomSliderProps> = ({
  value,
  min,
  max,
  step = 0.05,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (max - min);
    const snapped = Math.round(raw / step) * step;
    onChange(Number(Math.max(min, Math.min(max, snapped)).toFixed(4)));
  };

  return (
    <div
      ref={trackRef}
      className="fg-slider"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) updateFromClientX(e.clientX);
      }}
    >
      <div className="fg-slider-track">
        <div className="fg-slider-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="fg-slider-thumb" style={{ left: `${pct}%` }} />
    </div>
  );
};

const PRESET_COLORS = [
  "#0c8ce9",
  "#22c55e",
  "#f43f5e",
  "#f59e0b",
  "#a855f7",
  "#ffffff",
  "#94a3b8",
  "#111318",
];

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({ value, onChange }) => {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {PRESET_COLORS.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              title={hex}
              className="h-6 w-6 rounded-full transition-transform hover:scale-110 active:scale-95"
              style={{
                background: hex,
                border: active ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.22)",
                boxShadow: active ? "0 0 0 2px var(--accent)" : "none",
              }}
            />
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <span
          className="h-7 w-7 shrink-0 rounded-lg border"
          style={{ background: value, borderColor: "rgba(255,255,255,0.2)" }}
        />
        <input
          type="text"
          className="fg-input font-mono"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#0c8ce9"
        />
      </div>
    </div>
  );
};

interface NumericInputProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  min,
  max,
  onChange,
  className = "",
}) => {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || raw.trim() === "") {
      setDraft(String(value));
      return;
    }
    let next = parsed;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    setDraft(String(next));
    onChange(next);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      className={`fg-input tabular-nums ${className}`}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() !== "" && raw !== "-") {
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) {
            if (min !== undefined && parsed < min) return;
            if (max !== undefined && parsed > max) return;
            onChange(parsed);
          }
        }
      }}
      onBlur={() => {
        setFocused(false);
        commit(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commit(draft);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(String(value));
          e.currentTarget.blur();
        }
      }}
    />
  );
};
