# CatClaws — Development Status

**Current Version:** `0.1.0`  
**Current Phase:** Phase 16 — Initial Production Release Built & Verified  
**Toolchain:** `stable-x86_64-pc-windows-msvc` (`X:\NaroLibSpace\cargo`, `X:\NaroLibSpace\rustup`, `X:\NaroLibSpace\VSBuildTools`)  
**Host OS:** Windows 11 Pro Build 26300 (64-bit)  
**Host Hardware:** AMD Ryzen 5 5600 / AMD Radeon RX 6750 XT (`amdadlx64.dll` present)

## Completed & Verified
- **Phase 1:** Environment audit, hardware inspection, SDK/license feasibility, and 15-section architecture report approved.
- **Phase 2:** Tauri 2 + React + TypeScript + Vite scaffold, multi-size icons generated strictly from unmodified `Logo/logo.png` (1280×1280 RGBA).
- **Phase 3:** Dark charcoal design system (`src/styles/tokens.css`), Top Toolbar, Left Resource Library, Center Canvas, Right Inspector, Bottom Toolbar, Settings Modal, custom toast/confirm UI (no native `alert()`/`confirm()`/`prompt()`).
- **Phase 4:** Win32 overlay window engine (`src-tauri/src/windows/mod.rs`, `src-tauri/src/overlay/mod.rs`) with `EnumDisplayMonitors`, `GetDpiForMonitor`, `EnumDisplaySettingsW`, `WS_EX_LAYERED`, `WS_EX_TRANSPARENT`, `WS_EX_TOPMOST`, `WS_EX_TOOLWINDOW`, `WS_EX_NOACTIVATE`, and click-through/interactive switching.
- **Phase 5:** Interactive preview canvas with independent grid lines, presets, snap-to-grid, drag positioning, resize handle, multi-selection, alignment tools, zoom/pan, and drag-and-drop placement.
- **Phase 6:** Resource library with 10 shapes, 12 built-in cursor/reticle styles (with exact-center lock), and 6 metric widget templates.
- **Phase 7:** Custom layer manager (create, delete, reorder, duplicate, visibility, lock, pin) and per-object Properties Inspector (General, Reticle, Metric, Appearance, Typography, Animation).
- **Phase 8:** Configurable global shortcuts (`Ctrl+Shift+C/H/P/D`), duplicate conflict detection, registration status reporting, and editor/overlay recovery.
- **Phase 9:** Hardware telemetry engine (dedicated thread, bounded ring buffers, staleness tracking, zero fabricated readings):
  - Windows Native (`sysinfo` + DXGI adapter/VRAM detection)
  - AMD ADLX (`amdadlx64.dll` runtime load & `ADLXInitialize` probe)
  - NVIDIA NVAPI (`nvapi64.dll` runtime load & `nvapi_QueryInterface` probe)
  - RTSS Shared Memory v2 (`Global\RTSSSharedMemoryV2` read-only mapping & app slot frame-time/FPS parsing)
  - HWiNFO64 Shared Memory (`Global\HWiNFO_SENS_SM2` opt-in probe)
- **Phase 10:** Live metric overlay widgets (Text, Progress Bar, Circular Gauge, Line Graph, Compact Table, Multi-Metric Panel) with `N/A` and stale indicators.
- **Phase 11:** Local Image (`PNG/JPG/WebP/SVG`), Video (playback controls + suspend when disabled), and Audio (independent player + mute/loop/progress) via scoped Tauri asset protocol.
- **Phase 12:** Versioned atomic JSON persistence (`config.json` + `.bak` backup + corruption recovery + path traversal validation), independent Save & debounced Autosave, 50-step Undo/Redo, Import/Export.
- **Phase 13:** UAC `requireAdministrator` manifest embedded via `tauri_build::WindowsAttributes::app_manifest` (`admin-manifest` feature), System Tray menu, and Windows startup toggle.
- **Phase 14:** Gaming Smoothness Engine (`LOW` 30 / `BALANCED` 60 / `SMOOTH` 120 / `ADAPTIVE` display refresh target) + multi-monitor per-display positioning.
- **Phase 15:** Release build & Windows packages verified:
  - `release/CatClaws-Portable-x64.zip` (`2,825,034` bytes, includes `catclaws.portable` marker)
  - `release/CatClaws-Setup-x64.exe` (`2,984,980` bytes, NSIS 3.10 installer with Naroupdater-compliant `taskkill /F /IM catclaws.exe` before overwrite)

## Build Verification Results
| Check | Result |
| :--- | :--- |
| `npm.cmd run build` (`tsc --noEmit && vite build`) | **PASS** — 0 errors, built in `1.64s` (`dist/index.html`, `dist/overlay.html`) |
| `cargo +stable-x86_64-pc-windows-msvc check` | **PASS** — 0 errors, 0 warnings |
| `cargo +stable-x86_64-pc-windows-msvc build --release --features admin-manifest` | **PASS** — optimized release binary compiled with embedded UAC manifest |
| `makensis.exe /V2 packaging/windows/catclaws.nsi` | **PASS** — `CatClaws-Setup-x64.exe` generated |
| Portable archive (`catclaws.portable` + `catclaws.exe`) | **PASS** — `CatClaws-Portable-x64.zip` generated |

## Honest Next Improvements / Limitations
- **AMD ADLX & NVAPI Full Sensor VTables:** Both runtimes are probed and loaded dynamically; binding full GPU temperature/hotspot/clock/power/fan sensors requires compiling against the official AMD ADLX SDK C headers and NVAPI SDK C headers (neither SDK is bundled in this repo).
- **HWiNFO64 Sensor Parsing:** Shared memory detection is wired and opt-in; full sensor tree parsing is pending user-configured HWiNFO64 runtime testing (free tier has a 12-hour shared memory timeout).
- **Live Interactive Desktop Testing:** Automated build and packaging passed; please test UAC prompt launch, multi-monitor drag, click-through over a borderless game, and RTSS connection interactively on your desktop.
- **Exclusive Fullscreen:** Not supported without process injection (intentionally omitted). Use Borderless Windowed or Windowed mode.
- **Video Transparency:** WebM (VP8/VP9 with alpha) supports transparency in WebView2; MP4/H.264 renders opaque.
- **MSI Packaging:** WiX `5.0.2` is available in `X:\NaroLibSpace\tools\wix.exe`; NSIS + Portable distributions are built and ready.
- **Naroupdater Repo:** Set your GitHub `<owner>/<repo>` when ready to publish releases and wire dynamic auto-updates.
